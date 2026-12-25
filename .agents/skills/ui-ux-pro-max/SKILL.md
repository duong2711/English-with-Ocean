---
name: ui-ux-pro-max
description: Use when building, reviewing, debugging, or improving any LDD English interface: responsive layout, themes, colors, typography, accessibility, interactions, navigation, forms, animation, charts, or component visual quality.
---

# UI UX Pro Max — LDD English

Use for work where something looks, feels, moves, or is interacted with differently.

## Workflow
1. Inspect the exact page/component, CSS/JS, asset load order, active theme tokens, and nearby regression tests before editing. Do not assume a framework.
2. Apply the upstream priority order: accessibility; touch/keyboard interaction; performance; style consistency; responsive layout; typography/color; animation; forms/feedback; navigation; charts.
3. Read `references/ldd-checklist.md` for the task-specific checks. Consult the upstream source for deeper category detail:
   - Skill: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/ec6f956a4c4aff66d1ff1e6eec879010ef582746/.claude/skills/ui-ux-pro-max/SKILL.md
   - Quick Reference: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/ec6f956a4c4aff66d1ff1e6eec879010ef582746/.claude/skills/ui-ux-pro-max/references/quick-reference.md
   - Pro Rules: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/ec6f956a4c4aff66d1ff1e6eec879010ef582746/.claude/skills/ui-ux-pro-max/references/pro-rules.md
4. Preserve LDD identity and existing behavior. Use semantic theme tokens. Light surfaces need readable dark text; dark surfaces need readable light text.
5. Check representative phone, tablet, and desktop widths; no horizontal overflow, clipping, sticky overlap, hidden focus, or inaccessible controls.
6. Run focused regression tests where available and report exactly which checks ran.

## LDD constraints
- Inspect cache-busting query parameters when changing CSS/JS; update the relevant version when required.
- Do not replace tested components or redesign unrelated areas.
- Avoid emoji as structural icons, gratuitous gradients/glows, nested cards, and low-contrast text.
- Never claim browser/device testing unless it actually ran.

## Runtime boundary
This project wrapper contains actionable instructions, not the upstream searchable CSV catalogs, Python CLI, test fixtures, or runtime. Do not claim to have executed upstream `search.py` or a catalog-backed design-system lookup.
