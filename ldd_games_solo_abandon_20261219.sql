-- LDD English: abandon an unfinished solo run when the learner exits.
-- Multiplayer leave behavior remains in ldd_games_leave_midgame_20261217.sql.
-- Solo room rows are deleted, not marked finished, so no completion result is recorded.

-- Bắn từ + Tìm từ còn thiếu share the shooter room tables.
CREATE OR REPLACE FUNCTION public.ldd_shooter_abandon_solo(p_room uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $fn$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_room public.ldd_shooter_rooms;
  v_players integer;
  v_mine integer;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;

  SELECT * INTO v_room
    FROM public.ldd_shooter_rooms
   WHERE id = p_room
   FOR UPDATE;

  -- Idempotent for pagehide beacon + ordinary exit occurring close together.
  IF NOT FOUND THEN RETURN false; END IF;

  IF v_room.status <> 'playing'
     OR v_room.capacity <> 1
     OR v_room.host_user_id IS DISTINCT FROM v_uid
  THEN
    RAISE EXCEPTION 'not_solo_room';
  END IF;

  SELECT count(*)::integer,
         count(*) FILTER (WHERE user_id = v_uid)::integer
    INTO v_players, v_mine
    FROM public.ldd_shooter_players
   WHERE room_id = p_room;

  IF v_players <> 1 OR v_mine <> 1 THEN
    RAISE EXCEPTION 'solo_room_membership_changed';
  END IF;

  -- All child tables (players, claims, wrong attempts) cascade from the room.
  DELETE FROM public.ldd_shooter_rooms WHERE id = p_room;
  RETURN true;
END
$fn$;

-- Đua xe: solo is explicitly marked in the first question's play_mode field.
CREATE OR REPLACE FUNCTION public.vocab_race_abandon_solo(p_room uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $fn$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_room public.vocab_race_rooms;
  v_players integer;
  v_mine integer;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;

  SELECT * INTO v_room
    FROM public.vocab_race_rooms
   WHERE id = p_room
   FOR UPDATE;

  IF NOT FOUND THEN RETURN false; END IF;

  IF v_room.status <> 'playing'
     OR v_room.host_user_id IS DISTINCT FROM v_uid
     OR coalesce(v_room.questions -> 0 ->> 'play_mode', '') <> 'solo'
  THEN
    RAISE EXCEPTION 'not_solo_room';
  END IF;

  SELECT count(*)::integer,
         count(*) FILTER (WHERE user_id = v_uid)::integer
    INTO v_players, v_mine
    FROM public.vocab_race_players
   WHERE room_id = p_room;

  IF v_players <> 1 OR v_mine <> 1 THEN
    RAISE EXCEPTION 'solo_room_membership_changed';
  END IF;

  -- Presence rows are not FK-linked to rooms; clear them explicitly as well.
  DELETE FROM public.game_presence WHERE game_type = 'race' AND room_key = p_room::text;
  -- Players, lane claims and obstacle waves cascade with the solo room.
  DELETE FROM public.vocab_race_rooms WHERE id = p_room;
  RETURN true;
END
$fn$;

-- Lô tô uses one shared row for all visitors, so only clear it when exactly
-- one real account is participating. A multi-human game is never reset here.
CREATE OR REPLACE FUNCTION public.loto_abandon_solo(p_user_id uuid)
RETURNS public.loto_game
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.loto_game;
  v_role text;
  v_humans integer;
  c_admin constant uuid := '00000000-0000-4000-8000-000000000001';
  c_p1 constant uuid := '00000000-0000-4000-8000-000000000002';
  c_p2 constant uuid := '00000000-0000-4000-8000-000000000003';
BEGIN
  IF v_uid IS NULL OR p_user_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_row
    FROM public.loto_game
   WHERE id = 1
   FOR UPDATE;

  IF NOT FOUND THEN RETURN NULL; END IF;

  v_role := CASE
    WHEN v_row.admin_id = v_uid THEN 'admin'
    WHEN v_row.player1_id = v_uid THEN 'player1'
    WHEN v_row.player2_id = v_uid THEN 'player2'
    ELSE NULL
  END;

  IF v_role IS NULL THEN RAISE EXCEPTION 'not_participant'; END IF;
  IF v_row.status <> 'playing' THEN RETURN v_row; END IF;

  SELECT count(DISTINCT participant_id)::integer
    INTO v_humans
    FROM unnest(ARRAY[v_row.admin_id, v_row.player1_id, v_row.player2_id]) AS p(participant_id)
   WHERE participant_id IS NOT NULL
     AND participant_id NOT IN (c_admin, c_p1, c_p2);

  IF v_humans <> 1 THEN
    -- Protect every shared game with more than one real participant.
    RETURN v_row;
  END IF;

  -- Loto uses the shared room key "1"; remove only its now-abandoned presence.
  DELETE FROM public.game_presence WHERE game_type = 'loto' AND room_key = '1';

  UPDATE public.loto_game
     SET status = 'lobby',
         admin_id = NULL, admin_email = NULL,
         player1_id = NULL, player1_email = NULL,
         player2_id = NULL, player2_email = NULL,
         numbers = '{}', sheet1 = '{}', sheet2 = '{}',
         cell_status = '{}'::jsonb,
         called_numbers = '{}', current_call = NULL, pending_number = NULL,
         warning_count = 0, warning_log = '{}',
         winner = NULL, win_reason = NULL,
         lifecycle_state = 'active', lifecycle_paused_at = NULL,
         lifecycle_deadline = NULL, lifecycle_confirm_deadline = NULL,
         lifecycle_reason = NULL,
         updated_at = now()
   WHERE id = 1
   RETURNING * INTO v_row;

  RETURN v_row;
END
$fn$;

REVOKE ALL ON FUNCTION public.ldd_shooter_abandon_solo(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.vocab_race_abandon_solo(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.loto_abandon_solo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ldd_shooter_abandon_solo(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vocab_race_abandon_solo(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.loto_abandon_solo(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
