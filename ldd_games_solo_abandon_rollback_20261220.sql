-- Applied to Supabase as migration rollback_solo_game_abandon_20261220.
-- Reverts only the single-player abandon RPCs added on 2026-12-19.
-- Multiplayer room/leave functions and all game tables remain untouched.
DROP FUNCTION IF EXISTS public.ldd_shooter_abandon_solo(uuid);
DROP FUNCTION IF EXISTS public.vocab_race_abandon_solo(uuid);
DROP FUNCTION IF EXISTS public.loto_abandon_solo(uuid);
NOTIFY pgrst, 'reload schema';
