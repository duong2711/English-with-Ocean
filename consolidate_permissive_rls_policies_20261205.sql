-- Consolidate overlapping permissive RLS policies without changing user-visible access.
-- Student/teacher read paths are combined where the predicates are equivalent.
-- Public content remains publicly readable; teacher write access is split from public reads.
begin;

-- Comments: student sees their own comments; teacher sees all.
drop policy if exists "Cho phép xem bình luận cá nhân" on public.comments;
drop policy if exists "Teachers can read all comments" on public.comments;
create policy "comments_select_own_or_teacher"
on public.comments for select to authenticated
using (
  (user_id = (select auth.uid()))
  or ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com')
);

-- Custom-test submissions: preserve student-owned ALL and teacher ALL access in one rule.
-- Remove the older duplicate teacher UPDATE policy as the teacher ALL rule already covered it.
drop policy if exists "student_manage_own_submission" on public.custom_test_submissions;
drop policy if exists "teacher_full_access_submissions" on public.custom_test_submissions;
drop policy if exists "teacher can update any custom_test_submission" on public.custom_test_submissions;
create policy "submissions_student_or_teacher_all"
on public.custom_test_submissions for all to authenticated
using (
  ((select auth.jwt() ->> 'email') = student_email)
  or ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com')
)
with check (
  ((select auth.jwt() ->> 'email') = student_email)
  or ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com')
);

-- Custom tests: merge the student-assignment read path with teacher read access.
-- Teacher writes stay limited to teacher identity.
drop policy if exists "student_view_assigned_tests" on public.custom_tests;
drop policy if exists "teacher_full_access_tests" on public.custom_tests;
create policy "student_or_teacher_read_custom_tests"
on public.custom_tests for select to authenticated
using (
  (
    status = 'published'
    and ((select auth.jwt() ->> 'email') = any(student_emails))
  )
  or ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com')
);
create policy "teacher_insert_custom_tests"
on public.custom_tests for insert to authenticated
with check ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');
create policy "teacher_update_custom_tests"
on public.custom_tests for update to authenticated
using ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com')
with check ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');
create policy "teacher_delete_custom_tests"
on public.custom_tests for delete to authenticated
using ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');

-- Diligence scores: preserve owner updates and teacher moderation.
drop policy if exists "update own diligence score" on public.diligence_scores;
drop policy if exists "teacher_can_update_leaderboard_exclusion" on public.diligence_scores;
create policy "diligence_scores_update_owner_or_teacher"
on public.diligence_scores for update to authenticated
using (
  user_id = (select auth.uid())
  or ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com')
)
with check (
  user_id = (select auth.uid())
  or ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com')
);

-- Grade 7 attempts: one read policy covers the learner and teacher.
drop policy if exists "Read own grade7 workbook attempts" on public.grade7_book_test_attempts;
drop policy if exists "Teacher can review grade7 workbook attempts" on public.grade7_book_test_attempts;
create policy "grade7_attempts_read_owner_or_teacher"
on public.grade7_book_test_attempts for select to authenticated
using (
  user_id = (select auth.uid())
  or lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'lddbaiu@gmail.com'
);

-- Grade 7 reviews: students read published reviews for their own attempts; teacher reads all.
drop policy if exists "Students can read published grade7 reviews" on public.grade7_book_test_reviews;
drop policy if exists "Teacher can read grade7 workbook reviews" on public.grade7_book_test_reviews;
create policy "grade7_reviews_read_student_or_teacher"
on public.grade7_book_test_reviews for select to authenticated
using (
  (
    status = 'published'
    and exists (
      select 1
      from public.grade7_book_test_attempts a
      where a.id = grade7_book_test_reviews.attempt_id
        and a.user_id = (select auth.uid())
    )
  )
  or lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'lddbaiu@gmail.com'
);

-- IELTS reading submissions: the ALL-own policy already includes SELECT-own.
drop policy if exists "reading_subs_select_own" on public.ielts_reading_submissions;

-- Public IELTS reading content remains public. Teacher ALL was only needed for writes.
drop policy if exists "reading_tests_write_teacher_only" on public.ielts_reading_tests;
create policy "reading_tests_teacher_insert"
on public.ielts_reading_tests for insert to authenticated
with check ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');
create policy "reading_tests_teacher_update"
on public.ielts_reading_tests for update to authenticated
using ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com')
with check ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');
create policy "reading_tests_teacher_delete"
on public.ielts_reading_tests for delete to authenticated
using ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');

-- Public listening-stage content remains public; preserve teacher writes.
drop policy if exists "listening_stage_items_write_teacher_only" on public.listening_stage_items;
create policy "listening_stage_items_teacher_insert"
on public.listening_stage_items for insert to authenticated
with check ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');
create policy "listening_stage_items_teacher_update"
on public.listening_stage_items for update to authenticated
using ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com')
with check ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');
create policy "listening_stage_items_teacher_delete"
on public.listening_stage_items for delete to authenticated
using ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');

-- Public podcast content remains public; preserve teacher writes.
drop policy if exists "podcast_content_teacher_write" on public.podcast_content;
create policy "podcast_content_teacher_insert"
on public.podcast_content for insert to authenticated
with check ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');
create policy "podcast_content_teacher_update"
on public.podcast_content for update to authenticated
using ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com')
with check ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');
create policy "podcast_content_teacher_delete"
on public.podcast_content for delete to authenticated
using ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');

