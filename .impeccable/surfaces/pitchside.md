# Pitchside — Surface Design Plan (Step 0)

## 1. Palette (4–6 Named Tokens)
- **Dusk Indigo (`#12183A`)**: Night-match backdrop base (deep stadium atmosphere, never near-black with acid green).
- **Floodlight White (`#F4F7FB`)**: High-contrast primary typography & chalk SVG pitch/court/track line strokes.
- **Turf Green (`#1E5B3A`)**: Secondary ground & fallback thumbnail gradient stop for pitch depth.
- **Signal Orange (`#FF6A2B`)**: Reserved exclusively for live match dots, primary CTA, and active focus/action states.
- **Ice-Blue Glass (`rgba(190, 220, 255, 0.12)`)**: Frosted spatial surface tint (`backdrop-filter: blur(24px)`, 1px top highlight, soft colored shadow).
- **Morning Sky (`#E8F0FA` → `#D5E4F5`)**: Light theme daylight stadium gradient with white glass and the same `#FF6A2B` signal orange accent.

## 2. Type Pairing
- **Display / Headlines**: `Barlow Condensed` (600, 700, 800) — tight tracking (`-0.025em`), stadium-signage scale, upright (no single italic accent words).
- **Body & UI**: `Instrument Sans` (400, 500, 600, 700) — `16px` minimum body text, `< 70ch` editorial measure.
- **Scores & Stats**: `font-variant-numeric: tabular-nums` so scoreboard digits and standings columns never jump.

## 3. Layout Concept & Spatial System
- **Night match from the stands** (`worldgame.in`): 4 distinct depth layers (stadium backdrop -> tilted chalk-line SVG plane adapting to Football / Cricket / Basketball / Tennis -> frosted glass cards -> foreground floating UI).
- **Sections (one per viewport, equal left/right edges)**:
  1. Floating shrinking glass navbar with sport switcher (sliding glass pill), search slot, theme toggle, and mobile bottom glass dock (`44px+` touch targets).
  2. Hero: 3-layer stadium scene, cursor-tilting frosted-glass live scoreboard slab with rolling tabular digits, condensed headline, and 1 primary CTA.
  3. Live scores rail: horizontal match tiles with team crests, tabular scores, match minute, and pulsing `#FF6A2B` live dot.
  4. Top stories (plus live backend playbooks/news + Like/Share/Comment engagement): 1 large 21:9 featured story beside stacked 16:9 inset cards (with navy-to-turf gradient fallback + sport icon if an image fails).
  5. Standings & fixtures over the tilted chalk-line SVG plane (sticky header, subtle glass zebra rows, stacked match cards on mobile).
  6. Player spotlight: oversized cut-out player portrait in front of its glass card with huge outlined jersey number behind it.
  7. Video & highlights row with glass play buttons that expand on `@media (hover: hover)`.
  8. Spotlighted newsletter glass slab & 1-screen footer (with expandable photography credit line).
  9. Integrated **Admin (`/admin`)** with 3-attempt/2-minute login lockout timer, date picker + IST counts, and Traffic & AI (`AI FETCH` / `BOT FETCH`) telemetry.

## 4. Plan Review Checklist
- Checked against bans: No cream-and-terracotta, no near-black + acid green, no purple-blue gradients, no identical card grids, no tracked-out all-caps eyebrows above every heading, no italic single-word headline accents.
- Motion: One orchestrated load sequence with `cubic-bezier(0.22, 1, 0.36, 1)` ease-out; 150–250ms feedback (`scale(0.97)` on press); gated `@media (hover: hover)`; zero animation on repeated table rows/tabs; `prefers-reduced-motion` disables tilt, parallax, digit roll, and load stagger.
