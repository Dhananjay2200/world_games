# Design & Implementation Decisions (`DECISIONS.md`)

1. **Single-Language Scope**: Kept English-only UI with no language switcher, i18n library, or `hreflang` tags.
2. **Dark-First + Light Toggle**: Public site and `/admin` default to Dark (`#0B0E17` Void, `#151A28` Surface, `#7C3AED` Violet, `#A3E635` Volt) with a Light mode toggle (`#F5F6FA` bg, `#FFFFFF` surface, `#0B0E17` text) where Volt is never used as text on white.
3. **Comments Moderation Placement**: Kept existing comments moderation inside `Articles -> Comments` tab rather than adding a duplicate top-level sidebar item.
4. **Platform & Discovery Blocks**: Built `GameBlocksSection.jsx` (PC, PlayStation, Xbox, Nintendo, Mobile tabs; New releases & updates; Guides & tips; Popular in India; Games around the world country chips) from live feed data without altering backend routes.
5. **Missing Admin Endpoints**: Backed Guide Sec. 17 views lacking FastAPI endpoints with `frontend/src/admin/api/adminMockService.js` and documented them in `ADMIN_API_TODO.md`.
