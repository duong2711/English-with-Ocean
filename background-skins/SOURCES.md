# Background Skin — photo sources and licences

The eight Background Skins in the LDD reward shop use the **original WebP wallpaper files** from the GitHub project [vesaaa/cleanviddatv](https://github.com/vesaaa/cleanviddatv/tree/f3e1234bf462dd59c4481950d863f6a7070d2fec/wallpapers).

Pinned upstream revision: [`f3e1234bf462dd59c4481950d863f6a7070d2fec`](https://github.com/vesaaa/cleanviddatv/commit/f3e1234bf462dd59c4481950d863f6a7070d2fec)

The upstream wallpaper collection documents that its photographs were cropped to 16:9, resized to 1920×1080 (or slightly smaller to remain below 300 KB), and darkened toward the bottom and left edges to keep text readable. LDD uses those prepared WebP files directly; we have not redrawn or further edited the photographs.

**Important:** the upstream repository's MIT license does not automatically apply to the photographs. Each image retains the separate license shown below. Credit and licence links are listed here for attribution.

| LDD item | Upstream file | Creator / credit | Licence | Original source |
|---|---|---|---|---|
| Pedra Azul Galaxy | `sky-pedra.webp` | EduardoMSNeves | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Pedra_Azul_Milky_Way.jpg) |
| Earth Lights | `earth-europe.webp` | NASA | Public domain | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:ISS-65_Europe,_city_lights_from_space.jpg) |
| Mossy Forest | `nc-mossy-forest.webp` | Trougnouf | CC BY 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Mossy_forest_in_Lierneux_(DSC01260).jpg) |
| Milky Way Lake | `sky-linnutee.webp` | Kristian Pikner | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Linnutee_-_Milky_Way_(9)_copy.jpg) |
| Autumn Reflection | `nc-loch-tummel.webp` | Eric Kilby | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Foggy_Reflections_-_Loch_Tummel.jpg) |
| Nosy Iranja Beach | `beach-nosy.webp` | Diego Delso | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Nosy_Iranja,_Madagascar,_2025-09-17,_DD_21.jpg) |
| Khao Sok Mist | `nc-khao-sok.webp` | Vyacheslav Argenberg | CC BY 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Cheow_Lan_Lake,_Rainforest,_Khao_Sok,_Thailand.jpg) |
| Kuang Si Falls | `nc-kuang-si.webp` | Basile Morin | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Kuang_Si_Falls_and_a_turquoise_water_pool_in_Luang_Prabang_province_Laos.jpg) |

## Licence references

- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [Public domain](https://creativecommons.org/publicdomain/mark/1.0/)

## Upstream records

- [Wallpaper catalogue](https://github.com/vesaaa/cleanviddatv/blob/f3e1234bf462dd59c4481950d863f6a7070d2fec/wallpapers/catalog.json)
- [Wallpaper usage and source notes](https://github.com/vesaaa/cleanviddatv/blob/f3e1234bf462dd59c4481950d863f6a7070d2fec/wallpapers/README.md)
- [Nature photo credits](https://github.com/vesaaa/cleanviddatv/blob/f3e1234bf462dd59c4481950d863f6a7070d2fec/themes/nature-calm/CREDITS.md)


## Animated Background Skin renderer

The eight equipped Background Skins now render animated Canvas components from
[Niekes/beautiful-backgrounds](https://github.com/Niekes/beautiful-backgrounds),
pinned through the npm package CDN at version **2.5.0**. The project is licensed
under the **MIT License**. The existing photo WebPs remain only as fallback
artwork if the module CDN cannot load; their individual image licences above
still apply and are separate from the MIT-licensed animation code.

The LDD item-to-effect mapping is:
- Galaxy Dream — Star Trail
- Sakura Moon — Ambient Ribbon
- Neon City — Neon Rails
- Mystic Forest — Contour Flow
- Ocean Depth — Liquid Lines
- Cozy Library — Drifting Orbs
- Sky Islands — Light Shafts
- Aurora Night — Silk Waves


## Renderer update (17 December 2026)

LDD now renders the eight Background Skins exclusively with animated Canvas
components. The older photo WebP URLs remain in historical catalogue records
for traceability, but the current shop preview and full-page renderer do not
create, request, or display those photos. The animation is the sole artwork.