-- Private-test attempts: students manage only their rows; teacher retains full access.
drop policy if exists "ptest_attempt_student_own" on public.private_test_attempts;
drop policy if exists "ptest_attempt_teacher_all" on public.private_test_attempts;
create policy "ptest_attempt_student_or_teacher_all"
on public.private_test_attempts for all to authenticated
using (
  student_id = (select auth.uid())
  or lower((select auth.jwt() ->> 'email')) = 'lddbaiu@gmail.com'
)
with check (
  student_id = (select auth.uid())
  or lower((select auth.jwt() ->> 'email')) = 'lddbaiu@gmail.com'
);

-- Private tests: merge teacher/assigned-student reads; retain teacher-only writes.
drop policy if exists "ptest_student_select" on public.private_tests;
drop policy if exists "ptest_teacher_all" on public.private_tests;
create policy "ptest_student_or_teacher_read"
on public.private_tests for select to authenticated
using (
  lower(student_email) = lower((select auth.jwt() ->> 'email'))
  or lower((select auth.jwt() ->> 'email')) = 'lddbaiu@gmail.com'
);
create policy "ptest_teacher_insert"
on public.private_tests for insert to authenticated
with check (lower((select auth.jwt() ->> 'email')) = 'lddbaiu@gmail.com');
create policy "ptest_teacher_update"
on public.private_tests for update to authenticated
using (lower((select auth.jwt() ->> 'email')) = 'lddbaiu@gmail.com')
with check (lower((select auth.jwt() ->> 'email')) = 'lddbaiu@gmail.com');
create policy "ptest_teacher_delete"
on public.private_tests for delete to authenticated
using (lower((select auth.jwt() ->> 'email')) = 'lddbaiu@gmail.com');

-- Shop catalogue: active items remain visible, plus inactive items already owned by the user.
drop policy if exists "shop_catalog_active_read" on public.shop_catalog;
drop policy if exists "shop_catalog_owned_item_read" on public.shop_catalog;
create policy "shop_catalog_active_or_owned_read"
on public.shop_catalog for select to authenticated
using (
  is_active = true
  or exists (
    select 1
    from public.student_shop_inventory i
    where i.user_id = (select auth.uid())
      and i.item_id = shop_catalog.item_id
  )
);

-- Equipped items: own item plus public leaderboard top 10.
drop policy if exists "student_shop_equipped_select_leaderboard" on public.student_shop_equipped;
drop policy if exists "student_shop_equipped_select_own" on public.student_shop_equipped;
create policy "student_shop_equipped_owner_or_leaderboard"
on public.student_shop_equipped for select to authenticated
using (
  (
    (select auth.uid()) is not null
    and user_id = (select auth.uid())
  )
  or user_id in (
    select ds.user_id
    from public.diligence_scores ds
    where ds.excluded = false
    order by ds.diligence_score desc, ds.user_id
    limit 10
  )
);

-- Public writing-bank content remains public. Teacher ALL rules are replaced by DML-only rules.
drop policy if exists "writing_lv1_items_write_teacher" on public.writing_lv1_items;
create policy "writing_lv1_items_teacher_insert"
on public.writing_lv1_items for insert to authenticated
with check (public.is_writing_teacher());
create policy "writing_lv1_items_teacher_update"
on public.writing_lv1_items for update to authenticated
using (public.is_writing_teacher())
with check (public.is_writing_teacher());
create policy "writing_lv1_items_teacher_delete"
on public.writing_lv1_items for delete to authenticated
using (public.is_writing_teacher());

drop policy if exists "writing_lv2_email_items_write_teacher" on public.writing_lv2_email_items;
create policy "writing_lv2_email_items_teacher_insert"
on public.writing_lv2_email_items for insert to authenticated
with check (public.is_writing_teacher());
create policy "writing_lv2_email_items_teacher_update"
on public.writing_lv2_email_items for update to authenticated
using (public.is_writing_teacher())
with check (public.is_writing_teacher());
create policy "writing_lv2_email_items_teacher_delete"
on public.writing_lv2_email_items for delete to authenticated
using (public.is_writing_teacher());

drop policy if exists "writing_lv3_task1_items_write_teacher" on public.writing_lv3_task1_items;
create policy "writing_lv3_task1_items_teacher_insert"
on public.writing_lv3_task1_items for insert to authenticated
with check (public.is_writing_teacher());
create policy "writing_lv3_task1_items_teacher_update"
on public.writing_lv3_task1_items for update to authenticated
using (public.is_writing_teacher())
with check (public.is_writing_teacher());
create policy "writing_lv3_task1_items_teacher_delete"
on public.writing_lv3_task1_items for delete to authenticated
using (public.is_writing_teacher());

drop policy if exists "writing_lv3_task2_items_write_teacher" on public.writing_lv3_task2_items;
create policy "writing_lv3_task2_items_teacher_insert"
on public.writing_lv3_task2_items for insert to authenticated
with check (public.is_writing_teacher());
create policy "writing_lv3_task2_items_teacher_update"
on public.writing_lv3_task2_items for update to authenticated
using (public.is_writing_teacher())
with check (public.is_writing_teacher());
create policy "writing_lv3_task2_items_teacher_delete"
on public.writing_lv3_task2_items for delete to authenticated
using (public.is_writing_teacher());

commit;
notify pgrst, 'reload schema';
