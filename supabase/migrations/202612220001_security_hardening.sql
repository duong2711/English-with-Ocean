-- Security hardening for Grade 7 workbook submissions and retired Loto room table.
-- Project: ywqbaksmmtvwbojcgsdd

-- Current Loto uses validated public.loto_game RPCs. loto_rooms is legacy and
-- has no references in the current tracked website source. Preserve its data,
-- but deny client access and remove its permissive policies.
REVOKE ALL PRIVILEGES ON TABLE public.loto_rooms FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS loto_rooms_select ON public.loto_rooms;
DROP POLICY IF EXISTS loto_rooms_insert ON public.loto_rooms;
DROP POLICY IF EXISTS loto_rooms_update ON public.loto_rooms;

-- Students must not set status or score by direct table writes.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.grade7_book_test_attempts FROM PUBLIC, anon, authenticated;
REVOKE INSERT (user_id, test_id, answers, status, updated_at),
       UPDATE (answers, status, updated_at)
  ON TABLE public.grade7_book_test_attempts FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Insert own grade7 workbook attempts" ON public.grade7_book_test_attempts;
DROP POLICY IF EXISTS "Update own grade7 workbook attempts" ON public.grade7_book_test_attempts;

-- Save one answer at a time. Identity is always taken from auth.uid().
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
    SELECT 1
    FROM public.grade7_book_test_keys k
    WHERE k.test_id = p_test_id
      AND k.question_key = p_question_key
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

-- Score choice/matching answers in PostgreSQL when a learner submits.
-- Single-letter a-j answer-key rows are objective; written keys remain teacher-graded.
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

  SELECT *
  INTO v_attempt
  FROM public.grade7_book_test_attempts a
  WHERE a.user_id = v_uid
    AND a.test_id = p_test_id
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

-- Backfill scores for submissions created by the former browser-side flow.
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

-- Unlock the answer key only after a server-scored submission by its owner.
-- A teacher may inspect keys through the verified JWT email claim.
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
    SELECT 1
    FROM public.grade7_book_test_attempts a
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
