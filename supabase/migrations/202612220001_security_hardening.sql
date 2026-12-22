-- Phase 1: install server scoring while keeping the legacy browser submit path compatible.
-- Project: ywqbaksmmtvwbojcgsdd
-- After frontend deployment, apply 202612220002_revoke_grade7_client_dml.sql.

-- The live Loto implementation uses public.loto_game; public.loto_rooms is
-- an unused legacy table. Preserve rows but remove client access.
REVOKE ALL PRIVILEGES ON TABLE public.loto_rooms FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS loto_rooms_select ON public.loto_rooms;
DROP POLICY IF EXISTS loto_rooms_insert ON public.loto_rooms;
DROP POLICY IF EXISTS loto_rooms_update ON public.loto_rooms;

-- Make the answer-saving RPC the only trusted place to accept draft answers.
-- Direct writes remain temporarily available for the old browser to submit;
-- the trigger below server-scores and freezes every submitted attempt.
CREATE OR REPLACE FUNCTION public.grade7_save_answer(
  p_test_id text,
  p_question_key text,
  p_answer text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_rows integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to save your answer';
  END IF;
  IF p_test_id IS NULL OR length(p_test_id) NOT BETWEEN 5 AND 100
     OR p_question_key IS NULL OR p_question_key !~ '^[IVX]+-[0-9]{1,3}$'
     OR p_answer IS NULL OR length(p_answer) > 5000 THEN
    RAISE EXCEPTION 'Invalid workbook answer';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.grade7_book_test_keys k
    WHERE k.test_id = p_test_id AND k.question_key = p_question_key
  ) THEN
    RAISE EXCEPTION 'Unknown workbook question';
  END IF;

  INSERT INTO public.grade7_book_test_attempts(user_id, test_id, answers, status, updated_at)
  VALUES (v_uid, p_test_id, jsonb_build_object(p_question_key, p_answer), 'draft', now())
  ON CONFLICT (user_id, test_id) DO UPDATE
    SET answers = jsonb_set(
          public.grade7_book_test_attempts.answers,
          ARRAY[p_question_key],
          to_jsonb(p_answer),
          true
        ),
        updated_at = now()
    WHERE public.grade7_book_test_attempts.status = 'draft';

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'This test has already been submitted';
  END IF;
  RETURN true;
END
$function$;

