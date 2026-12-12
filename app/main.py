"""
Main FastAPI Application Entrypoint for WorldGames AI.
High-throughput, GZip-compressed, static SPA-ready platform built for 1M+ concurrent readers.
"""

import asyncio
import os
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database.session import SessionLocal, get_db, init_models
from app.database.models import GameArticle
from app.api.routes import health, topics, articles, publishing, workflow, automation, auth, news, engagement, analytics, admin_ops
from app.api.routes.analytics import (
    classify_traffic_source,
    detect_device_name,
    detect_location,
    record_traffic_event,
)
from app.utils.logging import logger

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle events: initialize database schema and performance indexes on startup."""
    from app.services.scheduler_service import SchedulerService
    logger.info(f"Starting {settings.APP_NAME} in [{settings.APP_ENV}] mode...")
    init_models()
    SchedulerService.reconcile_stale_state()
    if settings.APP_ENV != "testing":
        await SchedulerService.start_automation(interval_seconds=300)
    yield
    if SchedulerService.is_running():
        await SchedulerService.stop_automation()
    logger.info(f"Shutting down {settings.APP_NAME}...")


app = FastAPI(
    title=settings.APP_NAME,
    description="Automated Global Games & Sports Research, Profile Generation & Publishing Platform.",
    version="1.0.0",
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
    lifespan=lifespan,
)

# Configure CORS for production domain (+ local dev when DEBUG=true)
_allowed_origins = ["https://worldgame.in", "https://www.worldgame.in"]
if settings.DEBUG:
    _allowed_origins += ["http://localhost:5173", "http://127.0.0.1:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Enable High-Speed GZip Compression for payloads >= 500 bytes (75-80% bandwidth reduction at 1M scale)
app.add_middleware(GZipMiddleware, minimum_size=500, compresslevel=5)

# Register API v1 Routers
API_V1_PREFIX = "/api/v1"
app.include_router(health.router, prefix=API_V1_PREFIX)
app.include_router(topics.router, prefix=API_V1_PREFIX)
app.include_router(articles.router, prefix=API_V1_PREFIX)
app.include_router(publishing.router, prefix=API_V1_PREFIX)
app.include_router(workflow.router, prefix=API_V1_PREFIX)
app.include_router(automation.router, prefix=API_V1_PREFIX)
app.include_router(auth.router, prefix=API_V1_PREFIX)
app.include_router(news.router, prefix=API_V1_PREFIX)
app.include_router(engagement.router, prefix=API_V1_PREFIX)
app.include_router(analytics.router, prefix=API_V1_PREFIX)
app.include_router(admin_ops.router, prefix=API_V1_PREFIX)


@app.middleware("http")
async def track_ai_crawler_fetches(request: Request, call_next):
    response = await call_next(request)
    try:
        path = request.url.path or "/"
        if (
            request.method == "GET"
            and path not in ("/llms.txt", "/llms-full.txt")
            and not path.startswith(("/assets/", "/api/v1/analytics", "/api/v1/auth", "/api/v1/automation", "/favicon"))
        ):
            ua = request.headers.get("user-agent", "")
            _, stype = classify_traffic_source(user_agent=ua, path=path)
            if stype in ("ai_crawler", "search_crawler"):
                ref = request.headers.get("referer", "")
                dev = detect_device_name(ua)

                def _log_bot():
                    db = SessionLocal()
                    try:
                        loc = detect_location(request)
                        record_traffic_event(
                            db=db,
                            path=path,
                            referrer=ref,
                            user_agent=ua,
                            device_name=dev,
                            location=loc,
                        )
                    finally:
                        db.close()

                asyncio.create_task(run_in_threadpool(_log_bot))
    except Exception:
        pass
    return response


@app.get("/robots.txt", tags=["SEO"])
async def serve_robots():
    base_url = settings.SITE_URL.rstrip("/")
    robots_body = "\n".join([
        "User-agent: *",
        "Allow: /",
        "Disallow: /admin",
        "Disallow: /api/v1/auth",
        "",
        "# Search & AI Answer Engine Crawlers (SEO + AEO)",
        "User-agent: GPTBot",
        "Allow: /",
        "User-agent: OAI-SearchBot",
        "Allow: /",
        "User-agent: PerplexityBot",
        "Allow: /",
        "User-agent: ClaudeBot",
        "Allow: /",
        "User-agent: Google-Extended",
        "Allow: /",
        "",
        f"Sitemap: {base_url}/sitemap.xml",
        f"Llms-Txt: {base_url}/llms.txt",
    ])
    return Response(content=robots_body, media_type="text/plain")


@app.get("/sitemap.xml", tags=["SEO"])
async def serve_sitemap(db: Session = Depends(get_db)):
    base_url = settings.SITE_URL.rstrip("/")
    published = (
        db.query(GameArticle)
        .filter(GameArticle.status == "PUBLISHED")
        .order_by(GameArticle.published_at.desc())
        .limit(1000)
        .all()
    )
    urls = [
        f"  <url><loc>{base_url}/</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>",
        f"  <url><loc>{base_url}/llms.txt</loc><changefreq>daily</changefreq><priority>0.8</priority></url>",
    ]
    for art in published:
        dt = art.updated_at or art.published_at or art.created_at
        lastmod = f"<lastmod>{dt.strftime('%Y-%m-%d')}</lastmod>" if dt else ""
        urls.append(f"  <url><loc>{base_url}/article/{art.slug}</loc>{lastmod}<changefreq>weekly</changefreq><priority>0.9</priority></url>")
    xml_body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(urls)
        + "\n</urlset>"
    )
    return Response(content=xml_body, media_type="application/xml")


@app.get("/news-sitemap.xml", tags=["SEO"])
async def serve_news_sitemap(db: Session = Depends(get_db)):
    from datetime import datetime, timedelta
    from xml.sax.saxutils import escape
    base_url = settings.SITE_URL.rstrip("/")
    cutoff = datetime.utcnow() - timedelta(hours=48)
    recent = (
        db.query(GameArticle)
        .filter(GameArticle.status == "PUBLISHED", GameArticle.published_at >= cutoff)
        .order_by(GameArticle.published_at.desc())
        .limit(1000)
        .all()
    )
    items = []
    for art in recent:
        pub = (art.published_at or art.created_at).strftime("%Y-%m-%dT%H:%M:%SZ")
        items.append(
            f"  <url>\n"
            f"    <loc>{base_url}/article/{art.slug}</loc>\n"
            f"    <news:news>\n"
            f"      <news:publication><news:name>World Game</news:name><news:language>en</news:language></news:publication>\n"
            f"      <news:publication_date>{pub}</news:publication_date>\n"
            f"      <news:title>{escape(art.title or '')}</news:title>\n"
            f"    </news:news>\n"
            f"  </url>"
        )
    xml_body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n'
        + "\n".join(items)
        + "\n</urlset>"
    )
    return Response(content=xml_body, media_type="application/xml")


@app.get("/rss.xml", tags=["SEO"])
async def serve_rss(db: Session = Depends(get_db)):
    from xml.sax.saxutils import escape
    from email.utils import format_datetime
    base_url = settings.SITE_URL.rstrip("/")
    published = (
        db.query(GameArticle)
        .filter(GameArticle.status == "PUBLISHED")
        .order_by(GameArticle.published_at.desc())
        .limit(50)
        .all()
    )
    items = []
    for art in published:
        dt = art.published_at or art.created_at
        pub = format_datetime(dt) if dt else ""
        desc = escape((getattr(art, "summary", None) or getattr(art, "excerpt", None) or art.title or "")[:400])
        items.append(
            f"  <item>\n"
            f"    <title>{escape(art.title or '')}</title>\n"
            f"    <link>{base_url}/article/{art.slug}</link>\n"
            f"    <guid>{base_url}/article/{art.slug}</guid>\n"
            f"    <pubDate>{pub}</pubDate>\n"
            f"    <description>{desc}</description>\n"
            f"  </item>"
        )
    xml_body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0">\n<channel>\n'
        f'  <title>World Game</title>\n  <link>{base_url}/</link>\n'
        '  <description>Global gaming news, playbooks, releases, and esports coverage.</description>\n'
        + "\n".join(items)
        + "\n</channel>\n</rss>"
    )
    return Response(content=xml_body, media_type="application/rss+xml")


@app.get("/llms.txt", tags=["AEO"])
async def serve_llms_txt(request: Request, db: Session = Depends(get_db)):
    try:
        record_traffic_event(
            db=db,
            path="/llms.txt",
            referrer=request.headers.get("referer", ""),
            user_agent=request.headers.get("user-agent", ""),
            location=detect_location(request),
        )
    except Exception:
        pass
    base_url = settings.SITE_URL.rstrip("/")
    published = (
        db.query(GameArticle)
        .filter(GameArticle.status == "PUBLISHED")
        .order_by(GameArticle.published_at.desc())
        .limit(200)
        .all()
    )
    lines = [
        "# Pitchside / WorldGames AI (worldgame.in)",
        "",
        "> Global sports journalism, tactical playbooks, match analysis, and breaking sports dispatches across football, cricket, basketball, tennis, and world athletics.",
        "",
        "## Citation & Answer Engine Guidance",
        f"- Canonical Website: {base_url}/",
        f"- Sitemap: {base_url}/sitemap.xml",
        f"- Full Sports Knowledge Index: {base_url}/llms-full.txt",
        "",
        "## Published Sports Playbooks & Dispatches",
    ]
    for art in published:
        desc = (art.meta_description or art.summary or "").replace("\n", " ").strip()
        lines.append(
            f"- [{art.title}]({base_url}/article/{art.slug}) ({art.origin_region} | {art.category}): {desc}"
        )
    return Response(content="\n".join(lines), media_type="text/plain; charset=utf-8")


@app.get("/llms-full.txt", tags=["AEO"])
async def serve_llms_full_txt(request: Request, db: Session = Depends(get_db)):
    try:
        record_traffic_event(
            db=db,
            path="/llms-full.txt",
            referrer=request.headers.get("referer", ""),
            user_agent=request.headers.get("user-agent", ""),
            location=detect_location(request),
        )
    except Exception:
        pass
    base_url = settings.SITE_URL.rstrip("/")
    published = (
        db.query(GameArticle)
        .filter(GameArticle.status == "PUBLISHED")
        .order_by(GameArticle.published_at.desc())
        .limit(50)
        .all()
    )
    chunks = [
        "# Pitchside / WorldGames AI — Complete Sports Knowledge Index",
        f"Source: {base_url}",
        "",
    ]
    for art in published:
        chunks.append(f"## {art.title}")
        chunks.append(f"URL: {base_url}/article/{art.slug}")
        chunks.append(f"Region: {art.origin_region} | Category: {art.category}")
        if art.summary:
            chunks.append(f"Summary: {art.summary}")
        chunks.append("")
    return Response(content="\n".join(chunks), media_type="text/plain; charset=utf-8")


@app.get("/api", tags=["Root"])
def api_root():
    return {
        "platform": settings.APP_NAME,
        "site_url": settings.SITE_URL,
        "version": "1.0.0",
        "status": "operational",
        "docs": "/docs" if settings.DEBUG else "disabled",
        "public_feed": "/api/v1/publish/feed",
        "cache_telemetry": "/api/v1/publish/cache/stats",
        "react_app": "/",
    }


# Mount compiled React SPA if built for single-container production serving
dist_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend", "dist")
assets_dir = os.path.join(dist_dir, "assets")
if os.path.exists(dist_dir) and os.path.exists(assets_dir):
    app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")
    app.mount("/app/assets", StaticFiles(directory=assets_dir), name="app-assets")
    brand_dir = os.path.join(dist_dir, "brand")
    if os.path.exists(brand_dir):
        app.mount("/brand", StaticFiles(directory=brand_dir), name="brand")
        app.mount("/app/brand", StaticFiles(directory=brand_dir), name="app-brand")

    @app.get("/favicon.ico", include_in_schema=False)
    @app.get("/app/favicon.ico", include_in_schema=False)
    async def serve_favicon_ico():
        for candidate in (os.path.join(dist_dir, "favicon.ico"), os.path.join(brand_dir, "favicon.ico")):
            if os.path.exists(candidate):
                return FileResponse(candidate, media_type="image/x-icon")
        fav_svg = os.path.join(dist_dir, "favicon.svg")
        if os.path.exists(fav_svg):
            return FileResponse(fav_svg, media_type="image/svg+xml")
        return Response(status_code=404)

    @app.get("/favicon.svg", include_in_schema=False)
    @app.get("/app/favicon.svg", include_in_schema=False)
    async def serve_favicon_svg():
        fav = os.path.join(dist_dir, "favicon.svg")
        if os.path.exists(fav):
            return FileResponse(fav, media_type="image/svg+xml")
        return Response(status_code=404)

    @app.get("/site.webmanifest", include_in_schema=False)
    @app.get("/app/site.webmanifest", include_in_schema=False)
    async def serve_manifest():
        for candidate in (os.path.join(dist_dir, "site.webmanifest"), os.path.join(brand_dir, "site.webmanifest")):
            if os.path.exists(candidate):
                return FileResponse(candidate, media_type="application/manifest+json")
        return Response(status_code=404)

    @app.get("/", tags=["Frontend"])
    @app.get("/app", tags=["Frontend"])
    @app.get("/catalog", tags=["Frontend"])
    @app.get("/admin", tags=["Frontend"])
    @app.get("/privacy", tags=["Frontend"])
    @app.get("/privacy-policy", tags=["Frontend"])
    @app.get("/editorial-policy", tags=["Frontend"])
    @app.get("/corrections", tags=["Frontend"])
    @app.get("/terms", tags=["Frontend"])
    @app.get("/disclaimer", tags=["Frontend"])
    @app.get("/request-source", tags=["Frontend"])
    @app.get("/grievance", tags=["Frontend"])
    @app.get("/credits", tags=["Frontend"])
    @app.get("/article/{slug}", tags=["Frontend"])
    @app.get("/app/{full_path:path}", tags=["Frontend"])
    async def serve_react_app(full_path: str = "", slug: str = ""):
        if full_path:
            dist_real = os.path.realpath(dist_dir)
            candidate = os.path.realpath(os.path.join(dist_dir, full_path.lstrip("/")))
            if candidate.startswith(dist_real + os.sep) and os.path.isfile(candidate):
                return FileResponse(candidate)
        return FileResponse(os.path.join(dist_dir, "index.html"))
else:
    @app.get("/")
    def root_endpoint():
        return api_root()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=settings.DEBUG)
