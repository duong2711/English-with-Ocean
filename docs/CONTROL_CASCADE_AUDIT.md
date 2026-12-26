# 03 — CSS cascade ownership: first scoped migration

Base: main after #178 (6f3f9353b11639887090619d63bbdcb4fdc46700).
This is a source-cascade audit, not a DevTools computed-style capture. Chromium
could not launch in the local execution environment. The offline browser test
is wired into Site Health CI; the PR is deliberately a draft pending CI and
authenticated manual verification.

## Conflict ledger (source-based)

| Element / property | Existing competing rules | Winner or risk from source | Proposal |
|---|---|---|---|
| Home next-task CTA / border | ldd-learning-ui.css: Home :is(.ldd-study-next-copy button,.ldd-oci-go,.ldd-oci-next) vs ldd-skin-universal.css: semantic primary and legacy filled actions | Named layer important wins over unlayered important; transparent border instead of accent-border | Use accent-border token in existing layer; keep size, arrow, and interaction |
| Grammar field / fill and border | ldd-learning-ui.css: :is(.grammar-search-bar input,.ldd-shop-search input) vs ldd-theme-custom.css: #inside input edge and fill, ldd-skin-universal.css: semantic form baseline | Layer important uses generic surface and decorative border instead of control-bg and independently checked control edge | Scope to actual grammar ID; use control tokens, readable edge fallback, explicit border and focus state |
| Grammar field / focus and placeholder | ldd-ui-vocab-grammar.css: #grammar-search-input:focus and ::placeholder vs ldd-skin-universal.css: form focus/placeholder and ldd-theme-custom.css: focus-visible | Layer border wins normal and focus; unlayered selectors may retain legacy shadow/placeholder | Keep explicit focus and placeholder roles in same layer; theme tokens provide actual values |
| Grammar wrapper / width | ldd-ui-vocab-grammar.css: same selector first width calc(100% - 14px), margin-left 14px then later width 100%, margin 0 | Same specificity/importance; later declaration wins. On mobile layer also supplies width 100%. | Delete only the redundant earlier rule; retain 100% flex guard and 12px input inset |
| Body-level lookup dialog / field and CTA | ldd-quick-lookup.css contains fixed blue/white button colors and component input state; universal/custom rules aimed at #inside cannot reach it | Hardcoded submit colors; general form focus can suppress native outline; outside #inside | Target only quick lookup IDs and submit, use same palette and explicit keyboard focus, preserve aria-invalid feedback |
| Home daily mission card and grammar selected results | ldd-learning-ui.css, ldd-ui-today.css, ldd-skin-universal.css | Multiple overlapping rules; no verified computed winner for all states | No change to card geometry, colors or selected/done semantics in this migration |

Named layer important precedence is intentional here: removing the layer or
reordering all CSS would change unrelated layouts. The component layer owns
control geometry and maps roles to CSS variables; universal skin defines role
values; custom theme changes the values, not focus/disabled behavior. Do not
introduce a global overflow mask or bulk-remove important.

## Verification

- Source regression: three tests reproduce the old contract mismatches and
  assert the new one. Existing learning, grammar, appearance and contrast
  tests cover additional behavior. Asset stamps regenerated.
- Browser fixture (no authentication, no external requests): real CSS,
  representative existing markup for Home CTA, grammar search and body-level
  lookup; two lazy stylesheet arrival paths, 360 and 1200 px, default + five
  purchased skins, low/high dark palette; normal/focus/disabled snapshots
  compared, semantic color and border assertions and local fit.
- This is not an authenticated SPA navigation test. Before merge, verify
  actual Home → Vocabulary → Grammar vs direct Grammar, with keyboard focus,
  selected search result, disabled actions, slow resource loading, custom
  theme switch while moving tabs, reload, 320px/range of other widths, and
  teacher/student views. Capture computed rules in DevTools for task card and
  dialog under each theme before removing any other overrides.

No Supabase calls, Logs reads, API changes, database changes or production
deployment are required for the local tests.
