-- Remove unused anonymous access from private student schedule and race-state tables.
-- Authenticated learners keep their existing privileges and member/teacher RLS policies.
-- RLS already denies anonymous reads; revoking table privileges adds defense in depth.
begin;

revoke select, maintain on table
  public.schedule_data,
  public.vocab_race_rooms,
  public.vocab_race_players,
  public.vocab_race_lane_claims,
  public.vocab_race_obstacle_waves
from anon;

commit;

notify pgrst, 'reload schema';
