-- Movie vocabulary worker: safe batch claiming and event dispatch primitives.
-- This migration is intentionally deployed before the worker update; it does not
-- change the active cron or add queue triggers yet.

create table if not exists public.ldd_movie_vocab_dispatch_state (
  id smallint primary key check (id = 1),
  last_dispatched_at timestamptz not null default '-infinity'::timestamptz
);

insert into public.ldd_movie_vocab_dispatch_state (id)
values (1)
on conflict (id) do nothing;

alter table public.ldd_movie_vocab_dispatch_state enable row level security;
revoke all on public.ldd_movie_vocab_dispatch_state from public, anon, authenticated;

create or replace function public.ldd_movie_vocab_claim_jobs(p_limit integer default 3)
returns table(
  id bigint,
  word text,
  word_norm text,
  example_en text,
  learner_rows integer,
  attempts integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_role text;
  v_limit integer;
begin
  v_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif((coalesce(current_setting('request.jwt.claims', true), '{}'))::jsonb ->> 'role', '')
  );
  if v_role <> 'service_role' then
    raise exception 'forbidden';
  end if;

  v_limit := least(greatest(coalesce(p_limit, 3), 1), 3);

  -- Serialize the initial claim decision. The processing rows below keep the
  -- lease visible after this transaction-scoped advisory lock is released.
  if not pg_try_advisory_xact_lock(71910122026::bigint) then
    return;
  end if;

  if exists (
    select 1
    from public.ldd_movie_vocab_backfill_jobs j
    where j.status = 'processing'
      and j.locked_at > now() - interval '90 seconds'
  ) then
    return;
  end if;

  return query
  with picked as (
    select j.id as queue_id
    from public.ldd_movie_vocab_backfill_jobs j
    where (
      (j.status = 'queued' and j.available_at <= now() and j.attempts < 6)
      or
      (j.status = 'processing'
        and (j.locked_at is null or j.locked_at <= now() - interval '90 seconds'))
    )
    order by j.available_at, j.id
    for update skip locked
    limit v_limit
  )
  update public.ldd_movie_vocab_backfill_jobs as job
  set status = 'processing',
      attempts = job.attempts + 1,
      locked_at = now(),
      updated_at = now(),
      last_error = null
  from picked
  where job.id = picked.queue_id
  returning job.id, job.word, job.word_norm, job.example_en, job.learner_rows, job.attempts;
end;
$function$;

revoke all on function public.ldd_movie_vocab_claim_jobs(integer) from public, anon, authenticated;
grant execute on function public.ldd_movie_vocab_claim_jobs(integer) to service_role;

create or replace function public.ldd_movie_vocab_dispatch_worker()
returns bigint
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $function$
declare
  v_now timestamptz := clock_timestamp();
  v_locked_id smallint;
  v_token text;
  v_request_id bigint;
begin
  -- Do not create Edge Function invocations when the queue is empty or a
  -- worker already owns a live processing lease.
  if exists (
    select 1
    from public.ldd_movie_vocab_backfill_jobs j
    where j.status = 'processing'
      and j.locked_at > v_now - interval '90 seconds'
  ) then
    return null;
  end if;

  if not exists (
    select 1
    from public.ldd_movie_vocab_backfill_jobs j
    where
      (j.status = 'queued' and j.available_at <= v_now and j.attempts < 6)
      or
      (j.status = 'processing'
        and (j.locked_at is null or j.locked_at <= v_now - interval '90 seconds'))
  ) then
    return null;
  end if;

  -- Atomic 2-second debounce coalesces bursts of word saves into one request.
  update public.ldd_movie_vocab_dispatch_state
  set last_dispatched_at = v_now
  where id = 1
    and last_dispatched_at <= v_now - interval '2 seconds'
  returning id into v_locked_id;

  if not found then
    return null;
  end if;

  select decrypted_secret
  into v_token
  from vault.decrypted_secrets
  where name = 'ldd_movie_vocab_backfill_token';

  if nullif(v_token, '') is null then
    raise exception 'movie_vocab_worker_token_missing';
  end if;

  v_request_id := net.http_post(
    url := 'https://ywqbaksmmtvwbojcgsdd.supabase.co/functions/v1/movie-vocab-backfill-worker',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-ldd-movie-vocab-token', v_token
    ),
    body := '{"action":"process_batch"}'::jsonb,
    timeout_milliseconds := 45000
  );

  return v_request_id;
end;
$function$;

revoke all on function public.ldd_movie_vocab_dispatch_worker() from public, anon, authenticated;
grant execute on function public.ldd_movie_vocab_dispatch_worker() to service_role;
