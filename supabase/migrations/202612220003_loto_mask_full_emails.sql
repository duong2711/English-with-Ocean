-- Loto shared-state privacy: use the verified Auth email claim for display
-- and store only its local part. Never trust a caller-supplied email.
CREATE OR REPLACE FUNCTION public.loto_claim_role(
  p_role text,
  p_user_id uuid,
  p_email text
)
RETURNS public.loto_game
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  r public.loto_game;
  v_uid uuid := (SELECT auth.uid());
  v_email text := lower(coalesce((SELECT auth.jwt()) ->> 'email', ''));
  v_display_name text;
BEGIN
  IF v_uid IS NULL OR p_user_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  -- Keep the familiar email prefix shown in the UI, but never persist the
  -- complete address. Ignore p_email because it is client-controlled.
  v_display_name := CASE
    WHEN position('@' IN v_email) > 1 THEN split_part(v_email, '@', 1)
    ELSE 'Người chơi ' || left(v_uid::text, 6)
  END;

  SELECT * INTO r
  FROM public.loto_game
  WHERE id = 1
  FOR UPDATE;

  IF r.status <> 'lobby' THEN
    RAISE EXCEPTION 'game_already_started';
  END IF;

  -- One real account may occupy exactly one role only.
  IF (p_role <> 'admin' AND r.admin_id = p_user_id)
     OR (p_role <> 'player1' AND r.player1_id = p_user_id)
     OR (p_role <> 'player2' AND r.player2_id = p_user_id) THEN
    RAISE EXCEPTION 'one_role_only';
  END IF;

  IF p_role = 'admin' THEN
    IF r.admin_id IS NOT NULL AND r.admin_id <> p_user_id THEN
      RAISE EXCEPTION 'role_taken';
    END IF;
    UPDATE public.loto_game
       SET admin_id = p_user_id, admin_email = v_display_name, updated_at = now()
     WHERE id = 1;
  ELSIF p_role = 'player1' THEN
    IF r.player1_id IS NOT NULL AND r.player1_id <> p_user_id THEN
      RAISE EXCEPTION 'role_taken';
    END IF;
    UPDATE public.loto_game
       SET player1_id = p_user_id, player1_email = v_display_name, updated_at = now()
     WHERE id = 1;
  ELSIF p_role = 'player2' THEN
    IF r.player2_id IS NOT NULL AND r.player2_id <> p_user_id THEN
      RAISE EXCEPTION 'role_taken';
    END IF;
    UPDATE public.loto_game
       SET player2_id = p_user_id, player2_email = v_display_name, updated_at = now()
     WHERE id = 1;
  ELSE
    RAISE EXCEPTION 'invalid_role';
  END IF;

  SELECT * INTO r FROM public.loto_game WHERE id = 1;
  RETURN r;
END
$function$;

-- Mask existing row values immediately; preserve the current display labels.
UPDATE public.loto_game
SET admin_email = CASE
      WHEN position('@' IN coalesce(admin_email, '')) > 1
        THEN split_part(admin_email, '@', 1)
      ELSE admin_email
    END,
    player1_email = CASE
      WHEN position('@' IN coalesce(player1_email, '')) > 1
        THEN split_part(player1_email, '@', 1)
      ELSE player1_email
    END,
    player2_email = CASE
      WHEN position('@' IN coalesce(player2_email, '')) > 1
        THEN split_part(player2_email, '@', 1)
      ELSE player2_email
    END
WHERE position('@' IN coalesce(admin_email, '')) > 1
   OR position('@' IN coalesce(player1_email, '')) > 1
   OR position('@' IN coalesce(player2_email, '')) > 1;

REVOKE ALL ON FUNCTION public.loto_claim_role(text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.loto_claim_role(text, uuid, text) TO authenticated;
