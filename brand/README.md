<!-- SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us) -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

# Brand identity — O-RSS

Brand kit for **O-RSS** (version `1.0.0`): symbol, lockups, app icons, favicon and banners.

## Concept

The symbol is a **complete, geometric "O"** — the coral ring — containing the RSS signal: a dot and two short concentric arcs opening toward the top right. It reads two ways: as the initial of **O-RSS** and as a feed broadcast. Flat, minimalist style with short but meaningful strokes; no gradients on the symbol.

Master geometry (`viewBox="0 0 512 512"`):

- Ring: center `(256, 256)`, radius `186`, stroke `76`.
- RSS dot: `(192, 320)`, radius `34`.
- Arcs: center `(192, 320)`, radii `86` and `146`, stroke `36`, rounded ends.
- Optical variant for small sizes (16–32 px): ring `82`, arcs `42`, radii `84`/`148`, dot `37` and scale `0.88` inside the app icon. Used in `favicon/` and in the 16, 24 and 32 px PNGs.

## Colors

| Use                                    | Color     |
| -------------------------------------- | --------- |
| Dark background / app icon             | `#0f0f1a` |
| Accent on dark backgrounds             | `#e94560` |
| Accent on light backgrounds            | `#c81e46` |
| Primary text on dark backgrounds       | `#eceef5` |
| Primary text on light backgrounds      | `#1a1c28` |
| Secondary text (tagline in banners)    | `#c7ccdc` |
| Light reference background             | `#f1f3f8` |

The app icon uses a night-blue background with a very subtle gradient (`#17172b → #10101e → #0b0b15`) and a minimal coral glow; the symbol is always solid coral (`#e94560` in the dark version).

## Typography

- **Wordmark:** Inter ExtraBold, tracking `-25/1000 em`. "O-" in the text color and "RSS" in coral.
- **Tagline:** Inter Medium. Official text: "Fast, private desktop RSS reader."
- In the UI, the sidebar header uses Inter Bold with "O-" in the text color and "RSS" in the theme accent.

The included SVGs have text converted to outlines so they do not depend on installed fonts.

## Kit contents

| Path                              | Contents                                                                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------- |
| `svg/o-rss-symbol.svg`            | Main transparent symbol (coral `#e94560`, for dark backgrounds).                            |
| `svg/o-rss-symbol-small.svg`      | Optically adjusted symbol for small sizes (favicon base).                                   |
| `svg/o-rss-symbol-on-light.svg`   | Symbol for light backgrounds (coral `#c81e46`).                                             |
| `svg/o-rss-app-icon.svg`          | App icon: rounded container + symbol.                                                       |
| `svg/o-rss-app-icon-small.svg`    | App icon with optical adjustment for 16–32 px.                                              |
| `svg/o-rss-lockup-dark.svg`       | Horizontal lockup for dark backgrounds (symbol + "O-RSS").                                  |
| `svg/o-rss-lockup-light.svg`      | Horizontal lockup for light backgrounds.                                                    |
| `svg/o-rss-banner-social.svg`     | 1280×640 social banner (GitHub social preview and sharing).                                 |
| `svg/o-rss-banner-readme.svg`     | 1600×400 README header.                                                                     |
| `png/app-icon/`                   | App icon PNGs: 16, 24, 32, 48, 64, 128, 256, 512 and 1024 px.                               |
| `png/symbol/`                     | Transparent symbol PNGs at 256, 512 and 1024 px (dark and `on-light` versions).             |
| `png/lockup/`                     | Horizontal lockup PNGs (1600 px wide, transparent background, dark and light versions).     |
| `windows/icon.ico`                | Multi-resolution Windows icon: 16, 24, 32, 48, 64, 128 and 256 px.                          |
| `macos/icon.icns`                 | Multi-resolution macOS icon: 16–1024 px (including `@2x` variants).                         |
| `favicon/favicon.svg`             | Vector favicon (transparent symbol with optical adjustment).                                |
| `favicon/favicon.ico`             | Multi-resolution ICO favicon: 16, 32 and 48 px.                                             |
| `favicon/favicon-{16,32,48}.png`  | Transparent favicon PNGs.                                                                   |
| `banners/`                        | `o-rss-banner-social-1280x640.png` and `o-rss-banner-readme-1600x400.png`.                  |
| `buttons/o-rss-download-windows.svg` | README download button for the Windows x64 installer, in the O-RSS palette.              |

The app icons used by the project are in `resources/icon.png`, `resources/icon.ico` and `resources/icon.icns`; the favicon served by the app is in `src/renderer/public/favicon.svg` and `favicon.ico`.

## Usage guidelines

- **Background:** use the dark lockup on dark backgrounds (night blue) and the light lockup on light backgrounds. For arbitrary backgrounds, use the symbol in whichever accent guarantees contrast (`#e94560` on dark, `#c81e46` on light).
- **Clear space:** leave at least the diameter of the RSS dot free around the symbol (`≈ 1/6` of the ring's outer diameter).
- **Minimum size:** 16 px for the app icon and favicon; 24 px for the standalone symbol.
- **Don't:** deform, rotate, skew, change the arc proportions, recolor outside the palette, add shadows/outlines to the symbol, or place the dark lockup on light backgrounds (or vice versa).
- **Banners:** `banners/o-rss-banner-readme-1600x400.png` is already embedded at the top of `README.md`. The `1280×640` banner can be uploaded as the **Social preview** in *Settings → General → Social preview* on GitHub and used on the releases page.
- **Download button:** `buttons/o-rss-download-windows.svg` is embedded as a clickable button at the top of `README.md` and links directly to the latest Windows installer asset.

## License and attribution

The whole brand kit, like the rest of O-RSS, is licensed under **GPL-3.0-or-later**. See [`../LICENSE`](../LICENSE) and [`../NOTICE`](../NOTICE).

Forks and redistributed versions may rename the app and replace the logo, provided they keep the copyright and attribution notices, display the credit "Based on O-RSS by Eugenio Moreta Villar (Yin1us)" visibly in their README and About/legal notices, and do not suggest that they are official or endorsed by the original author. The O-RSS name and logo identify the original project.

## Product usage

- App/installer/executable icon (Windows `.ico`, macOS `.icns`) configured in `package.json`.
- Window icon (`resources/icon.png`), sidebar mark (React component) and favicon (`src/renderer/public/`).
- README banner, download button and brand guide in `brand/`.
