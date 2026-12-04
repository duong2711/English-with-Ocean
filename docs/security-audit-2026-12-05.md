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
