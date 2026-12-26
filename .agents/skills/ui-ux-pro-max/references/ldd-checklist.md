# UI UX Pro Max — LDD checklist

Use the upstream Skill's category priority, starting with critical user outcomes.

## Accessibility
- Normal text contrast target: at least 4.5:1; large text at least 3:1.
- Visible keyboard focus; logical tab order; semantic labels for icon-only controls; meaningful alt text.
- Do not use color as the only signal. Respect reduced motion and user text scaling.
- Sticky bars/overlays must not obscure focused controls.

## Touch and interaction
- Aim for at least 44×44pt (iOS) / 48×48dp (Android) touch targets and at least 8px spacing.
- Do not rely on hover for primary actions. Provide loading/disabled/error/pressed feedback.
- Avoid gesture conflicts and precision taps.

## Performance
- Optimize and lazy-load noncritical images; reserve media dimensions to prevent layout shift.
- Avoid unnecessary third-party scripts and repeated layout work.
- Debounce high-frequency input; virtualize large lists when justified.
- Keep frame work within a 16ms budget for 60fps where feasible.

## Responsive and layout
- Mobile-first; representative checks at 375px, 768px, 1024px, and desktop widths.
- No horizontal scrolling, awkward line breaks, clipped popovers, or fixed bars covering content.
- Body text should remain comfortably readable; preserve zoom.

## LDD theme and implementation
- Use existing CSS variables / semantic tokens instead of hard-coded per-theme colors.
- Light surface → dark text; dark surface → light text; check contrast in every supported theme.
- Keep the site's current navigation, account boundaries, student flows, and media behavior intact.
- Check stylesheet/script version query strings after changes.
- Structural icons should be consistent SVG/vector icons with accessible names where interactive.
- Avoid decorative effects that compete with learning content.
