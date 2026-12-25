# Taste Skill — practical LDD design guide

## Art direction and content
- Start from the brief, learner context, language, product identity, stack, accessibility, and existing behavior.
- State the offer and next step clearly. Use plain language; keep one dominant visual/typographic idea.
- Study relevant peers when browsing is available, then make a distinct design rather than copying a competitor.
- Use real content and actual product features. Do not invent claims, numbers, UI actions, or success.

## Composition
- Build a clear hierarchy and intentional rhythm; avoid repeated identical card grids.
- Use negative space purposefully. Vary scale and structure when the page is long.
- Keep controls near the content/results they affect. Collapse secondary material on mobile without hiding critical tasks.

## Type, color, and imagery
- Preserve established LDD typography and theme tokens unless the task requests a deliberate change.
- Keep text readable in all themes; verify actual foreground/background combinations.
- Use original or licensed assets. Match image lighting and crop to context. Avoid decorative effects that impair legibility.

## Interaction and motion
- Start with a working example/action. Make state changes visible, predictable, and reversible.
- Preserve keyboard and touch paths; test focus return and reduced-motion behavior.
- Animate the affected object rather than unrelated decoration. Use motion only when it clarifies continuity or state.

## Finish
- Check wording, spacing, crop, and text hierarchy at small and full viewport scales.
- Test the main action and keyboard return.
- Record which viewport/browser checks ran; distinguish manual source review from real browser testing.

## Source provenance
Based on Taste Skill 2.6 at https://github.com/Leonxlnx/taste-skill (MIT), pinned commit bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb. This guide is an LDD-specific summary; consult the upstream guides for deeper details.
