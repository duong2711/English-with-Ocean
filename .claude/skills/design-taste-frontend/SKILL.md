---
name: design-taste-frontend
description: Use when creating, redesigning, building, or critiquing distinctive LDD English frontend pages, public landing/SEO pages, teacher/student dashboards, learning tools, or when an interface feels generic, cluttered, or visually inconsistent.
---

# Taste Skill 2.6 — LDD English

Use for frontend art direction, page composition, content hierarchy, visual identity, and perceived quality.

## Workflow
1. Inspect the current page and mobile layout. Identify audience, primary task, key action, and existing LDD visual language.
2. Read `references/ldd-design-guide.md`. For deeper source guidance consult the pinned upstream:
   - Skill: https://github.com/Leonxlnx/taste-skill/blob/bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb/skills/taste-skill/SKILL.md
   - Layout: https://github.com/Leonxlnx/taste-skill/blob/bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb/skills/taste-skill/references/layout-v4.md
   - Motion: https://github.com/Leonxlnx/taste-skill/blob/bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb/skills/taste-skill/references/motion.md
   - Performance: https://github.com/Leonxlnx/taste-skill/blob/bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb/skills/taste-skill/references/perf.md
3. Make the opening screen quickly understandable; give one idea visual priority; use plain, specific copy and genuine product capabilities.
4. Prefer deliberate page rhythm over repeated card grids, default purple/neon, gratuitous glow, decorative badges, or generic AI patterns.
5. Use original or properly licensed assets; preserve LDD identity and theme semantics.
6. Recompose for phones without hiding essential learning, navigation, account, or safety actions.
7. Check main action, keyboard path, focus/pressed/disabled/error/loading states, reduced motion, contrast, and representative viewport sizes.
8. Report checks performed and gaps.

## LDD constraints
- Light background = readable dark text; dark background = readable light text.
- Sticky/floating elements must not cover reading, video, script, or exam controls.
- Long-form learning content must retain readable line length and hierarchy.
- Functional clarity takes priority over decoration.

## Runtime boundary
This wrapper does not vendor Taste's large asset library, scripts, browser harness, component examples, or Stop hook. Do not claim `style.mjs`, `look.mjs`, or that hook has run.
