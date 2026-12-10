# World Game Brand Changelog

## Brand Rename
- Renamed visible **World Games** / **Pitchside** references to **World Game** (`worldgame.in`).
- Updated byline to **World Game Desk**.
- Single-language English scope maintained (no language switcher, i18n, or `hreflang`).

## Color & Typography Tokens (`old -> new`)

| Token / Purpose | Old Value | New Value |
|---|---|---|
| Primary Brand | `#10B981` / `#FF6A2B` | `--wg-violet: #7C3AED` |
| Accent / Live / Target | `#FF6A2B` / `#10B981` | `--wg-volt: #A3E635` |
| Page Background (Dark Default) | `#090D1F` | `--wg-void: #0B0E17` |
| Card / Surface (Dark) | `rgba(17,24,51,0.66)` | `--wg-surface: #151A28` |
| Text / Muted (Dark) | `#F5F7FC` / `rgba(245,247,252,0.62)` | `--wg-text: #E6E8F0` / `--wg-muted: #8A91A8` |
| Page / Surface (Light Toggle) | — | `--wg-void: #F5F6FA` / `--wg-surface: #FFFFFF` |
| Heading Font | `Barlow Condensed` | `Archivo Black` (uppercase, tight tracking) |
| Body Font | `Instrument Sans` | `Inter` (400, 600, 700) |
| Card Radius | `24px` (`rounded-3xl`) | `12px` (`--wg-radius: 12px`) |

## Brand Assets Added (`frontend/public/brand/`)
- `logo-dark-transparent.svg` (Dark Navbar, Dark Footer, Admin Login, Admin Dark Sidebar)
- `logo-light.svg` (Light Navbar, Light Footer, Admin Light Sidebar)
- `icon.svg` (Admin collapsed sidebar)
- `loader.svg` (64px centered loader across public & admin)
- `favicon.ico`, `site.webmanifest`, `png/icon-16/32/48/64/180/192/512/maskable-512.png`, `png/og-default-1200x630.png`

## Files Touched
- `frontend/index.html`, `frontend/package.json`, `frontend/vite.config.js`, `frontend/src/index.css`
- `frontend/src/utils/categoryColors.js` — Remapped to Violet/Volt + 5 harmonised secondary hues.
- `frontend/src/components/BrandLoader.jsx`, `frontend/src/components/pitchside/Navbar.jsx`, `frontend/src/components/pitchside/NewsletterFooter.jsx`
- `frontend/src/components/pitchside/Hero.jsx`, `frontend/src/components/pitchside/CatalogGrid.jsx`, `frontend/src/components/pitchside/GameBlocksSection.jsx`
- `frontend/src/components/ArticleDetail.jsx`, `frontend/src/App.jsx`
- `frontend/src/components/AdminPortal.jsx`, `frontend/src/admin/AdminShell.jsx`, `frontend/src/admin/api/adminMockService.js`, `frontend/src/admin/pages/*.jsx`
