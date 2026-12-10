# Missing Admin Backend Endpoints (`ADMIN_API_TODO.md`)

All existing routes (`/api/v1/articles`, `/api/v1/publish/*`, `/api/v1/automation/*`, `/api/v1/auth/*`, `/api/v1/engagement/*`, `/api/v1/analytics/*`) remain wired as before. Implement the following Guide Section 17 endpoints in FastAPI to replace `frontend/src/admin/api/adminMockService.js`:

- `GET /api/v1/admin/dashboard/metrics` — 24h hourly publish counts, pass/fail breakdown, API key pool health, server CPU/RAM/disk, and alerts.
- `POST /api/v1/articles/{id}/pin`, `POST /api/v1/articles/{id}/regenerate`, `POST /api/v1/articles/{id}/image`, `POST /api/v1/articles/bulk`, `POST /api/v1/articles/{id}/reject`.
- `POST /api/v1/workflow/bulk` — Enqueue up to 50 one-line briefs.
- `GET/POST/PATCH/DELETE /api/v1/admin/categories` — Reorder, default, SEO intro, daily share %, merge.
- `GET/PATCH /api/v1/admin/media` — Licence filter (`Pixabay`, `Pexels`, `AI`, `Own`), alt edit, replace.
- `GET/POST /api/v1/admin/pipeline/*` — Live attempts, runs log, sources test/toggle, topic matrix, de-dup report.
- `GET/POST /api/v1/admin/source-requests/*` — Reader source request inbox, email reply, reject with reason.
- `GET/PATCH /api/v1/admin/settings` & `GET/POST/PATCH /api/v1/admin/users` — Site settings, TOTP, and RBAC.
