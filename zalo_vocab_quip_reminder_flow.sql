-- LDD Zalo vocabulary inactivity Q&A reminder flow
-- Applied to production Supabase project ywqbaksmmtvwbojcgsdd on 2026-12-01.
-- Prerequisites: ldd_bot_reminder_attempts, ldd_bot_contacts,
-- vocab_word_progress, vocab_review_checks, and the quip question/session tables.

alter table public.ldd_zalo_vocab_quip_sessions
  add column if not exists reminder_stage smallint,
  add column if not exists reminder_attempt_id uuid references public.ldd_bot_reminder_attempts(id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.ldd_zalo_vocab_quip_sessions'::regclass
      and conname='ldd_zalo_vocab_quip_sessions_stage_check'
  ) then
    alter table public.ldd_zalo_vocab_quip_sessions
      add constraint ldd_zalo_vocab_quip_sessions_stage_check
      check (reminder_stage is null or reminder_stage in (1,2));
  end if;
end $$;

create index if not exists ldd_zalo_vocab_quip_sessions_recipient_pending
  on public.ldd_zalo_vocab_quip_sessions(recipient_uid, asked_at desc)
  where state='pending';

create or replace function public.ldd_bot_claim_reminder(p_image_ready boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  r record;
  rid uuid;
  v_now timestamptz := clock_timestamp();
begin
  if not pg_try_advisory_xact_lock(7184,2401) then return null; end if;
  if extract(hour from v_now at time zone 'Asia/Ho_Chi_Minh') not between 8 and 19 then return null; end if;

  update public.ldd_zalo_vocab_quip_sessions
     set state='expired'
   where state='pending' and asked_at <= v_now - interval '24 hours';

  if exists(
    select 1 from public.ldd_bot_reminder_attempts
    where claimed_at > v_now - interval '29 minutes'
  ) then return null; end if;

  with vocab_activity as (
    select x.user_id, max(x.activity_at) as last_activity_at
    from (
      select user_id, last_tested_at as activity_at
      from public.vocab_word_progress
      where last_tested_at is not null
      union all
      select user_id, created_at as activity_at
      from public.vocab_review_checks
      where created_at is not null
    ) x
    group by x.user_id
  )
  select
    c.user_id,
    c.chat_id,
    g.display_name,
    greatest(c.consent_at, coalesce(va.last_activity_at,c.consent_at)) as absence_at,
    case when a.id is null then 1 else 2 end as stage
  into r
  from public.ldd_bot_contacts c
  join auth.users u on u.id=c.user_id
  join lateral (
    select x.display_name
    from public.student_grade_assignments x
    where x.user_id=c.user_id
       or (x.user_id is null and lower(x.email)=lower(u.email))
    order by x.updated_at desc nulls last
    limit 1
  ) g on true
  left join vocab_activity va on va.user_id=c.user_id
  left join public.ldd_bot_reminder_attempts a
    on a.user_id=c.user_id
   and a.chat_id=c.chat_id
   and a.absence_at=greatest(c.consent_at,coalesce(va.last_activity_at,c.consent_at))
   and a.stage=1
  left join public.ldd_bot_reminder_attempts b
    on b.user_id=c.user_id
   and b.chat_id=c.chat_id
   and b.absence_at=greatest(c.consent_at,coalesce(va.last_activity_at,c.consent_at))
   and b.stage=2
  where c.enabled
    and greatest(c.consent_at,coalesce(va.last_activity_at,c.consent_at)) <= v_now - interval '24 hours'
    and (
      a.id is null
      or (
        p_image_ready
        and a.state='sent'
        and a.reported_at <= v_now - interval '24 hours'
        and greatest(c.consent_at,coalesce(va.last_activity_at,c.consent_at)) <= v_now - interval '48 hours'
        and b.id is null
      )
    )
    and not exists (
      select 1 from public.ldd_zalo_vocab_quip_sessions qs
      where qs.user_id=c.user_id
        and qs.state='pending'
        and qs.asked_at > v_now - interval '24 hours'
    )
  order by greatest(c.consent_at,coalesce(va.last_activity_at,c.consent_at)) asc,c.user_id,c.chat_id
  limit 1
  for update of c skip locked;

  if not found then return null; end if;

  insert into public.ldd_bot_reminder_attempts(user_id,chat_id,absence_at,stage,claimed_at)
  values(r.user_id,r.chat_id,r.absence_at,r.stage,v_now)
  on conflict do nothing
  returning id into rid;

  if rid is null then return null; end if;

  return jsonb_build_object(
    'id',rid,'user_id',r.user_id,'chat_id',r.chat_id,'stage',r.stage,'absence_at',r.absence_at,
    'message_text',format(
      'Practice makes perfect! %s đã lâu không ôn từ vựng trên LDD English. Hãy dành một chút thời gian luyện tập nhé! https://lddenglish.page/',
      coalesce(nullif(trim(r.display_name),''),'Bạn')
    )
  );
end
$function$;

-- Cron job 2 now calls the Bot API dispatch whenever an opted-in recipient exists.
-- The database claim RPC above decides whether any student is actually due.
select cron.alter_job(
  job_id := 2,
  command := $job$
select net.http_post(
 url:='https://ywqbaksmmtvwbojcgsdd.supabase.co/functions/v1/ldd-zalo-official',
 headers:=jsonb_build_object('Content-Type','application/json','x-ldd-cron-token',(select decrypted_secret from vault.decrypted_secrets where name='ldd_zalo_cron_token')),
 body:='{"action":"dispatch"}'::jsonb,
 timeout_milliseconds:=120000
)
where extract(hour from clock_timestamp() at time zone 'Asia/Ho_Chi_Minh') between 8 and 20
and (
 exists(
   select 1
   from public.ldd_bot_test_notifications n
   join auth.users u on lower(btrim(u.email))=n.student_email
   join public.ldd_bot_contacts c on c.user_id=u.id and c.enabled
   where n.state='pending'
 )
 or exists(
   select 1 from public.ldd_bot_contacts c
   where c.enabled and c.consent_at is not null
 )
);
$job$
);
