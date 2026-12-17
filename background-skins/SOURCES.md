# LDD Background Skins — source and implementation

The LDD reward shop now uses all **15 animated backgrounds** documented by
[Niekes/beautiful-backgrounds](https://github.com/Niekes/beautiful-backgrounds).
The interactive [Storybook](https://bb.niekes.com/?path=/docs/beautiful-backgrounds--docs)
documents each component and its adjustable properties.

## Upstream package

- Package: `beautiful-backgrounds@2.5.0`
- CDN import: `https://esm.sh/beautiful-backgrounds@2.5.0`
- License: [MIT](https://github.com/Niekes/beautiful-backgrounds/blob/main/LICENSE)
- Source repository: [Niekes/beautiful-backgrounds](https://github.com/Niekes/beautiful-backgrounds)

## LDD effect mapping

| LDD shop item | Component |
|---|---|
| Galaxy Dream | `bb-star-trail` |
| Sakura Moon | `bb-ambient-ribbon` |
| Neon City | `bb-neon-rails` |
| Mystic Forest | `bb-contour-flow` |
| Ocean Depth | `bb-liquid-lines` |
| Cozy Library | `bb-drifting-orbs` |
| Sky Islands | `bb-light-shafts` |
| Aurora Night | `bb-silk-waves` |
| Digital Glitch | `bb-digital-glitch` |
| Digital Rain | `bb-digital-rain` |
| Fluid Morph | `bb-fluid-morph` |
| Glow Swirl | `bb-glow-swirl` |
| Gradient Slats | `bb-gradient-slats` |
| Hexagon Wave | `bb-hexagon-wave` |
| Smoke Ring | `bb-smoke-ring` |

The shop previews and the equipped site background render these components
directly. Background Skin catalogue rows no longer need a photo URL; the
legacy wallpaper URLs were cleared from the active catalogue by the
`20261217170510_expand_background_skin_catalog_to_15_effects_20261218`
migration. Existing item IDs and ownership records were preserved.

## Historical photo artwork

The first eight catalogue entries previously used photographs from
[vesaaa/cleanviddatv](https://github.com/vesaaa/cleanviddatv/tree/f3e1234bf462dd59c4481950d863f6a7070d2fec/wallpapers).
Those files are no longer requested or displayed by the current renderer.
The older migration and attribution details remain in repository history for
traceability; they are not part of the current animated Background Skin set.
