-- Keep the diligence-score formula, but never trust unbounded reward points
-- sent by the browser. Recompute bonus components from the user's stored activity rows.

begin;

create or replace function public.ldd_diligence_recompute()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_conj numeric := 0;
  v_race numeric := 0;
  v_news integer := 0;
  v_base numeric := 0;

  v_kid_redo_count integer := 0;
  v_thcs_redo_count integer := 0;
  v_learned_words integer := 0;
  v_correct_vocab_answers integer := 0;
  v_wrong_vocab_reviews integer := 0;
  v_pronunciation_bonus integer := 0;
  v_podcast_stage1 integer := 0;
  v_podcast_stage2 integer := 0;
begin
  -- Rebuild the repeat-completion bonus from persisted progress counters.
  select coalesce(sum(greatest(coalesce(times_completed, 0) - 1, 0)), 0)::integer
    into v_kid_redo_count
  from public.kid_topic_progress
  where user_id = new.user_id;

  select coalesce(sum(greatest(coalesce(times_completed, 0) - 1, 0)), 0)::integer
    into v_thcs_redo_count
  from public.thcs_unit_progress
  where user_id = new.user_id;

  new.redo_bonus_points := (v_kid_redo_count + v_thcs_redo_count) * 5;

  -- Rebuild the vocabulary score using the same weights used by the achievements UI:
  -- +2 per mastered word, +1 per correct weekly-test answer, -0.5 per wrong review,
  -- plus the first-pronunciation bonus already stored for each word.
  select
    count(*) filter (where learned = true)::integer,
    coalesce(sum(pron_bonus_points), 0)::integer
  into v_learned_words, v_pronunciation_bonus
  from public.vocab_word_progress
  where user_id = new.user_id;

  select count(*)::integer
    into v_correct_vocab_answers
  from public.vocab_weekly_test_items
  where user_id = new.user_id
    and is_correct = true;

  select count(*)::integer
    into v_wrong_vocab_reviews
  from public.vocab_review_checks
  where user_id = new.user_id
    and is_correct = false;

  new.vocab_pct :=
      (v_learned_words * 2)
      + v_correct_vocab_answers
      - (v_wrong_vocab_reviews * 0.5)
      + v_pronunciation_bonus;

  -- Podcast points: +1 for each stage-1 blank and +2 for each stage-2 blank.
  select
    count(*) filter (where stage = 1)::integer,
    count(*) filter (where stage = 2)::integer
  into v_podcast_stage1, v_podcast_stage2
  from public.podcast_fill_progress
  where user_id = new.user_id;

  new.podcast_points := v_podcast_stage1 + (v_podcast_stage2 * 2);

  -- ipa_bonus_points is a legacy field not written by the current achievements client.
  -- Preserve an existing server value, but do not accept a client-supplied value on insert.
  if tg_op = 'INSERT' then
    new.ipa_bonus_points := 0;
  else
    new.ipa_bonus_points := coalesce(old.ipa_bonus_points, 0);
  end if;

  -- Keep the remaining score inputs and the established total formula unchanged.
  select coalesce(sum(correct_count), 0)::numeric
    into v_conj
  from public.conj_practice_sessions
  where user_id = new.user_id;

  select coalesce(points, 0)::numeric
    into v_race
  from public.vocab_race_points
  where user_id = new.user_id;
  v_race := coalesce(v_race, 0);

  select coalesce(sum(points), 0)::integer
    into v_news
  from public.news_translation_scores
  where user_id = new.user_id;

  v_base := round(
    (
      coalesce(new.phonetics_pct, 0)
      + coalesce(new.news_pct, 0)
      + coalesce(new.topics_pct, 0)
      + coalesce(new.thcs_pct, 0)
      + coalesce(new.grammar_pct, 0)
      + coalesce(new.test_pct, 0)
      + coalesce(new.time_pct, 0)
    ) / 7.0
    + coalesce(new.redo_bonus_points, 0)
    + coalesce(new.ipa_bonus_points, 0)
    + coalesce(new.vocab_pct, 0)
    + coalesce(new.podcast_points, 0)
    + coalesce(v_conj, 0)
    + coalesce(v_race, 0)
    + coalesce((
        select sum(score_change)
        from public.movie_cloze_progress
        where user_id = new.user_id
      ), 0)
  );

  new.base_diligence_score := v_base;
  new.news_translation_points := v_news;
  new.diligence_score := v_base + v_news;
  return new;
end;
$function$;

notify pgrst, 'reload schema';
commit;
