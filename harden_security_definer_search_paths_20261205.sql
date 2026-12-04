-- SECURITY DEFINER functions must not resolve attacker-controlled temporary objects
-- ahead of trusted application objects. Keep each function's existing schema order,
-- but list pg_temp explicitly last so it is not implicitly searched first.

alter function public.get_my_schedule()
  set search_path to public, pg_temp;
alter function public.get_wimpy_translation_progress(text)
  set search_path to public, pg_temp;
alter function public.has_submitted_translation(integer, uuid)
  set search_path to public, pg_temp;
alter function public.increment_study_time(integer)
  set search_path to public, pg_temp;
alter function public.ldd_touch_student_site_presence()
  set search_path to pg_catalog, public, pg_temp;

alter function public.loto_bot_answer(text, uuid)
  set search_path to public, pg_temp;
alter function public.loto_bot_call_next(uuid)
  set search_path to public, pg_temp;
alter function public.loto_claim_role(text, uuid, text)
  set search_path to public, pg_temp;
alter function public.loto_random_number(uuid)
  set search_path to public, pg_temp;
alter function public.loto_release_role(text, uuid)
  set search_path to public, pg_temp;
alter function public.loto_reset_full(uuid)
  set search_path to public, pg_temp;
alter function public.loto_resolve_timeout()
  set search_path to public, pg_temp;
alter function public.loto_set_timer_seconds(integer, uuid)
  set search_path to public, pg_temp;
alter function public.loto_start_game(uuid, integer)
  set search_path to public, pg_temp;
alter function public.loto_submit_answer(text, integer, uuid)
  set search_path to public, pg_temp;
alter function public.loto_submit_call(text, uuid)
  set search_path to public, pg_temp;

alter function public.my_private_test_feedback()
  set search_path to pg_catalog, pg_temp;
alter function public.record_comic_bold_word_lookup(integer, text, integer, text)
  set search_path to public, pg_temp;
alter function public.record_comic_frame_word_rewards(integer, text, integer, text[])
  set search_path to public, pg_temp;
alter function public.submit_wimpy_translation_answer(text, integer, text)
  set search_path to public, pg_temp;
alter function public.upsert_user_vocabulary_sense(text, text, text, text, text, text, text, text)
  set search_path to public, pg_temp;

alter function public.vocab_race_advance_after_pause(uuid, integer)
  set search_path to public, pg_temp;
alter function public.vocab_race_claim_lane(uuid, integer, integer)
  set search_path to public, pg_temp;
alter function public.vocab_race_end_room_host(uuid)
  set search_path to public, pg_temp;
alter function public.vocab_race_join_room(text, text)
  set search_path to public, pg_temp;
alter function public.vocab_race_leave_room(uuid)
  set search_path to public, pg_temp;
alter function public.vocab_race_resolve_obstacle(uuid, integer, integer)
  set search_path to public, pg_temp;
alter function public.vocab_race_resolve_timeout(uuid)
  set search_path to public, pg_temp;
alter function public.vocab_race_set_lane(uuid, integer, integer)
  set search_path to public, pg_temp;
alter function public.vocab_race_start_room(uuid)
  set search_path to public, pg_temp;
