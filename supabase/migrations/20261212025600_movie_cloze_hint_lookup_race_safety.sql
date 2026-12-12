
-- Hints are progress, not correct answers: keep their cloze text hidden on replay.
UPDATE public.movie_cloze_progress
SET answer_word = NULL
WHERE status IN ('hint_new', 'hint_known')
  AND answer_word IS NOT NULL;

ALTER TABLE public.movie_cloze_progress
  DROP CONSTRAINT movie_cloze_progress_score_change_check;

ALTER TABLE public.movie_cloze_progress
  ADD CONSTRAINT movie_cloze_progress_score_change_check
  CHECK (
    (status = 'correct' AND score_change >= 5 AND score_change % 5 = 0)
    OR
    (status IN ('hint_new', 'hint_known') AND score_change = 0)
  );

CREATE OR REPLACE FUNCTION public.movie_cloze_answer(
  p_movie_id bigint,
  p_segment_index integer,
  p_blank_index integer,
  p_answer text DEFAULT NULL::text,
  p_hint boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_segment jsonb;
  v_title text;
  v_answers text[];
  v_expected text;
  v_answer text;
  v_existing public.movie_cloze_progress%rowtype;
  v_existing_found boolean := false;
  v_inserted boolean := false;
  v_saved jsonb;
  v_status text;
  v_delta integer := 0;
  v_word_count integer := 1;
  v_correct_words integer := 1;
  v_expected_words text[];
  v_answer_words text[];
  v_is_fotb boolean := false;
  v_i integer;
begin
  if v_uid is null then raise exception 'Login required'; end if;
  if p_segment_index is null or p_segment_index < 0 or
     p_blank_index is null or p_blank_index < 0 then
    raise exception 'Invalid blank';
  end if;

  select m.segments -> p_segment_index, m.title
    into v_segment, v_title
  from public.movie_lessons m
  where m.id = p_movie_id and m.published;

  if v_segment is null then raise exception 'Movie segment not found'; end if;

  select coalesce(array_agg((t.capture)[1]), array[]::text[])
    into v_answers
  from pg_catalog.regexp_matches(
    v_segment ->> 'text',
    '\{([^{}]+)\}',
    'g'
  ) as t(capture);

  if p_blank_index >= coalesce(array_length(v_answers, 1), 0) then
    raise exception 'Blank not found';
  end if;

  v_expected := pg_catalog.regexp_replace(
    pg_catalog.btrim(v_answers[p_blank_index + 1]),
    '\s+',
    ' ',
    'g'
  );

  if pg_catalog.char_length(v_expected) > 240 or
     v_expected !~ '^[A-Za-z][A-Za-z0-9 ''’&.,!?;:()/-]*$' then
    raise exception 'Invalid answer phrase';
  end if;

  v_is_fotb := coalesce(v_title, '') ilike '%fresh%off%boat%';

  if v_is_fotb then
    select coalesce(
      array_agg(
        pg_catalog.regexp_replace(
          pg_catalog.lower(token),
          '^[[:punct:]]+|[[:punct:]]+$',
          '',
          'g'
        ) order by ordinal
      ),
      array[]::text[]
    )
      into v_expected_words
    from unnest(pg_catalog.regexp_split_to_array(v_expected, '\s+'))
      with ordinality as words(token, ordinal);

    v_word_count := coalesce(cardinality(v_expected_words), 0);
    v_correct_words := 0;
  end if;

  select *
    into v_existing
  from public.movie_cloze_progress
  where user_id = v_uid
    and movie_id = p_movie_id
    and segment_index = p_segment_index
    and blank_index = p_blank_index;
  v_existing_found := found;

  if v_existing_found and v_existing.status = 'correct' then
    return jsonb_build_object(
      'status', 'correct',
      'delta', 0,
      'total_delta', v_existing.score_change,
      'already_done', true,
      'word', v_expected,
      'word_scoring', v_is_fotb
    );
  end if;

  if v_existing_found and p_hint then
    -- A previously skipped blank stays blank; do not return its expected text.
    return jsonb_build_object(
      'status', v_existing.status,
      'delta', 0,
      'total_delta', v_existing.score_change,
      'already_done', true,
      'word_scoring', v_is_fotb
    );
  end if;

  if not p_hint then
    v_answer := pg_catalog.regexp_replace(
      pg_catalog.btrim(coalesce(p_answer, '')),
      '\s+',
      ' ',
      'g'
    );

    if v_is_fotb then
      select coalesce(
        array_agg(
          pg_catalog.regexp_replace(
            pg_catalog.lower(token),
            '^[[:punct:]]+|[[:punct:]]+$',
            '',
            'g'
          ) order by ordinal
        ),
        array[]::text[]
      )
        into v_answer_words
      from unnest(pg_catalog.regexp_split_to_array(v_answer, '\s+'))
        with ordinality as words(token, ordinal);

      if v_word_count > 0 then
        for v_i in 1..v_word_count loop
          if v_i <= coalesce(cardinality(v_answer_words), 0)
             and v_expected_words[v_i] <> ''
             and v_expected_words[v_i] = v_answer_words[v_i] then
            v_correct_words := v_correct_words + 1;
          end if;
        end loop;
      end if;

      if v_correct_words = 0 then
        return jsonb_build_object(
          'status', 'wrong',
          'delta', 0,
          'already_done', false,
          'correct_words', 0,
          'total_words', v_word_count,
          'word_scoring', true
        );
      end if;

      v_delta := v_correct_words * 5;
    else
      if pg_catalog.lower(v_answer) <> pg_catalog.lower(v_expected) then
        return jsonb_build_object('status', 'wrong', 'delta', 0, 'already_done', false);
      end if;
      v_delta := 5;
    end if;

    if v_existing_found and v_existing.status in ('hint_new', 'hint_known') then
      -- Upgrade the skipped blank only after the learner submits a correct answer.
      update public.movie_cloze_progress
      set status = 'correct',
          score_change = v_delta,
          answer_word = v_expected
      where user_id = v_uid
        and movie_id = p_movie_id
        and segment_index = p_segment_index
        and blank_index = p_blank_index
      returning true into v_inserted;
    else
      insert into public.movie_cloze_progress(
        user_id, movie_id, segment_index, blank_index, status, score_change, answer_word
      )
      values (v_uid, p_movie_id, p_segment_index, p_blank_index, 'correct', v_delta, v_expected)
      on conflict do nothing
      returning true into v_inserted;
    end if;

    if not coalesce(v_inserted, false) then
      select * into v_existing
      from public.movie_cloze_progress
      where user_id = v_uid and movie_id = p_movie_id
        and segment_index = p_segment_index and blank_index = p_blank_index;
      if v_existing.status = 'correct' then
        return jsonb_build_object(
          'status', 'correct', 'delta', 0,
          'total_delta', v_existing.score_change, 'word', v_expected,
          'already_done', true, 'word_scoring', v_is_fotb
        );
      end if;
      return jsonb_build_object(
        'status', v_existing.status, 'delta', 0,
        'already_done', true, 'word_scoring', v_is_fotb
      );
    end if;

    return jsonb_build_object(
      'status', 'correct',
      'delta', v_delta,
      'word', v_expected,
      'correct_words', case when v_is_fotb then v_correct_words else 1 end,
      'total_words', case when v_is_fotb then v_word_count else 1 end,
      'word_scoring', v_is_fotb,
      'already_done', false
    );
  end if;

  insert into public.movie_cloze_progress(
    user_id, movie_id, segment_index, blank_index, status, score_change, answer_word
  )
  values (v_uid, p_movie_id, p_segment_index, p_blank_index, 'hint_new', 0, NULL)
  on conflict do nothing
  returning true into v_inserted;

  if not coalesce(v_inserted, false) then
    select * into v_existing
    from public.movie_cloze_progress
    where user_id = v_uid and movie_id = p_movie_id
      and segment_index = p_segment_index and blank_index = p_blank_index;
    if v_existing.status = 'correct' then
      return jsonb_build_object(
        'status', 'correct', 'delta', 0,
        'total_delta', v_existing.score_change, 'word', v_expected,
        'already_done', true, 'word_scoring', v_is_fotb
      );
    end if;
    return jsonb_build_object(
      'status', v_existing.status, 'delta', 0,
      'already_done', true, 'word_scoring', v_is_fotb
    );
  end if;

  v_saved := public.upsert_user_vocabulary_sense(
    p_word => v_expected,
    p_example_en => pg_catalog.regexp_replace(v_segment ->> 'text', '[{}]', '', 'g'),
    p_source_title => left('Phim ảnh: ' || v_title, 160)
  );

  if coalesce((v_saved ->> 'created')::boolean, false) then
    v_status := 'hint_new';
    v_delta := 0;
  else
    v_status := 'hint_known';
    v_delta := 0;
  end if;

  update public.movie_cloze_progress
  set status = v_status, score_change = v_delta
  where user_id = v_uid
    and movie_id = p_movie_id
    and segment_index = p_segment_index
    and blank_index = p_blank_index;

  return jsonb_build_object(
    'status', v_status,
    'delta', v_delta,
    'already_done', false,
    'word_scoring', v_is_fotb
  );
end;
$function$;
