-- Limit authenticated reads to the student's own schedule, score row and game rooms.
-- Preserve teacher access, the top-10 public leaderboard, public learning content,
-- and all existing room join/create RPC flows.

begin;

-- These helper functions live in the non-API private schema. SECURITY DEFINER lets
-- the policy test membership/rank without recursively applying the same table's RLS.
create or replace function private.vocab_race_is_room_member(p_room uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select
    p_room is not null
    and exists (
      select 1
      from public.vocab_race_players p
      where p.room_id = p_room
        and p.user_id = (select auth.uid())
    );
$function$;

revoke all on function private.vocab_race_is_room_member(uuid) from public, anon;
grant execute on function private.vocab_race_is_room_member(uuid) to authenticated, service_role;

-- A learner can read their own score row, public leaderboard rows (top 10, including
-- ties at the cutoff), and the teacher can read all rows for student administration.
create or replace function private.diligence_score_visible_to_user(
  p_user_id uuid,
  p_excluded boolean
)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select
    p_user_id is not null
    and (
      p_user_id = (select auth.uid())
      or lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'lddbaiu@gmail.com'
      or (
        coalesce(p_excluded, false) = false
        and exists (
          select 1
          from public.diligence_scores target
          where target.user_id = p_user_id
            and target.excluded = false
            and (
              select count(*)
              from public.diligence_scores ahead
              where ahead.excluded = false
                and (
                  (target.diligence_score is not null and ahead.diligence_score is null)
                  or ahead.diligence_score > target.diligence_score
                )
            ) < 10
        )
      )
    );
$function$;

revoke all on function private.diligence_score_visible_to_user(uuid, boolean) from public, anon;
grant execute on function private.diligence_score_visible_to_user(uuid, boolean) to authenticated, service_role;

-- The UI already reads student schedules through get_my_schedule(), which returns
-- only slots assigned to auth.jwt()->>'email'. Teachers still read/write the full row.
drop policy if exists "schedule_data_select_all" on public.schedule_data;

-- The app's shared leaderboard renders the top 10 only. Do not expose every learner's
-- score breakdown through an unrestricted PostgREST SELECT.
drop policy if exists "select_all_diligence_scores_authenticated" on public.diligence_scores;
create policy "diligence_scores_visible_to_owner_top10_and_teacher"
on public.diligence_scores
for select
to authenticated
using (private.diligence_score_visible_to_user(user_id, excluded));

-- The learner UI reads only these five public leaderboard fields. Keep every
-- INSERT/UPDATE column grant unchanged, but prevent reading the underlying
-- per-skill score breakdowns for other learners (and even for top-10 rows).
revoke select on table public.diligence_scores from authenticated;

do $score_columns$
declare
  r record;
begin
  for r in
    select a.attname
    from pg_attribute a
    where a.attrelid = 'public.diligence_scores'::regclass
      and a.attnum > 0
      and not a.attisdropped
      and a.attname not in ('user_id','display_name','avatar_url','diligence_score','excluded')
  loop
    execute format(
      'revoke select (%I) on table public.diligence_scores from authenticated',
      r.attname
    );
  end loop;
end
$score_columns$;

grant select (user_id,display_name,avatar_url,diligence_score,excluded)
on table public.diligence_scores to authenticated;

-- All direct race-room reads happen after room creation/join or while restoring the
-- caller's own room. Joining by six-character code remains inside the existing
-- SECURITY DEFINER vocab_race_join_room RPC, which inserts the member before RLS reads.
drop policy if exists "race rooms readable" on public.vocab_race_rooms;
create policy "race_rooms_read_members"
on public.vocab_race_rooms
for select
to authenticated
using (private.vocab_race_is_room_member(id));

drop policy if exists "race players readable" on public.vocab_race_players;
create policy "race_players_read_room_members"
on public.vocab_race_players
for select
to authenticated
using (private.vocab_race_is_room_member(room_id));

drop policy if exists "race claims readable" on public.vocab_race_lane_claims;
create policy "race_claims_read_room_members"
on public.vocab_race_lane_claims
for select
to authenticated
using (private.vocab_race_is_room_member(room_id));

drop policy if exists "race obstacle waves readable" on public.vocab_race_obstacle_waves;
create policy "race_obstacle_waves_read_room_members"
on public.vocab_race_obstacle_waves
for select
to authenticated
using (private.vocab_race_is_room_member(room_id));

commit;

notify pgrst, 'reload schema';
