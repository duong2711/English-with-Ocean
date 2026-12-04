-- Add targeted B-tree indexes for foreign-key columns that lack a covering index.
-- Existing composite/primary-key indexes were checked first; these definitions cover
-- only the 18 foreign keys reported by the live database advisor.
-- No data or foreign-key constraints are changed.

create index if not exists grade7_book_test_reviews_graded_by_idx
  on public.grade7_book_test_reviews (graded_by);

create index if not exists grade7_book_test_teacher_annotation_dismissals_annotation_id_idx
  on public.grade7_book_test_teacher_annotation_dismissals (annotation_id);

create index if not exists grade7_book_test_teacher_annotation_dismissals_user_id_idx
  on public.grade7_book_test_teacher_annotation_dismissals (user_id);

create index if not exists ldd_bot_test_notification_deliveries_user_id_idx
  on public.ldd_bot_test_notification_deliveries (user_id);

create index if not exists ldd_shooter_claims_room_user_idx
  on public.ldd_shooter_claims (room_id, user_id);

create index if not exists ldd_zalo_vocab_quip_sessions_question_id_idx
  on public.ldd_zalo_vocab_quip_sessions (question_id);

create index if not exists ldd_zalo_vocab_quip_sessions_reminder_attempt_id_idx
  on public.ldd_zalo_vocab_quip_sessions (reminder_attempt_id);

create index if not exists movie_cloze_progress_movie_id_idx
  on public.movie_cloze_progress (movie_id);

create index if not exists news_translation_scores_article_id_idx
  on public.news_translation_scores (article_id);

create index if not exists podcast_fill_progress_podcast_id_idx
  on public.podcast_fill_progress (podcast_id);

create index if not exists student_shop_equipped_owned_user_item_idx
  on public.student_shop_equipped (user_id, item_id);

create index if not exists student_shop_inventory_item_id_idx
  on public.student_shop_inventory (item_id);

create index if not exists student_shop_transactions_item_id_idx
  on public.student_shop_transactions (item_id);

create index if not exists whisper_word_exclusions_updated_by_idx
  on public.whisper_word_exclusions (updated_by);

create index if not exists whisper_word_reports_first_reporter_id_idx
  on public.whisper_word_reports (first_reporter_id);

create index if not exists whisper_word_reports_latest_reporter_id_idx
  on public.whisper_word_reports (latest_reporter_id);

create index if not exists whisper_word_reports_resolved_by_idx
  on public.whisper_word_reports (resolved_by);

create index if not exists wimpy_translation_answers_page_name_idx
  on public.wimpy_translation_answers (page_name);
