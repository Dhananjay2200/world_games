# World Games (`worldgame.in`) — Spatial UI Sport & Game Design Plan

## 1. Concept: Arena Depth HUD
A night-stadium spatial interface where content layers float in distinct Z-planes above a subtle floodlit court/pitch grid:
- **Layer 0 (Arena Field)**: Deep obsidian-indigo canvas (`#090D1F`) with twin stadium floodlight radial glows and subtle perspective chalk-line SVG geometry.
- **Layer 1 (HUD Navigation & Category Dock)**: Sticky obsidian-glass top bar (`backdrop-filter: blur(20px)`) with sliding pill type switcher (`All Games`, `Playbooks`, `News`) and a horizontal category/region glass dock.
- **Layer 2 (Hero Spatial Stage)**: Full-bleed latest Playbook/News backdrop with multi-stop readability scrim, large condensed athletic headline, and an interactive 3D-tilting frosted-glass **Arena Telemetry Slab** with specular pointer sheen.
- **Layer 3 (Category-Coded Spatial Cards)**: Glassmorphic 16:9 cards tinted by each game category's unique color, featuring `Playbook`/`Breaking News` + Category tag pills, origin country, date, and inline interactive **Like** & **Share** HUD controls (zero score clutter).

## 2. Palette (Dark-Only)
- **Obsidian Arena**: `#090D1F`
- **Floodlight Slate**: `#111833`
- **Chalk White**: `#F5F7FC`
- **Turf Emerald**: `#10B981`
- **Signal Orange**: `#FF6A2B`
- **Category Accents**: Distinct high-contrast hues per sport category (`categoryColors.js`).

## 3. Typography & Motion
- **Display**: `Barlow Condensed` (700/800, tight tracking `-0.02em`)
- **Body & UI**: `Instrument Sans` (`16px` minimum, `tabular-nums` for counters)
- **Motion (Emil Kowalski rules)**: `cubic-bezier(0.22, 1, 0.36, 1)` entrances, `150ms` press feedback (`scale(0.97)`), hover effects gated behind `@media (hover: hover)`, full `prefers-reduced-motion` disablement, and `>= 44px` touch targets.
