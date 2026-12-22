-- Phase 2: apply only after the new Grade 7 frontend is deployed and verified.
-- The compatibility trigger in 202612220001_security_hardening.sql remains active.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.grade7_book_test_attempts FROM PUBLIC, anon, authenticated;
REVOKE INSERT (user_id, test_id, answers, status, updated_at),
       UPDATE (answers, status, updated_at)
  ON TABLE public.grade7_book_test_attempts FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Insert own grade7 workbook attempts" ON public.grade7_book_test_attempts;
DROP POLICY IF EXISTS "Update own grade7 workbook attempts" ON public.grade7_book_test_attempts;
