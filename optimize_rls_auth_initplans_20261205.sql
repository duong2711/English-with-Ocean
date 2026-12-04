-- Optimize policy predicates so auth context is evaluated once per statement.
-- This is a semantics-preserving rewrite: only raw auth.uid()/auth.jwt()/auth.role()
-- calls are wrapped in scalar SELECT subqueries per Supabase RLS guidance.
-- Identity predicates, roles, USING/WITH CHECK logic and public access are unchanged.

begin;

alter policy "conj_sessions_insert_own" on public."conj_practice_sessions" with check (((select auth.uid()) = user_id));

alter policy "conj_sessions_select_own" on public."conj_practice_sessions" using (((select auth.uid()) = user_id));

alter policy "conj_stats_insert_own" on public."conj_practice_stats" with check (((select auth.uid()) = user_id));

alter policy "conj_stats_select_own" on public."conj_practice_stats" using (((select auth.uid()) = user_id));

alter policy "conj_stats_update_own" on public."conj_practice_stats" using (((select auth.uid()) = user_id));

alter policy "LDD teacher manages own Facebook workspace" on public."ldd_facebook_workspace" using ((((select auth.uid()) = owner_id) AND (lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text))) with check ((((select auth.uid()) = owner_id) AND (lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text)));

alter policy "news_translation_scores_read_own" on public."news_translation_scores" using (((select auth.uid()) = user_id));

alter policy "podcast_content_teacher_write" on public."podcast_content" using ((((select auth.jwt()) ->> 'email'::text) = 'lddbaiu@gmail.com'::text)) with check ((((select auth.jwt()) ->> 'email'::text) = 'lddbaiu@gmail.com'::text));

alter policy "podcast_progress_own_insert" on public."podcast_fill_progress" with check (((select auth.uid()) = user_id));

alter policy "podcast_progress_own_select" on public."podcast_fill_progress" using (((select auth.uid()) = user_id));

alter policy "podcast_progress_own_update" on public."podcast_fill_progress" using (((select auth.uid()) = user_id)) with check (((select auth.uid()) = user_id));

alter policy "schedule_data_teacher_full_access" on public."schedule_data" using ((((select auth.jwt()) ->> 'email'::text) = 'lddbaiu@gmail.com'::text)) with check ((((select auth.jwt()) ->> 'email'::text) = 'lddbaiu@gmail.com'::text));

alter policy "student can read own grade assignment" on public."student_grade_assignments" using (((lower(email) = lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text))) OR (lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text)));

alter policy "student can register own grade row" on public."student_grade_assignments" with check ((((lower(email) = lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text))) AND (grade_level IS NULL) AND (learning_track IS NULL)) OR (lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text)));

alter policy "teacher can delete grade assignments" on public."student_grade_assignments" using ((lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text));

alter policy "teacher can update grade assignments" on public."student_grade_assignments" using ((lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text)) with check ((lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text));

alter policy "teacher_read_all_bandwidth" on public."user_bandwidth" using ((((select auth.jwt()) ->> 'email'::text) = 'lddbaiu@gmail.com'::text));

alter policy "Teacher can delete curated vocab images" on public."vocab_image_library" using ((lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text));

alter policy "Teacher can insert curated vocab images" on public."vocab_image_library" with check ((lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text));

alter policy "Teacher can update curated vocab images" on public."vocab_image_library" using ((lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text)) with check ((lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text));

alter policy "race points own read" on public."vocab_race_points" using (((user_id = (select auth.uid())) OR (lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text)));

alter policy "Only teacher reads Whisper reports" on public."whisper_word_reports" using ((lower(COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)) = 'lddbaiu@gmail.com'::text));

commit;
