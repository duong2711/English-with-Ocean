-- This SECURITY DEFINER function is a trigger-only implementation detail.
-- The trigger continues to invoke it, but browser clients cannot call it directly.
REVOKE ALL ON FUNCTION public.ldd_movie_vocab_auto_enqueue() FROM PUBLIC, anon, authenticated;
