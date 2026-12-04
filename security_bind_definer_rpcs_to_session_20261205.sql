-- Security hardening — bind SECURITY DEFINER RPCs to the authenticated caller.
-- Preserve public RPC signatures and all game timing/scoring behaviour.
-- This migration only prevents one authenticated user from reading another user's
-- submission flag or resolving state changes in a room they do not participate in.

begin;

create or replace function public.has_submitted_translation(
  p_article_id integer,
  p_user_id uuid
)
returns boolean
language sql
security definer
set search_path to 'public'
as $function$
  select exists (
    select 1
    from public.news_translations
    where article_id = p_article_id
      and user_id = p_user_id
      and user_id = auth.uid()
      and submitted = true
  );
$function$;

create or replace function public.vocab_race_resolve_obstacle(
  p_room uuid,
  p_round integer,
  p_wave integer
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_room public.vocab_race_rooms;
  v_elapsed_ms bigint;
  v_seed bigint;
  v_lane_a int;
  v_lane_b int;
  v_offset int;
  v_inserted int;
  v_hit_ids jsonb := '[]'::jsonb;
  v_hit_count int := 0;
  v_active int;
  v_result jsonb;
  v_hide_user text;
  v_hide_round int;
  v_pause_until timestamptz;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not exists (
    select 1 from public.vocab_race_players
    where room_id = p_room and user_id = v_uid
  ) then
    raise exception 'not_in_room';
  end if;

  if p_wave < 1 or p_wave > 5 then raise exception 'invalid_obstacle_wave'; end if;
  select * into v_room from public.vocab_race_rooms where id = p_room for update;
  if not found or v_room.status <> 'playing' then raise exception 'game_not_playing'; end if;
  if v_room.round_index <> p_round then return jsonb_build_object('type','stale_round'); end if;
  if coalesce(v_room.last_result->>'type','') in ('round_pause','timeout_pause')
     and coalesce((v_room.last_result->>'round')::int,-1) = v_room.round_index then
    return jsonb_build_object('type','round_paused');
  end if;

  v_elapsed_ms := greatest(0,floor(extract(epoch from(clock_timestamp()-v_room.round_started_at))*1000)::bigint);
  if v_elapsed_ms < (p_wave*5000+3200) then return jsonb_build_object('type','too_early'); end if;

  v_seed := ('x'||substr(replace(p_room::text,'-',''),1,8))::bit(32)::bigint;
  v_lane_a := mod(v_seed+v_room.round_index*7+p_wave*3,5)::int;
  v_offset := 1+mod((v_seed/5)+v_room.round_index+p_wave,4)::int;
  v_lane_b := mod(v_lane_a+v_offset,5);

  insert into public.vocab_race_obstacle_waves(room_id,round_index,wave,lane_a,lane_b)
  values(p_room,v_room.round_index,p_wave,v_lane_a,v_lane_b)
  on conflict do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then return jsonb_build_object('type','already_processed'); end if;

  with hit as (
    update public.vocab_race_players
       set answered_round = v_room.round_index, round_outcome = 'obstacle'
     where room_id = p_room
       and answered_round <> v_room.round_index
       and lane in(v_lane_a,v_lane_b)
    returning user_id
  )
  select coalesce(jsonb_agg(user_id),'[]'::jsonb),count(*)
    into v_hit_ids,v_hit_count
    from hit;

  if v_hit_count = 0 then
    return jsonb_build_object('type','obstacle_clear','wave',p_wave,'lanes',jsonb_build_array(v_lane_a,v_lane_b));
  end if;

  v_hide_user := nullif(v_room.last_result->>'hide_user_id','');
  v_hide_round := coalesce((v_room.last_result->>'hide_round')::int,-1);
  if v_hide_round <> v_room.round_index then v_hide_user := null; v_hide_round := -1; end if;
  select count(*) into v_active
    from public.vocab_race_players
   where room_id = p_room and answered_round <> v_room.round_index;

  v_result := jsonb_build_object(
    'type','obstacle_hit','at',clock_timestamp(),'round',v_room.round_index,'wave',p_wave,
    'lanes',jsonb_build_array(v_lane_a,v_lane_b),'hit_user_ids',v_hit_ids,
    'hide_user_id',v_hide_user,'hide_round',v_hide_round
  );

  if v_active = 0 then
    if v_room.round_index >= 19 then
      perform public.vocab_race_finish_locked(p_room,v_result);
    else
      v_pause_until := clock_timestamp()+interval '1.2 seconds';
      update public.vocab_race_players
         set lane = 2,lane_entered_at = clock_timestamp()
       where room_id = p_room;
      v_result := jsonb_build_object(
        'type','round_pause','reason','obstacle','round',v_room.round_index,
        'at',clock_timestamp(),'pause_until',v_pause_until,'round_result',v_result
      );
      update public.vocab_race_rooms
         set collision_enabled = false,last_result = v_result
       where id = p_room;
    end if;
  else
    update public.vocab_race_rooms set last_result = v_result where id = p_room;
  end if;
  return v_result;
end;
$function$;

create or replace function public.vocab_race_resolve_timeout(p_room uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_room public.vocab_race_rooms;
  v_pause_until timestamptz;
  v_result jsonb;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not exists (
    select 1 from public.vocab_race_players
    where room_id = p_room and user_id = v_uid
  ) then
    raise exception 'not_in_room';
  end if;

  select * into v_room from public.vocab_race_rooms where id = p_room for update;
  if not found or v_room.status <> 'playing' then return '{}'::jsonb; end if;

  if coalesce(v_room.last_result->>'type','') in ('round_pause','timeout_pause')
     and coalesce((v_room.last_result->>'round')::int,-1) = v_room.round_index then
    return v_room.last_result;
  end if;

  if clock_timestamp() < v_room.round_started_at+interval '30 seconds' then return '{}'::jsonb; end if;

  for v_uid in
    select user_id from public.vocab_race_players
     where room_id = p_room and answered_round <> v_room.round_index
  loop
    perform ldd_private_game.award('race',p_room,v_uid,-1);
  end loop;

  update public.vocab_race_players
     set wrong_count = wrong_count+case when answered_round<>v_room.round_index then 1 else 0 end,
         round_outcome = case when answered_round<>v_room.round_index then 'timeout' else round_outcome end,
         answered_round = v_room.round_index,
         lane = 2,lane_entered_at = clock_timestamp()
   where room_id = p_room;

  v_result := jsonb_build_object('type','timeout','reason','timeout','round',v_room.round_index,'at',clock_timestamp());
  if v_room.round_index >= 19 then
    perform public.vocab_race_finish_locked(p_room,v_result);
    return v_result;
  end if;

  v_pause_until := clock_timestamp()+interval '1.2 seconds';
  v_result := jsonb_build_object(
    'type','round_pause','reason','timeout','round',v_room.round_index,'at',clock_timestamp(),
    'pause_until',v_pause_until,'round_result',v_result
  );
  update public.vocab_race_rooms set collision_enabled = false,last_result = v_result where id = p_room;
  return v_result;
end;
$function$;

-- Keep these RPCs available to authenticated clients; the functions now check auth.uid()
-- and confirm membership before making any cross-row state change.
revoke all on function public.has_submitted_translation(integer,uuid) from public, anon;
revoke all on function public.vocab_race_resolve_obstacle(uuid,integer,integer) from public, anon;
revoke all on function public.vocab_race_resolve_timeout(uuid) from public, anon;

grant execute on function public.has_submitted_translation(integer,uuid) to authenticated, service_role;
grant execute on function public.vocab_race_resolve_obstacle(uuid,integer,integer) to authenticated, service_role;
grant execute on function public.vocab_race_resolve_timeout(uuid) to authenticated, service_role;

-- Narrow identity-gated policies from PUBLIC to AUTHENTICATED.
-- Their predicates already require a Supabase user identity or teacher email,
-- so this does not change any signed-in learner/teacher permissions. It prevents
-- anonymous requests from reaching private progress, submissions, comments and
-- teacher-management policies at all. Public content-read policies are untouched.
do $rls_role_hardening$
declare
  r record;
begin
  -- Make this migration safe to re-run. Older environments may still have
  -- identity-gated PUBLIC policies; the current production project has already
  -- narrowed them, so an exact expected-row count would incorrectly abort here.
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and roles::text = '{public}'
      and (
        coalesce(qual, '') ilike '%auth.uid%'
        or coalesce(qual, '') ilike '%auth.jwt%'
        or coalesce(qual, '') ilike '%auth.role%'
        or coalesce(with_check, '') ilike '%auth.uid%'
        or coalesce(with_check, '') ilike '%auth.jwt%'
        or coalesce(with_check, '') ilike '%auth.role%'
      )
  loop
    execute format(
      'alter policy %I on %I.%I to authenticated',
      r.policyname, r.schemaname, r.tablename
    );
  end loop;

  if exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and roles::text = '{public}'
      and (
        coalesce(qual, '') ilike '%auth.uid%'
        or coalesce(qual, '') ilike '%auth.jwt%'
        or coalesce(qual, '') ilike '%auth.role%'
        or coalesce(with_check, '') ilike '%auth.uid%'
        or coalesce(with_check, '') ilike '%auth.jwt%'
        or coalesce(with_check, '') ilike '%auth.role%'
      )
  ) then
    raise exception 'Identity-gated PUBLIC RLS policies remain after hardening';
  end if;
end
$rls_role_hardening$;


-- Remove table-level capabilities that bypass row-level policies.
-- TRUNCATE is not governed by RLS; REFERENCES and TRIGGER are not needed by browser clients.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger on tables from anon, authenticated;

-- Anonymous clients only need read access to intentionally public content.
-- There are no anon INSERT/UPDATE/DELETE policies in the current schema, so
-- these table-level DML grants are unnecessary defense-in-depth permissions.
revoke insert, update, delete on all tables in schema public from anon;
alter default privileges for role postgres in schema public
  revoke insert, update, delete on tables from anon;

-- Study time is read directly by the profile UI, but written only by the server-side RPC.
-- The old direct INSERT/UPDATE policies were redundant and allowed clients to bypass the
-- heartbeat limits.
revoke all on table public.study_time_log from anon;
revoke insert, update, delete on table public.study_time_log from authenticated;
grant select on table public.study_time_log to authenticated;
drop policy if exists "insert own study time" on public.study_time_log;
drop policy if exists "update own study time" on public.study_time_log;

create or replace function public.increment_study_time(p_seconds integer)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_requested integer := least(greatest(coalesce(p_seconds, 0), 0), 60);
  v_now timestamptz := clock_timestamp();
begin
  if v_uid is null then
    raise exception 'Chưa đăng nhập';
  end if;
  if v_requested <= 0 then
    return;
  end if;

  insert into public.study_time_log(user_id, study_date, seconds, updated_at)
  values(v_uid, current_date, v_requested, v_now)
  on conflict(user_id, study_date)
  do update set
    seconds = public.study_time_log.seconds +
      case
        when v_now - public.study_time_log.updated_at >= interval '55 seconds'
        then greatest(
          0,
          least(
            v_requested,
            floor(extract(epoch from (v_now - public.study_time_log.updated_at)))::integer
          )
        )
        else 0
      end,
    updated_at = case
      when v_now - public.study_time_log.updated_at >= interval '55 seconds'
      then v_now
      else public.study_time_log.updated_at
    end;
end;
$function$;

revoke all on function public.increment_study_time(integer) from public, anon;
grant execute on function public.increment_study_time(integer) to authenticated, service_role;

-- Purchases/equipping are transactional SECURITY DEFINER RPCs. Keep browser reads,
-- but prevent a client from manufacturing inventory or purchase history with direct REST writes.
revoke all on table public.student_shop_inventory from anon;
revoke all on table public.student_shop_transactions from anon;
revoke all on table public.student_shop_equipped from anon;
revoke insert, update, delete on table public.student_shop_inventory from authenticated;
revoke insert, update, delete on table public.student_shop_transactions from authenticated;
revoke insert, update, delete on table public.student_shop_equipped from authenticated;
grant select on table public.student_shop_inventory to authenticated;
grant select on table public.student_shop_transactions to authenticated;
grant select on table public.student_shop_equipped to authenticated;

-- These tables are written through SECURITY DEFINER / service-side scoring paths.
-- Keep the student's own SELECT access; never let the anonymous role inspect them.
revoke all on table public.news_translation_scores from anon;
revoke insert, update, delete on table public.news_translation_scores from authenticated;
grant select on table public.news_translation_scores to authenticated;

revoke all on table public.vocab_race_points from anon;
revoke insert, update, delete on table public.vocab_race_points from authenticated;
grant select on table public.vocab_race_points to authenticated;

-- The diligence UI still upserts the learner's own progress summary. No browser delete
-- path is needed; the teacher row is hidden by setting excluded=true rather than deleting it.
revoke all on table public.diligence_scores from anon;
revoke delete on table public.diligence_scores from authenticated;
grant select, insert, update on table public.diligence_scores to authenticated;

notify pgrst, 'reload schema';

commit;
