# Supabase SECURITY DEFINER RPC hardening — 2026-12-05

## Scope

A catalog audit of the live `public` schema found 82 SECURITY DEFINER functions. 55 are executable by authenticated users; 0 are executable by `anon`. Most authenticated-callable functions already bind work to `auth.uid()` or `auth.jwt()`.

Four functions did not show a server-side caller identity binding:

- `has_submitted_translation(integer, uuid)`
- `ldd_shooter_finish(uuid)`
- `vocab_race_resolve_obstacle(uuid, integer, integer)`
- `vocab_race_resolve_timeout(uuid)`

Inspection showed that `ldd_shooter_finish` already delegates authorization to `ldd_shooter_is_member`, which checks `auth.uid()`. The remaining three are hardened by `security_bind_definer_rpcs_to_session_20261205.sql` while preserving their public function signatures and existing gameplay timing/scoring behaviour.

## Changes

- Submission-existence checks now require the supplied user ID to equal `auth.uid()`, preventing a learner from probing another learner's submission state.
- Race obstacle and timeout resolvers now reject anonymous callers and authenticated users who are not members of the specified room.
- Existing authenticated/service-role grants are preserved; public and anonymous execution remain revoked.
- The timeout and obstacle timing rules, scoring, deduplication and 1.2-second intermission are unchanged.

## Validation boundary

The source migration and regression tests are included in the repository. The migration is to be applied only after CI succeeds. A signed-in multi-account integration test is still required to exercise both allowed and denied database calls with real user JWTs; repository tests alone cannot establish that runtime result.

## Additional table privilege and study-time hardening

- The live catalog also showed anonymous/authenticated table-level `TRUNCATE`, `REFERENCES`, and `TRIGGER` privileges across many public tables. RLS does not protect `TRUNCATE`; the migration revokes those privileges across current public tables and from future tables created by the `postgres` owner.
- `study_time_log` remains readable by the signed-in learner for the achievements display, but direct INSERT/UPDATE/DELETE is removed. The heartbeat now caps client input at 60 seconds and awards at most the server-measured elapsed interval after a 55-second minimum, preventing RPC spam and multi-tab overcount.
- Shop inventory, equipped-item and transaction tables are read-only from the browser; the existing purchase/equip RPCs continue to perform writes after checking `auth.uid()` and item ownership.
- Direct anonymous access to learner score/translation/race-points tables is revoked. The teacher's own leaderboard record is marked `excluded` instead of using a DELETE request blocked by the table's RLS policy.

## Diligence reward input integrity

The score trigger now recomputes reward components from persisted activity rows rather than trusting the values sent in the achievements upsert:

- `redo_bonus_points`: saved completion counters for `kid_topic_progress` and `thcs_unit_progress`, at +5 for each completion after the first.
- `vocab_pct` (legacy column name; stores points): +2 per mastered word, +1 per correct weekly-test answer, -0.5 per incorrect vocabulary review, plus each saved first-pronunciation bonus.
- `podcast_points`: +1 per stage-1 blank and +2 per stage-2 blank in `podcast_fill_progress`.
- Legacy `ipa_bonus_points`: client-supplied value ignored on insert and existing value preserved on update.

The existing total-score formula and reward weights remain unchanged.

**Remaining boundary:** the percentage components (IPA/news/topic/THCS/grammar/test/time) are still supplied by the achievements client and clamped to 0–100 by the existing trigger. The progress tables also retain their existing own-row RLS policies. A full event-sourced redesign of those components requires verifying each completion writer and preserving current progress semantics; it is not part of this trigger migration.
