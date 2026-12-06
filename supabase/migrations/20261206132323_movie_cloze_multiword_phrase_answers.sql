create or replace function public.movie_cloze_answer(
  p_movie_id bigint,
  p_segment_index integer,
  p_blank_index integer,
  p_answer text default null,
  p_hint boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_segment jsonb;
  v_title text;
  v_answers text[];
  v_expected text;
  v_answer text;
  v_existing public.movie_cloze_progress%rowtype;
  v_inserted boolean := false;
  v_saved jsonb;
  v_status text;
  v_delta integer;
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
    '\\{([^{}]+)\\}',
    'g'
  ) as t(capture);

  if p_blank_index >= coalesce(array_length(v_answers, 1), 0) then
    raise exception 'Blank not found';
  end if;

  -- One blank is one answer: it may contain one word or a multi-word phrase.
  -- Normalize whitespace but preserve the teacher's intended punctuation.
  v_expected := pg_catalog.regexp_replace(
    pg_catalog.btrim(v_answers[p_blank_index + 1]),
    '\\s+',
    ' ',
    'g'
  );

  if pg_catalog.char_length(v_expected) > 240 or
     v_expected !~ '^[A-Za-z][A-Za-z0-9 ''&.,!?;:()/-]*$' then
    raise exception 'Invalid answer phrase';
  end if;

  select *
    into v_existing
  from public.movie_cloze_progress
  where user_id = v_uid
    and movie_id = p_movie_id
    and segment_index = p_segment_index
    and blank_index = p_blank_index;

  if found then
    return jsonb_build_object(
      'status', v_existing.status,
      'delta', 0,
      'total_delta', v_existing.score_change,
      'already_done', true,
      'word', v_expected
    );
  end if;

  if not p_hint then
    v_answer := pg_catalog.lower(pg_catalog.regexp_replace(
      pg_catalog.btrim(coalesce(p_answer, '')),
      '\\s+',
      ' ',
      'g'
    ));

    if v_answer <> pg_catalog.lower(v_expected) then
      return jsonb_build_object('status', 'wrong', 'delta', 0, 'already_done', false);
    end if;

    insert into public.movie_cloze_progress(
      user_id, movie_id, segment_index, blank_index, status, score_change, answer_word
    )
    values (v_uid, p_movie_id, p_segment_index, p_blank_index, 'correct', 5, v_expected)
    on conflict do nothing
    returning true into v_inserted;

    if not coalesce(v_inserted, false) then
      return jsonb_build_object(
        'status', 'already_done', 'delta', 0, 'word', v_expected, 'already_done', true
      );
    end if;

    return jsonb_build_object(
      'status', 'correct', 'delta', 5, 'word', v_expected, 'already_done', false
    );
  end if;

  insert into public.movie_cloze_progress(
    user_id, movie_id, segment_index, blank_index, status, score_change, answer_word
  )
  values (v_uid, p_movie_id, p_segment_index, p_blank_index, 'hint_new', 0, v_expected)
  on conflict do nothing
  returning true into v_inserted;

  if not coalesce(v_inserted, false) then
    return jsonb_build_object(
      'status', 'already_done', 'delta', 0, 'word', v_expected, 'already_done', true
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
    'word', v_expected,
    'already_done', false
  );
end;
$function$;
