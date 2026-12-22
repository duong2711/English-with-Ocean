# LDD English — Tabler icon subset

This directory contains a locally hosted subset of **Tabler Icons Outline** used by LDD English.

- Upstream project: https://github.com/tabler/tabler-icons
- Source revision: https://github.com/tabler/tabler-icons/tree/8274fc637765c4219ff3c33bbba3a316d6fd7a3c/icons/outline
- License: MIT. The full license text is in [TABLER-LICENSE.txt](./TABLER-LICENSE.txt).
- Format: SVG symbols on a 24 × 24 viewBox with a 2px outline stroke.
- Rendering: same-origin SVG sprite; no icon CDN request is made at runtime.

## Usage

Use the shared renderer instead of hand-written SVG markup:

```js
const markup = window.LDDIcons.svg('headphones');
window.LDDIcons.render(iconContainer, 'clipboard-check');
window.LDDIcons.prepend(actionButton, 'search');
```

The shared CSS uses `currentColor`; icons inherit the active component and LDD theme colors. Do not add fixed icon colors or a second theme palette.

## Scope

Use Tabler for functional navigation, action, status, and learning-category icons. Keep mascots, character artwork, avatars, avatar decorations, nameplates, illustrations, and emojis that are part of lesson/game content unchanged.
