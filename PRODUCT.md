# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary readers**: General readers browsing automated, research-backed editorial dispatches in the `frontend/` web application.
- **Editorial administrators**: Site operators managing publishing queues, AI research pipelines, content moderation, and live traffic/AI crawler telemetry across the editorial platform and `console/`.

## Product Purpose

Combines automated AI-assisted research, multi-stage editorial generation, SEO/AEO publishing, and human editorial oversight with live operational telemetry across two surfaces:
- `frontend/`: The public reader-facing publication and integrated administrative portal backed by the FastAPI service (`app/`).
- `console/`: A dual-site editorial control console supporting **Verdict Desk** and **World Tourist** workflows.

## Positioning

End-to-end automated topic discovery, multi-source research, quality-gated article generation, and live AI/search crawler telemetry paired with human review controls before or after publication.

## Operating Context

- Editorial staff review generated articles, inspect quality audit scores, filter catalogs by date (IST), trigger on-demand or scheduled pipeline runs, and monitor reader engagement and AI/bot fetches.
- Public readers browse on desktop, tablet, and mobile devices, search and filter content, and engage via likes, shares, comments, and bookmarks.

## Capabilities and Constraints

- Existing React + Vite + Tailwind CSS web apps in `frontend/` and `console/`, backed by FastAPI + SQLAlchemy in `app/`.
- Operational timestamps, date filters, and access logs rely on **IST (`Asia/Kolkata`, UTC+05:30)**.
- Responsive layouts must support desktop, tablet, and mobile viewports with touch targets sized appropriately for touch interaction.
- SEO and AEO endpoints (`/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`, structured JSON-LD) must remain intact.

## Product Principles

- **Verified automation with human control**: AI pipelines accelerate research and drafting, while human operators retain clear review, publish, and override controls.
- **Clarity in telemetry**: Traffic, AI/bot fetch activity, and publishing counts must be immediately legible in IST without hidden or ambiguous metrics.
- **Responsive parity**: Core reading and administrative workflows remain usable across desktop, tablet, and mobile screens.
- **Performance and accessibility first**: Fast initial loads, clean error/empty states, and reliable contrast across themes.

## Accessibility & Inclusion

- **WCAG AA** contrast across all surfaces, controls, and overlays.
- Semantic HTML, visible keyboard focus rings, ARIA labels on interactive controls, and support for `prefers-reduced-motion`.
