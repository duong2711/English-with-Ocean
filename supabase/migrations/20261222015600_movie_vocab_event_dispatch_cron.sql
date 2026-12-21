-- Movie vocabulary worker: event-driven dispatch with a low-frequency safety sweep.
-- The Edge Function has already been deployed with process_batch + process_one compatibility.

create or replace function public.ldd_movie_vocab_dispatch_queue_trigger()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  -- A dispatch failure must never roll back a learner's vocabulary save or
  -- the queue transition. The periodic safety sweep will recover it.
  begin
    perform public.ldd_movie_vocab_dispatch_worker();
  exception when others then
    raise warning 'movie vocabulary worker dispatch failed: %', sqlerrm;
  end;
  return new;
end;
$function$;

revoke all on function public.ldd_movie_vocab_dispatch_queue_trigger() from public, anon, authenticated;

drop trigger if exists trg_ldd_movie_vocab_dispatch on public.ldd_movie_vocab_backfill_jobs;

create trigger trg_ldd_movie_vocab_dispatch
after insert or update of status, available_at
on public.ldd_movie_vocab_backfill_jobs
for each row
execute function public.ldd_movie_vocab_dispatch_queue_trigger();

-- Replace the every-minute direct Edge Function invocation with a small
-- database-only queue check every five minutes. It calls Edge Functions only
-- when ready work exists and no live worker lease is present.
do $migration$
declare
  v_job_id bigint;
begin
  for v_job_id in
    select jobid from cron.job where jobname = 'ldd-movie-vocab-backfill'
  loop
    perform cron.unschedule(v_job_id);
  end loop;

  perform cron.schedule(
    'ldd-movie-vocab-backfill',
    '*/5 * * * *',
    'select public.ldd_movie_vocab_dispatch_worker();'
  );
end
$migration$;

-- Kick the existing backlog immediately after this migration commits.
select public.ldd_movie_vocab_dispatch_worker() as initial_worker_request_id;
