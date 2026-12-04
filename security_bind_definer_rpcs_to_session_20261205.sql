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
  v_count integer;
  r record;
begin
  select count(*) into v_count
  from pg_policies
  where schemaname = 'public'
    and roles = array['public']::name[]
    and (
      coalesce(qual, '') ilike '%auth.uid%'
      or coalesce(qual, '') ilike '%auth.jwt%'
      or coalesce(qual, '') ilike '%auth.role%'
      or coalesce(with_check, '') ilike '%auth.uid%'
      or coalesce(with_check, '') ilike '%auth.jwt%'
      or coalesce(with_check, '') ilike '%auth.role%'
    );

  if v_count <> 76 then
    raise exception 'Expected 76 identity-gated PUBLIC RLS policies; found %; review schema before applying', v_count;
  end if;

  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and roles = array['public']::name[]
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
end
$rls_role_hardening$;

notify pgrst, 'reload schema';

commit;
