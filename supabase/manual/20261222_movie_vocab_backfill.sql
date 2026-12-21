-- LDD English: gradual AI enrichment for missing movie-cloze vocabulary.
-- One word + exact example context is processed per minute by a dedicated worker.
-- The queue is idempotent, retries transient provider errors and retains uncertain
-- results for manual review. It never deletes or recreates learner vocabulary rows.

create table if not exists public.ldd_movie_vocab_backfill_jobs (
  id bigint generated always as identity primary key,
  context_hash text not null unique,
  word text not null,
  word_norm text not null,
  example_en text not null,
  learner_rows integer not null default 0 check (learner_rows >= 0),
  status text not null default 'queued'
    check (status in ('queued','processing','done','needs_review')),
  attempts integer not null default 0 check (attempts >= 0),
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  last_error text
);
create index if not exists ldd_movie_vocab_backfill_pick_idx
  on public.ldd_movie_vocab_backfill_jobs(status, available_at, id);

create table if not exists public.ldd_movie_vocab_backfill_auth (
  id integer primary key check (id = 1),
  token_sha256 text not null check (token_sha256 ~ '^[0-9a-f]{64}$'),
  updated_at timestamptz not null default now()
);

alter table public.ldd_movie_vocab_backfill_jobs enable row level security;
alter table public.ldd_movie_vocab_backfill_auth enable row level security;
revoke all on public.ldd_movie_vocab_backfill_jobs from anon, authenticated, public;
revoke all on public.ldd_movie_vocab_backfill_auth from anon, authenticated, public;
grant select, insert, update, delete on public.ldd_movie_vocab_backfill_jobs to service_role;
grant select, insert, update, delete on public.ldd_movie_vocab_backfill_auth to service_role;
grant usage, select on sequence public.ldd_movie_vocab_backfill_jobs_id_seq to service_role;

create or replace function public.ldd_movie_vocab_claim_job()
returns table(id bigint, word text, word_norm text, example_en text, learner_rows integer, attempts integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_role text;
begin
  v_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif((coalesce(current_setting('request.jwt.claims', true), '{}'))::jsonb ->> 'role', '')
  );
  if v_role <> 'service_role' then raise exception 'forbidden'; end if;

  if exists (
    select 1 from public.ldd_movie_vocab_backfill_jobs j
    where j.status = 'processing' and j.locked_at > now() - interval '90 seconds'
  ) then return; end if;

  return query
  with picked as (
    select j.id
    from public.ldd_movie_vocab_backfill_jobs j
    where (
      (j.status = 'queued' and j.available_at <= now())
      or (j.status = 'processing' and j.locked_at <= now() - interval '90 seconds')
    )
    and j.attempts < 6
    order by j.available_at, j.id
    for update skip locked
    limit 1
  )
  update public.ldd_movie_vocab_backfill_jobs j
  set status = 'processing', attempts = j.attempts + 1,
      locked_at = now(), updated_at = now(), last_error = null
  from picked where j.id = picked.id
  returning j.id, j.word, j.word_norm, j.example_en, j.learner_rows, j.attempts;
end;
$function$;

