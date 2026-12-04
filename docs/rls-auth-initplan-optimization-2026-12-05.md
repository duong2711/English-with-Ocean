# RLS auth init-plan optimization — 2026-12-05

The live Supabase advisor flagged 38 RLS-policy predicates for per-row auth-context evaluation. A catalog scan separated already optimized scalar SELECT wrappers from 22 raw `auth.uid()`/`auth.jwt()` calls.

This migration wraps only those raw calls in scalar SELECT subqueries. It does not change policy roles, row identity checks, teacher email checks, table grants, USING/WITH CHECK semantics or public content access. It is intended as a semantics-preserving query-plan optimization.

Validation:
- Static regression test checks all 22 policy rewrites.
- Re-run Supabase performance advisors after deployment to confirm the affected count falls.
- Application-level user flows remain covered by the existing project CI and need no data migration.
