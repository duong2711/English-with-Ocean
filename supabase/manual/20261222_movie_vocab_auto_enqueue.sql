-- LDD English: server-side automatic AI enrichment for film cloze vocabulary.
-- Every accepted hint/correct answer is stored and enqueued through the vocabulary RPC.
-- The worker processes one unique word + exact dialogue context per minute.
-- Generated from the verified live function definitions on 2026-12-22.

CREATE OR REPLACE FUNCTION public.ldd_vocab_merge_movie_sense(p_existing jsonb, p_incoming jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare
  v_result jsonb := case when jsonb_typeof(p_existing)='array' then p_existing else '[]'::jsonb end;
  v_cur jsonb;
  v_merged jsonb;
  v_idx integer := 0;
  v_key_example text;
  v_key_source text;
begin
  if p_incoming is null or p_incoming = '{}'::jsonb then return v_result; end if;
  v_key_example := lower(regexp_replace(
    regexp_replace(trim(coalesce(p_incoming->>'example_en','')), '[{}]', '', 'g'),
    '\s+', ' ', 'g'
  ));
  v_key_source := lower(trim(coalesce(p_incoming->>'source_title','')));
  if v_key_example = '' then return v_result || jsonb_build_array(p_incoming); end if;

  for v_cur in select value from jsonb_array_elements(v_result)
  loop
    if lower(regexp_replace(
         regexp_replace(trim(coalesce(v_cur->>'example_en','')), '[{}]', '', 'g'),
         '\s+', ' ', 'g'
       )) = v_key_example
       and lower(trim(coalesce(v_cur->>'source_title',''))) = v_key_source then
      v_merged := jsonb_strip_nulls(jsonb_build_object(
        'word_type', coalesce(nullif(trim(v_cur->>'word_type'),''), nullif(trim(p_incoming->>'word_type'),'')),
        'meaning', coalesce(nullif(trim(v_cur->>'meaning'),''), nullif(trim(p_incoming->>'meaning'),'')),
        'usage_note', coalesce(nullif(trim(v_cur->>'usage_note'),''), nullif(trim(p_incoming->>'usage_note'),'')),
        'example_en', coalesce(nullif(trim(v_cur->>'example_en'),''), nullif(trim(p_incoming->>'example_en'),'')),
        'example_vi', coalesce(nullif(trim(v_cur->>'example_vi'),''), nullif(trim(p_incoming->>'example_vi'),'')),
        'source_title', coalesce(nullif(trim(v_cur->>'source_title'),''), nullif(trim(p_incoming->>'source_title'),''))
      ));
      v_result := jsonb_set(v_result, array[v_idx::text], v_merged, false);
      return v_result;
    end if;
    v_idx := v_idx + 1;
  end loop;
  return v_result || jsonb_build_array(p_incoming);
end;
$function$;

CREATE OR REPLACE FUNCTION public.ldd_movie_vocab_enqueue_context(p_vocab_id bigint, p_word text, p_example_en text, p_source_title text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_word_norm text;
  v_example text;
  v_hash text;
  v_needs boolean := false;
  v_rows integer := 0;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if coalesce(p_source_title,'') not ilike 'Phim ảnh:%' then return; end if;
  if nullif(trim(coalesce(p_word,'')),'') is null
     or nullif(trim(coalesce(p_example_en,'')),'') is null then return; end if;

  select user_id into v_owner from public.user_vocabulary where id = p_vocab_id;
  if not found or v_owner is distinct from v_uid then raise exception 'forbidden'; end if;

  v_word_norm := public.ldd_vocab_normalize_word(p_word);
  v_example := btrim(regexp_replace(
    regexp_replace(coalesce(p_example_en,''), '[{}]', '', 'g'),
    '\s+', ' ', 'g'
  ));
  if v_word_norm = '' or v_example = '' then return; end if;

  select exists (
    select 1
    from public.user_vocabulary u
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(u.senses)='array' then u.senses else '[]'::jsonb end
    ) as s(value)
    where u.word_norm = v_word_norm
      and lower(regexp_replace(
        regexp_replace(trim(coalesce(s.value->>'example_en','')), '[{}]', '', 'g'),
        '\s+', ' ', 'g'
      )) = lower(v_example)
      and coalesce(s.value->>'source_title','') ilike 'Phim ảnh:%'
      and (
        nullif(trim(coalesce(u.phonetic,'')),'') is null
        or nullif(trim(coalesce(s.value->>'word_type','')),'') is null
        or nullif(trim(coalesce(s.value->>'meaning','')),'') is null
        or nullif(trim(coalesce(s.value->>'usage_note','')),'') is null
        or nullif(trim(coalesce(s.value->>'example_vi','')),'') is null
      )
  ) into v_needs;

  if not v_needs then return; end if;

  select count(distinct u.user_id)::integer into v_rows
  from public.user_vocabulary u
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(u.senses)='array' then u.senses else '[]'::jsonb end
  ) as s(value)
  where u.word_norm = v_word_norm
    and lower(regexp_replace(
      regexp_replace(trim(coalesce(s.value->>'example_en','')), '[{}]', '', 'g'),
      '\s+', ' ', 'g'
    )) = lower(v_example)
    and coalesce(s.value->>'source_title','') ilike 'Phim ảnh:%';

  v_hash := encode(extensions.digest(
    convert_to(v_word_norm || E'\n' || lower(v_example), 'UTF8'), 'sha256'
  ), 'hex');

  insert into public.ldd_movie_vocab_backfill_jobs as current_job
    (context_hash, word, word_norm, example_en, learner_rows)
  values (v_hash, trim(p_word), v_word_norm, v_example, greatest(1, v_rows))
  on conflict (context_hash) do update
  set learner_rows = greatest(current_job.learner_rows, excluded.learner_rows),
      status = case when current_job.status in ('done','needs_review') then 'queued' else current_job.status end,
      attempts = case when current_job.status in ('done','needs_review') then 0 else current_job.attempts end,
      available_at = case when current_job.status in ('done','needs_review') then now() else current_job.available_at end,
      locked_at = case when current_job.status in ('done','needs_review') then null else current_job.locked_at end,
      completed_at = case when current_job.status in ('done','needs_review') then null else current_job.completed_at end,
      last_error = case when current_job.status in ('done','needs_review') then null else current_job.last_error end,
      updated_at = now();