create or replace function public.ldd_movie_vocab_complete_job(p_job_id bigint, p_result jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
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

  select * into v_job from public.ldd_movie_vocab_backfill_jobs where id = p_job_id for update;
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
    select u.id, u.senses, u.phonetic, u.source_title
    from public.user_vocabulary u
    where u.word_norm = v_job.word_norm
      and u.source_title ilike 'Phim ảnh:%'
      and btrim(regexp_replace(regexp_replace(coalesce(u.example_en,''),'[{}]','','g'), '\s+',' ','g')) = v_job.example_en
  loop
    v_sense := public.ldd_vocab_sense(
      v_word_type, v_meaning, v_usage, v_job.example_en, v_example_vi, v_row.source_title
    );
    update public.user_vocabulary
    set senses = public.ldd_vocab_merge_senses(
          case when jsonb_typeof(v_row.senses) = 'array' then v_row.senses else '[]'::jsonb end,
          jsonb_build_array(v_sense)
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

create or replace function public.ldd_movie_vocab_fail_job(
  p_job_id bigint, p_error text, p_retry boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_role text;
  v_attempts integer;
  v_next text;
  v_delay integer;
begin
  v_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif((coalesce(current_setting('request.jwt.claims', true), '{}'))::jsonb ->> 'role', '')
  );
  if v_role <> 'service_role' then raise exception 'forbidden'; end if;

  select attempts into v_attempts
  from public.ldd_movie_vocab_backfill_jobs
  where id = p_job_id and status = 'processing'
  for update;
  if not found then raise exception 'job_not_processing'; end if;

  if p_retry and v_attempts < 6 then
    v_next := 'queued';
    v_delay := least(60, 2 ^ greatest(v_attempts - 1, 0));
  else
    v_next := 'needs_review';
    v_delay := 0;
  end if;

  update public.ldd_movie_vocab_backfill_jobs
  set status = v_next,
      available_at = case when v_next = 'queued' then now() + make_interval(mins => v_delay) else available_at end,
      locked_at = null, updated_at = now(),
      last_error = left(coalesce(p_error,'unknown_error'), 1000)
  where id = p_job_id;

  return jsonb_build_object('status',v_next,'attempts',v_attempts,'retry_after_minutes',v_delay);
end;
$function$;

revoke all on function public.ldd_movie_vocab_claim_job() from public, anon, authenticated;
revoke all on function public.ldd_movie_vocab_complete_job(bigint,jsonb) from public, anon, authenticated;
revoke all on function public.ldd_movie_vocab_fail_job(bigint,text,boolean) from public, anon, authenticated;
grant execute on function public.ldd_movie_vocab_claim_job() to service_role;
grant execute on function public.ldd_movie_vocab_complete_job(bigint,jsonb) to service_role;
grant execute on function public.ldd_movie_vocab_fail_job(bigint,text,boolean) to service_role;

insert into public.ldd_movie_vocab_backfill_jobs
  (context_hash, word, word_norm, example_en, learner_rows)
select
  encode(extensions.digest(convert_to(public.ldd_vocab_normalize_word(word) || E'\n' ||
    btrim(regexp_replace(regexp_replace(coalesce(example_en,''),'[{}]','','g'), '\s+',' ','g')), 'UTF8'),'sha256'),'hex'),
  min(trim(word)),
  public.ldd_vocab_normalize_word(word),
  btrim(regexp_replace(regexp_replace(coalesce(example_en,''),'[{}]','','g'), '\s+',' ','g')),
  count(*)::integer
from public.user_vocabulary
where source_title ilike 'Phim ảnh:%'
  and (nullif(btrim(phonetic),'') is null
    or nullif(btrim(word_type),'') is null
    or nullif(btrim(meaning),'') is null
    or nullif(btrim(usage_note),'') is null
    or nullif(btrim(example_vi),'') is null)
  and nullif(btrim(example_en),'') is not null
group by public.ldd_vocab_normalize_word(word),
  btrim(regexp_replace(regexp_replace(coalesce(example_en,''),'[{}]','','g'), '\s+',' ','g'))
on conflict (context_hash) do nothing;

do $$
declare
  v_token text;
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'ldd_movie_vocab_backfill_token') then
    v_token := encode(extensions.gen_random_bytes(32),'hex');
    insert into public.ldd_movie_vocab_backfill_auth(id,token_sha256)
    values (1, encode(extensions.digest(convert_to(v_token,'UTF8'),'sha256'),'hex'))
    on conflict (id) do update set token_sha256 = excluded.token_sha256, updated_at = now();
    perform vault.create_secret(
      v_token,
      'ldd_movie_vocab_backfill_token',
      'Dedicated token for the scheduled LDD movie vocabulary enrichment worker.'
    );
  end if;
end
$$;

select cron.schedule(
  'ldd-movie-vocab-backfill',
  '* * * * *',
  $job$
  select net.http_post(
    url := 'https://ywqbaksmmtvwbojcgsdd.supabase.co/functions/v1/movie-vocab-backfill-worker',
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'x-ldd-movie-vocab-token',
      (select decrypted_secret from vault.decrypted_secrets where name = 'ldd_movie_vocab_backfill_token')
    ),
    body := '{"action":"process_one"}'::jsonb,
    timeout_milliseconds := 45000
  ) as request_id;
  $job$
);
