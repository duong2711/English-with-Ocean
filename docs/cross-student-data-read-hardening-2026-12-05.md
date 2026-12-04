# Cross-student read hardening — 2026-12-05

## Findings and changes

1. **Schedule data:** the client already uses `get_my_schedule()` for student reads; that SECURITY DEFINER function filters the stored slots against the signed-in JWT email. The separate `schedule_data_select_all` policy exposed the unfiltered JSON row to any signed-in learner. It is removed; the teacher-only ALL policy remains for editing and full viewing.

2. **Vocabulary race:** the four race tables previously allowed every authenticated user to select every room, its question JSON, participant email addresses, player state, lane claims and obstacle events. They now allow reads only when the caller is a member of that room. The existing `vocab_race_join_room` RPC continues to resolve a room code and insert the joining player before room reads begin.

3. **Diligence leaderboard:** the UI displays the top 10, while the table SELECT policy allowed every signed-in learner to fetch all rows and all score components. Students can now read their own row and rows ranked in the public top 10 (ties at the cutoff are included); the teacher retains full read access.
   The browser is also limited to the five fields used by the leaderboard (user ID, display name, avatar, total score and exclusion flag). Per-skill percentages and internal score components remain writable by the existing own-row upsert and are still recalculated/clamped by the current trigger, but are no longer readable through the learner-facing API.

## Implementation

Helper predicates are stored in the existing non-API `private` schema, use `SECURITY DEFINER` with an empty search path, and are executable only by authenticated/service roles. No application tables or student rows are updated or deleted.

## Validation boundary

Repository regression tests verify the policy definitions. After applying the migration, re-check `pg_policies`, the helper grants and RLS on all four race tables. A real two-account authenticated integration test is still needed to observe both allowed and denied REST requests end to end.
