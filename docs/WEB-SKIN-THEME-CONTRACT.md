# LDD English Web Skin — Component Color Contract

This file is the implementation contract for all current and future UI modules.

## Principle

A component must describe its **role**, not choose a fixed palette. The active Web Skin supplies the actual colors for page, surface, text, border, controls, focus and feedback states. Components must not hard-code white/black backgrounds, gray text, or theme-specific hex values for ordinary UI.

The original colors of scanned PDFs, textbook pages, photos, illustrations, video thumbnails and game artwork are content, not UI surfaces; preserve them.

## Canonical tokens

| Role | Token |
|---|---|
| Page background | `--ldd-color-page` |
| Main card/panel | `--ldd-color-surface` |
| Raised card | `--ldd-color-surface-raised` |
| Subtle surface | `--ldd-color-surface-subtle` |
| Inset surface | `--ldd-color-surface-inset` |
| Primary text | `--ldd-color-text` |
| Secondary text | `--ldd-color-text-secondary` |
| Quiet metadata | `--ldd-color-text-tertiary` |
| Link | `--ldd-color-link` |
| Default/strong border | `--ldd-color-border`, `--ldd-color-border-strong` |
| Focus ring | `--ldd-color-border-focus`, `--ldd-color-focus-ring` |
| Input background/text/border | `--ldd-color-control-bg`, `--ldd-color-control-text`, `--ldd-color-control-border` |
| Primary action background/text | `--ldd-color-accent-bg`, `--ldd-color-on-accent` |
| Soft action background/text | `--ldd-color-accent-soft-bg`, `--ldd-color-accent-soft-text` |
| Status feedback | `--ldd-color-success-*`, `--ldd-color-warning-*`, `--ldd-color-danger-*` |

Legacy aliases (`--card-bg`, `--hover-bg`, `--border-color`, `--text-color`, etc.) remain bridged to these tokens so older modules do not fall back to white when a dark skin is active.

## Preferred markup

Use semantic attributes when adding a new surface, text role, control or status:

```html
<section data-ldd-surface="card">
  <h2 data-ldd-text="primary">Learning activity</h2>
  <p data-ldd-text="secondary">A short explanation</p>
  <button type="button" data-ldd-control="primary">Continue</button>
  <p data-ldd-status="success">Saved successfully</p>
</section>
```

Supported surface values: `page`, `card`, `raised`, `subtle`, `inset`, `overlay`, `hero`, `transparent`.

Supported text values: `primary`, `secondary`, `muted`, `link`, `on-accent`.

Supported control values: `primary`, `secondary`, `quiet`, `danger`.

Supported status values: `success`, `warning`, `danger`.

Border values: `default`, `strong`, `accent`.

## Preferred CSS

Use role tokens for component-specific details:

```css
.my-module {
  color: var(--ldd-color-text);
  background: var(--ldd-color-surface);
  border: 1px solid var(--ldd-color-border);
}
.my-module__meta { color: var(--ldd-color-text-secondary); }
.my-module__field {
  color: var(--ldd-color-control-text);
  background: var(--ldd-color-control-bg);
  border-color: var(--ldd-color-control-border);
}
.my-module__field:focus {
  border-color: var(--ldd-color-border-focus);
  box-shadow: 0 0 0 3px var(--ldd-color-focus-ring);
}
```

## Release checklist

1. Do not use `#fff`, `white`, `#000`, generic gray, or a theme's accent hex for ordinary UI surfaces/text.
2. Every card, panel, popup, input, dropdown, badge and feedback state must use semantic roles/tokens.
3. Text color must be chosen for its actual background. Never set pale text and then place it on a white fallback surface.
4. Focus, selected, disabled, success, warning and danger states must use the semantic tokens.
5. Check the component in all five skins: Pink Dream, Cyber Night, Sky Paradise, Nature Forest and Galaxy Explorer.
6. Check keyboard focus and narrow layouts. Keep real source documents/artwork unchanged.

The universal stylesheet is loaded last by `index.html`. A component added later still receives the global aliases and semantic attributes as long as it follows this contract. A component that hard-codes colors cannot be made reliably theme-safe by any stylesheet; it must use the tokens or semantic attributes.