-- New UI calls this RPC directly. It is safe to retry: submitted attempts
-- return their persisted score instead of being recalculated as a new attempt.
CREATE OR REPLACE FUNCTION public.grade7_submit_attempt(p_test_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_attempt public.grade7_book_test_attempts%ROWTYPE;
  v_correct integer := 0;
  v_total integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to submit this test';
  END IF;
  IF p_test_id IS NULL OR length(p_test_id) NOT BETWEEN 5 AND 100
     OR NOT EXISTS (
       SELECT 1 FROM public.grade7_book_test_keys k WHERE k.test_id = p_test_id
     ) THEN
    RAISE EXCEPTION 'Invalid workbook test';
  END IF;

  SELECT * INTO v_attempt
  FROM public.grade7_book_test_attempts a
  WHERE a.user_id = v_uid AND a.test_id = p_test_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No saved answers for this test';
  END IF;

  IF v_attempt.status = 'submitted' THEN
    RETURN jsonb_build_object(
      'attempt_id', v_attempt.id,
      'score_correct', coalesce(v_attempt.score_correct, 0),
      'score_total', coalesce(v_attempt.score_total, 0),
      'status', 'submitted'
    );
  END IF;
  IF v_attempt.status <> 'draft' THEN
    RAISE EXCEPTION 'Invalid workbook attempt status';
  END IF;

  SELECT
    count(*) FILTER (
      WHERE coalesce(v_attempt.answers ->> k.question_key, '') = k.answer
    )::integer,
    count(*)::integer
  INTO v_correct, v_total
  FROM public.grade7_book_test_keys k
  WHERE k.test_id = p_test_id
    AND k.answer ~ '^[a-j]$';

  IF v_total = 0 THEN
    RAISE EXCEPTION 'No objective answer keys configured for this test';
  END IF;

  UPDATE public.grade7_book_test_attempts a
  SET status = 'submitted',
      score_correct = v_correct,
      score_total = v_total,
      updated_at = now()
  WHERE a.id = v_attempt.id;

  RETURN jsonb_build_object(
    'attempt_id', v_attempt.id,
    'score_correct', v_correct,
    'score_total', v_total,
    'status', 'submitted'
  );
END
$function$;

-- Backfill historical submissions before requiring server scores for answer release.
WITH scored AS (
  SELECT
    a.id,
    count(*) FILTER (
      WHERE coalesce(a.answers ->> k.question_key, '') = k.answer
    )::integer AS score_correct,
    count(*)::integer AS score_total
  FROM public.grade7_book_test_attempts a
  JOIN public.grade7_book_test_keys k ON k.test_id = a.test_id
  WHERE a.status = 'submitted'
    AND k.answer ~ '^[a-j]$'
  GROUP BY a.id
)
UPDATE public.grade7_book_test_attempts a
SET score_correct = s.score_correct,
    score_total = s.score_total
FROM scored s
WHERE a.id = s.id
  AND (a.score_correct IS DISTINCT FROM s.score_correct
       OR a.score_total IS DISTINCT FROM s.score_total);

-- Compatibility guard for old frontend builds:
-- * any transition to submitted is scored by PostgreSQL;
-- * after submission, answers/status are immutable;
-- * caller cannot spoof owner or machine score values.
CREATE OR REPLACE FUNCTION public.grade7_guard_attempt()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_role text := coalesce((SELECT auth.role()), '');
  v_correct integer := 0;
  v_total integer := 0;
BEGIN
  IF v_uid IS NULL AND v_role <> 'service_role' THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;
  IF v_uid IS NOT NULL AND NEW.user_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Cannot write another learner attempt';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.test_id IS DISTINCT FROM OLD.test_id THEN
      RAISE EXCEPTION 'Attempt owner and test are immutable';
    END IF;
    IF OLD.status = 'submitted'
       AND (NEW.status IS DISTINCT FROM OLD.status
            OR NEW.answers IS DISTINCT FROM OLD.answers) THEN
      RAISE EXCEPTION 'Submitted attempts are immutable';
    END IF;
  END IF;

  IF NEW.status = 'submitted' THEN
    SELECT
      count(*) FILTER (
        WHERE coalesce(NEW.answers ->> k.question_key, '') = k.answer
      )::integer,
      count(*)::integer
    INTO v_correct, v_total
    FROM public.grade7_book_test_keys k
    WHERE k.test_id = NEW.test_id
      AND k.answer ~ '^[a-j]$';
    IF v_total = 0 THEN
      RAISE EXCEPTION 'No objective answer keys configured for this test';
    END IF;
    NEW.score_correct := v_correct;
    NEW.score_total := v_total;
  ELSE
    NEW.score_correct := NULL;
    NEW.score_total := NULL;
  END IF;
  RETURN NEW;
END
$function$;

DROP TRIGGER IF EXISTS grade7_guard_attempt ON public.grade7_book_test_attempts;
CREATE TRIGGER grade7_guard_attempt
BEFORE INSERT OR UPDATE ON public.grade7_book_test_attempts
FOR EACH ROW EXECUTE FUNCTION public.grade7_guard_attempt();

-- Release keys only to a learner whose own attempt has a persisted server score,
-- or to the teacher identified by the verified JWT email claim.
CREATE OR REPLACE FUNCTION public.grade7_get_answer_key(p_test_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_email text := lower(coalesce((SELECT auth.jwt()) ->> 'email', ''));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;
  IF p_test_id IS NULL OR length(p_test_id) NOT BETWEEN 5 AND 100 THEN
    RAISE EXCEPTION 'Invalid test';
  END IF;
  IF v_email <> 'lddbaiu@gmail.com' AND NOT EXISTS (
    SELECT 1 FROM public.grade7_book_test_attempts a
    WHERE a.user_id = v_uid
      AND a.test_id = p_test_id
      AND a.status = 'submitted'
      AND a.score_total IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'The answer key opens after the server has scored your submission';
  END IF;
  RETURN coalesce((
    SELECT jsonb_object_agg(k.question_key, k.answer)
    FROM public.grade7_book_test_keys k
    WHERE k.test_id = p_test_id
  ), '{}'::jsonb);
END
$function$;

REVOKE ALL ON FUNCTION public.grade7_save_answer(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grade7_save_answer(text, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.grade7_submit_attempt(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grade7_submit_attempt(text) TO authenticated;
REVOKE ALL ON FUNCTION public.grade7_get_answer_key(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grade7_get_answer_key(text) TO authenticated;
REVOKE ALL ON FUNCTION public.grade7_guard_attempt() FROM PUBLIC, anon, authenticated;