end;
$function$;

CREATE OR REPLACE FUNCTION public.upsert_user_vocabulary_sense(p_word text, p_word_type text DEFAULT NULL::text, p_meaning text DEFAULT NULL::text, p_usage_note text DEFAULT NULL::text, p_example_en text DEFAULT NULL::text, p_example_vi text DEFAULT NULL::text, p_phonetic text DEFAULT NULL::text, p_source_title text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_norm text;
  v_id bigint;
  v_created boolean := false;
  v_sense jsonb;
  v_row public.user_vocabulary%rowtype;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  v_norm := public.ldd_vocab_normalize_word(p_word);
  if v_norm='' then raise exception 'word is required'; end if;
  v_sense := jsonb_build_array(public.ldd_vocab_sense(
    p_word_type,p_meaning,p_usage_note,p_example_en,p_example_vi,p_source_title
  ));

  select id into v_id
  from public.user_vocabulary
  where user_id=v_uid and word_norm=v_norm
  for update;

  if v_id is null then
    begin
      insert into public.user_vocabulary(
        user_id,word,word_norm,word_type,meaning,usage_note,example_en,example_vi,phonetic,source_title,senses
      ) values (
        v_uid,trim(p_word),v_norm,p_word_type,p_meaning,p_usage_note,p_example_en,p_example_vi,p_phonetic,p_source_title,v_sense
      ) returning id into v_id;
      v_created := true;
    exception when unique_violation then
      select id into v_id from public.user_vocabulary where user_id=v_uid and word_norm=v_norm for update;
    end;
  end if;

  if not v_created then
    if coalesce(p_source_title,'') ilike 'Phim ảnh:%'
       and nullif(trim(coalesce(p_example_en,'')),'') is not null then
      -- Film senses are separated by exact dialogue context.
      update public.user_vocabulary
      set senses=public.ldd_vocab_merge_movie_sense(
            case when jsonb_typeof(senses)='array' then senses else '[]'::jsonb end,
            v_sense -> 0
          ),
          phonetic=coalesce(nullif(trim(phonetic),''),nullif(trim(coalesce(p_phonetic,'')),''))
      where id=v_id;
    else
      update public.user_vocabulary
      set senses=public.ldd_vocab_merge_senses(senses,v_sense),
          phonetic=coalesce(nullif(trim(phonetic),''),nullif(trim(coalesce(p_phonetic,'')),''))
      where id=v_id;
    end if;
  end if;

  perform public.ldd_vocab_refresh_legacy(v_id);
  if coalesce(p_source_title,'') ilike 'Phim ảnh:%'
     and nullif(trim(coalesce(p_example_en,'')),'') is not null then
    perform public.ldd_movie_vocab_enqueue_context(v_id, trim(p_word), p_example_en, p_source_title);
  end if;
  select * into v_row from public.user_vocabulary where id=v_id;
  return jsonb_build_object('created',v_created,'row',to_jsonb(v_row));
end;
$function$;

CREATE OR REPLACE FUNCTION public.ldd_movie_vocab_complete_job(p_job_id bigint, p_result jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_role text;
  v_job public.ldd_movie_vocab_backfill_jobs%rowtype;
  v_word_type text;
  v_meaning text;
  v_usage text;
  v_example_vi text;
  v_phonetic text;
  v_sense jsonb;
  v_updated integer := 0;
  v_row record;
begin
  v_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif((coalesce(current_setting('request.jwt.claims', true), '{}'))::jsonb ->> 'role', '')
  );
  if v_role <> 'service_role' then raise exception 'forbidden'; end if;

  select * into v_job
  from public.ldd_movie_vocab_backfill_jobs
  where id = p_job_id
  for update;
  if not found or v_job.status <> 'processing' then raise exception 'job_not_processing'; end if;
  if coalesce(p_result->>'found','false') <> 'true' then raise exception 'ai_result_not_found'; end if;

  v_phonetic := trim(coalesce(p_result->>'phonetic',''));
  v_word_type := trim(coalesce(p_result->>'wordType',''));
  v_meaning := trim(coalesce(p_result->>'meaning',''));
  v_usage := trim(coalesce(p_result->>'usage',''));
  v_example_vi := trim(coalesce(p_result->>'exampleVi',''));

  if v_phonetic = '' or v_word_type = '' or v_meaning = '' or v_usage = '' or v_example_vi = ''
     or length(v_phonetic) > 120 or length(v_word_type) > 200
     or length(v_meaning) > 1200 or length(v_usage) > 2000
     or length(v_example_vi) > 4000 then
    raise exception 'ai_result_incomplete_or_too_long';
  end if;

  for v_row in
    select
      u.id,
      u.senses,
      u.phonetic,
      coalesce(context_sense.source_title, u.source_title) as source_title
    from public.user_vocabulary u
    left join lateral (
      select s.value->>'source_title' as source_title
      from jsonb_array_elements(
        case when jsonb_typeof(u.senses)='array' then u.senses else '[]'::jsonb end
      ) with ordinality as s(value, ordinality)
      where lower(regexp_replace(
        regexp_replace(trim(coalesce(s.value->>'example_en','')), '[{}]', '', 'g'),
        '\s+', ' ', 'g'
      )) = lower(v_job.example_en)
        and coalesce(s.value->>'source_title','') ilike 'Phim ảnh:%'
      order by s.ordinality
      limit 1
    ) as context_sense on true
    where u.word_norm = v_job.word_norm
      and (
        context_sense.source_title is not null
        or (
          coalesce(u.source_title,'') ilike 'Phim ảnh:%'
          and lower(regexp_replace(
            regexp_replace(trim(coalesce(u.example_en,'')), '[{}]', '', 'g'),
            '\s+', ' ', 'g'
          )) = lower(v_job.example_en)
        )
      )
  loop
    v_sense := public.ldd_vocab_sense(
      v_word_type, v_meaning, v_usage, v_job.example_en, v_example_vi, v_row.source_title
    );

    update public.user_vocabulary
    set senses = public.ldd_vocab_merge_movie_sense(
          case when jsonb_typeof(v_row.senses)='array' then v_row.senses else '[]'::jsonb end,
          v_sense
        ),
        phonetic = coalesce(nullif(trim(v_row.phonetic),''), v_phonetic)
    where id = v_row.id;

    perform public.ldd_vocab_refresh_legacy(v_row.id);
    v_updated := v_updated + 1;
  end loop;

  if v_updated = 0 then raise exception 'no_matching_vocabulary_rows'; end if;

  update public.ldd_movie_vocab_backfill_jobs
  set status = 'done', completed_at = now(), updated_at = now(),
      locked_at = null, last_error = null
  where id = p_job_id;

  return jsonb_build_object('status','done','updated_rows',v_updated);
end;
$function$;

CREATE OR REPLACE FUNCTION public.movie_cloze_answer(p_movie_id bigint, p_segment_index integer, p_blank_index integer, p_answer text DEFAULT NULL::text, p_hint boolean DEFAULT false)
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

  -- Do not short-circuit previously correct answers here. A repeated submission
  -- must still pass the normal answer validation below. The ON CONFLICT path
  -- returns already_done with zero delta, so earlier points remain unchanged.

  if v_existing_found and p_hint then
    -- Re-ensure the film word is stored and queued when the learner opens the hint again.
    v_saved := public.upsert_user_vocabulary_sense(
      p_word => v_expected,
      p_example_en => pg_catalog.regexp_replace(v_segment ->> 'text', '[{}]', '', 'g'),
      p_source_title => left('Phim ảnh: ' || v_title, 160)
    );
    -- Return the answer to the live hint click only; never persist it in answer_word.
    return jsonb_build_object(
      'status', v_existing.status,
      'delta', 0,
      'total_delta', v_existing.score_change,
      'already_done', true,
      'word', v_expected,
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

    -- Save correct film answers on the server, then enqueue their contextual AI lookup.
    v_saved := public.upsert_user_vocabulary_sense(
      p_word => v_expected,
      p_example_en => pg_catalog.regexp_replace(v_segment ->> 'text', '[{}]', '', 'g'),
      p_source_title => left('Phim ảnh: ' || v_title, 160)
    );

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
      'already_done', true, 'word', v_expected, 'word_scoring', v_is_fotb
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
    'already_done', false,
    'word_scoring', v_is_fotb
  );
end;
$function$;

revoke all on function public.ldd_vocab_merge_movie_sense(jsonb,jsonb) from public, anon, authenticated;
revoke all on function public.ldd_movie_vocab_enqueue_context(bigint,text,text,text) from public, anon, authenticated;
grant execute on function public.ldd_vocab_merge_movie_sense(jsonb,jsonb) to service_role;
grant execute on function public.ldd_movie_vocab_enqueue_context(bigint,text,text,text) to service_role;
revoke all on function public.ldd_movie_vocab_complete_job(bigint,jsonb) from public, anon, authenticated;
grant execute on function public.ldd_movie_vocab_complete_job(bigint,jsonb) to service_role;
