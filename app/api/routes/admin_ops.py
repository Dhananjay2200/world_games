"""
Admin Operations API Routes (World Game):
  - Source Requests Inbox (inspect article + stored sources, send sources by email, reject with reason)
  - Platform Settings (General, Publishing, Hero, Languages, Integrations + SMTP test, Notifications, Ads)
  - Editorial Users & Access Control (Invite, Roles, TOTP 2FA setup/verify, Login history)
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import ssl
from urllib.parse import unquote, urlsplit
import secrets
import smtplib
import struct
import time
import uuid
from email.message import EmailMessage
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Query, Response
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlalchemy import text

from app.api.routes.auth import require_admin
from app.config import get_settings
from app.database.models import ArticleResearch, AutomationState, GameArticle
from app.database.session import SessionLocal, engine

router = APIRouter(prefix="/admin-ops", tags=["Admin Operations"])

_TABLES_READY = False


def _ensure_tables() -> None:
    global _TABLES_READY
    if _TABLES_READY:
        return
    with engine.begin() as conn:
        identity = "INTEGER" if conn.dialect.name == "sqlite" else "SERIAL"
        conn.execute(text(f"""
            CREATE TABLE IF NOT EXISTS admin_source_requests (
                id {identity} PRIMARY KEY,
                requester_name VARCHAR(160) DEFAULT '',
                requester_email VARCHAR(255) DEFAULT '',
                article_id INTEGER NULL,
                article_title VARCHAR(500) DEFAULT '',
                url VARCHAR(1000) DEFAULT '',
                jurisdiction_or_region VARCHAR(200) DEFAULT '',
                notes TEXT DEFAULT '',
                status VARCHAR(32) DEFAULT 'pending',
                rejection_reason TEXT DEFAULT '',
                sent_email_body TEXT DEFAULT '',
                handled_by VARCHAR(160) DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS admin_platform_settings (
                id INTEGER PRIMARY KEY,
                settings_json TEXT NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """))
        conn.execute(text(f"""
            CREATE TABLE IF NOT EXISTS admin_team_users (
                id {identity} PRIMARY KEY,
                name VARCHAR(160) NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                role VARCHAR(32) NOT NULL DEFAULT 'Editor',
                totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
                totp_required BOOLEAN NOT NULL DEFAULT TRUE,
                totp_secret VARCHAR(128) DEFAULT '',
                status VARCHAR(32) NOT NULL DEFAULT 'active',
                last_active_at TIMESTAMP NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS admin_team_logins (
                user_id INTEGER PRIMARY KEY REFERENCES admin_team_users(id) ON DELETE CASCADE,
                username VARCHAR(64) NOT NULL UNIQUE,
                revision VARCHAR(32) NOT NULL
            )
        """))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS admin_used_totp (
                identity_key VARCHAR(64) PRIMARY KEY,
                last_step BIGINT NOT NULL
            )
        """))
        conn.execute(text(f"""
            CREATE TABLE IF NOT EXISTS admin_login_history (
                id {identity} PRIMARY KEY,
                user_email VARCHAR(255) NOT NULL,
                role VARCHAR(32) DEFAULT 'Owner',
                ip_address VARCHAR(128) DEFAULT '',
                user_agent VARCHAR(500) DEFAULT '',
                method VARCHAR(64) DEFAULT 'password',
                success BOOLEAN DEFAULT TRUE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """))
    _TABLES_READY = True


def _mask_secret(val: Optional[str]) -> str:
    s = (val or "").strip()
    if not s:
        return ""
    if len(s) <= 8:
        return "*" * len(s)
    return f"{s[:4]}{'*' * min(12, len(s) - 8)}{s[-4:]}"


def _default_settings() -> Dict[str, Any]:
    s = get_settings()
    return {
        "general": {
            "siteName": "World Game",
            "domain": "worldgame.in",
            "logoLightUrl": "/brand/logo-light.svg",
            "logoDarkUrl": "/brand/logo-dark-transparent.svg",
            "socialYoutube": "https://youtube.com",
            "socialInstagram": "https://instagram.com",
            "socialFacebook": "https://facebook.com",
            "socialX": "https://x.com",
            "shareWhatsapp": "https://wa.me/?text={text}",
            "shareX": "https://twitter.com/intent/tweet?text={title}&url={url}",
            "shareFacebook": "https://www.facebook.com/sharer/sharer.php?u={url}",
            "shareInstagram": "https://www.instagram.com/",
            "grievanceOfficerName": "Editorial Grievance Desk",
            "grievanceOfficerEmail": "grievance@worldgame.in",
            "disclaimer": "Independent gaming, esports, and sports editorial coverage.",
        },
        "publishing": {
            "dailyTarget": max(200, int(getattr(s, "DAILY_ARTICLE_LIMIT", 200) or 200)),
            "cadenceMinutes": 5,
            "cadenceMode": "interval",
            "categoryMix": "50% Playbooks / 50% Live News",
            "autoHoldSensitive": False,
        },
        "hero": {
            "halfLifeHours": 12,
            "maxHeroHours": 48,
            "layoutMode": "Hero Split + Spotlight Rail",
            "showLiveStrip": True,
        },
        "languages": {
            "enabledLanguages": ["en"],
            "limitMenu": False,
            "indexingEnabled": True,
        },
        "integrations": {
            "ga4Id": s.GA4_MEASUREMENT_ID,
            "allowSearchBots": False,
            "clarityId": "",
        },
        "notifications": {
            "recipientEmails": "admin@worldgame.in",
            "notifyOnFailure": True,
            "notifyOnQuota": True,
            "failureThreshold": 3,
        },
        "ads": {
            "headerSlot": False,
            "headerImageUrl": "",
            "headerTargetUrl": "",
            "inArticleSlot": False,
            "inArticleImageUrl": "",
            "inArticleTargetUrl": "",
            "sidebarSlot": False,
            "sidebarImageUrl": "",
            "sidebarTargetUrl": "",
            "footerSlot": False,
            "footerImageUrl": "",
            "footerTargetUrl": "",
            "adsTxt": "# Add your authorized digital sellers (ads.txt) entries here\n",
        },
    }


@router.get("/provider-health")
async def provider_health(_admin: str = Depends(require_admin)):
    from fastapi.responses import JSONResponse
    from app.services.provider_health import check_providers

    return JSONResponse(await check_providers(), headers={"Cache-Control": "no-store"})


def _integration_status() -> List[Dict[str, Any]]:
    s = get_settings()
    keys = [
        ("Groq", s.GROQ_API_KEY),
        ("NVIDIA NIM", getattr(s, "NVIDIA_API_KEY", "")),
        ("Tavily Research", getattr(s, "TAVILY_API_KEY", "")),
        ("APITube News", getattr(s, "API_TUBE_KEY", "") or os.getenv("API_TUBE_KEY", "")),
        ("Unsplash Media", getattr(s, "UNSPLASH_ACCESS_KEY", "") or os.getenv("UNSPLASH_ACCESS_KEY", "")),
        ("Pexels Media", getattr(s, "PEXELS_API_KEY", "") or os.getenv("PEXELS_API_KEY", "")),
        ("Lecto Translation", s.LECTO_API_KEY),
        ("SMTP Mailer", s.SMTP_HOST),
    ]
    return [
        {"name": name, "configured": bool((val or "").strip()), "masked": _mask_secret(val)}
        for name, val in keys
    ]


def _generate_totp_code(secret_b32: str, for_time: Optional[int] = None) -> str:
    padded = secret_b32.upper() + "=" * ((8 - len(secret_b32) % 8) % 8)
    key = base64.b32decode(padded, casefold=True)
    counter = int((for_time or time.time()) // 30)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(code_int % 1_000_000).zfill(6)


def _verify_totp_code(secret_b32: str, code: str) -> bool:
    clean = (code or "").strip().replace(" ", "")
    if not clean.isdigit() or len(clean) != 6 or not secret_b32:
        return False
    now = int(time.time())
    return any(_generate_totp_code(secret_b32, now + drift) == clean for drift in (-30, 0, 30))


def _seed_initial_users(db) -> None:
    count = db.execute(text("SELECT COUNT(*) FROM admin_team_users")).scalar() or 0
    if count == 0:
        s = get_settings()
        username = (s.ADMIN_USERNAME or "admin").strip()
        owner_email = username if "@" in username else f"{username}@worldgame.in"
        secret = base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")
        db.execute(
            text("""
                INSERT INTO admin_team_users (name, email, role, totp_enabled, totp_required, totp_secret, status, last_active_at)
                VALUES (:name, :email, 'Owner', FALSE, TRUE, :secret, 'active', CURRENT_TIMESTAMP)
            """),
            {"name": s.ADMIN_USERNAME or "Admin", "email": owner_email, "secret": secret},
        )
        db.commit()


class SourceRequestCreate(BaseModel):
    requester_name: str = ""
    requester_email: str = ""
    article_id: Optional[int] = None
    article_title: str = ""
    url: str = ""
    jurisdiction_or_region: str = ""
    notes: str = ""


class SendSourcesPayload(BaseModel):
    recipient_email: Optional[str] = None
    subject: Optional[str] = None
    body: str


class RejectRequestPayload(BaseModel):
    reason: str
    notify_existing: bool = False


def _article_ref(value):
    value = (value or "").strip()
    match = re.fullmatch(r"WG-(?:\d{6}-)?(\d{1,10})", value, re.I)
    if match:
        return int(match[1]), None
    try:
        parsed = urlsplit(value)
        if parsed.hostname and parsed.hostname not in {"worldgame.in", "www.worldgame.in", urlsplit(get_settings().SITE_URL).hostname}:
            return None, None
        slug = unquote(parsed.path.strip("/").removeprefix("article/"))
        return None, slug if slug and "/" not in slug else None
    except ValueError:
        return None, None


def _lookup_article(db, value, article_id=None):
    code, slug = _article_ref(value)
    if article_id or code:
        return db.get(GameArticle, article_id or code)
    if slug:
        return db.query(GameArticle).filter_by(slug=slug).first()


def _valid_address(address):
    return len(address) <= 255 and re.fullmatch(r"[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+", address)


@router.get("/source-requests")
def list_source_requests(response: Response, _admin: str = Depends(require_admin)):
    response.headers["Cache-Control"] = "private, no-store"
    _ensure_tables()
    db = SessionLocal()
    try:
        rows = db.execute(text("""
            SELECT id, requester_name, requester_email, article_id, article_title, url,
                   jurisdiction_or_region, notes, status, rejection_reason, sent_email_body,
                   handled_by, created_at, updated_at
            FROM admin_source_requests
            ORDER BY id DESC
        """)).mappings().all()

        refs = [(r["article_id"], None) if r["article_id"] else _article_ref(r["url"]) for r in rows]
        articles = db.query(GameArticle.id, GameArticle.slug, GameArticle.title, ArticleResearch.citations).outerjoin(
            ArticleResearch, ArticleResearch.article_id == GameArticle.id
        ).filter(GameArticle.id.in_({i for i, _ in refs if i}) |
                 GameArticle.slug.in_({slug for _, slug in refs if slug})).all() if refs else []
        by_id = {a.id: a for a in articles}
        by_slug = {a.slug: a for a in articles}
        results = []
        for r, (article_id, slug) in zip(rows, refs):
            item = dict(r)
            art = by_id.get(article_id) or by_slug.get(slug)
            item["stored_sources"] = []
            if art:
                item.update(article_id=art.id, article_title=art.title, article_slug=art.slug)
                item["stored_sources"] = [{"label": f"Research link {n}", "value": url}
                                          for n, url in enumerate(json.loads(art.citations or "[]"), 1)]
            results.append(item)
        return {"requests": results}
    finally:
        db.close()


_PUBLIC_SR_BUCKETS: Dict[str, List[float]] = {}


class PublicSourceRequestCreate(BaseModel):
    article_code_or_url: str
    requester_name: str
    requester_email: str
    reason: str = ""


@router.post("/public/source-request")
def create_public_source_request(payload: PublicSourceRequestCreate, request: Request):
    ip = (request.headers.get("cf-connecting-ip") or request.headers.get("x-forwarded-for") or (request.client.host if request.client else "unknown")).split(",")[0].strip()
    now = time.time()
    bucket = [t for t in _PUBLIC_SR_BUCKETS.get(ip, []) if now - t < 60]
    if len(bucket) >= 5:
        raise HTTPException(status_code=429, detail="Too many requests. Please wait a minute before trying again.")
    bucket.append(now)
    _PUBLIC_SR_BUCKETS[ip] = bucket

    code_or_url = payload.article_code_or_url.strip()
    if not code_or_url or not payload.requester_name.strip() or not _valid_address(payload.requester_email.strip()):
        raise HTTPException(status_code=400, detail="Please enter an article code/URL, your name, and a valid email.")

    _ensure_tables()
    db = SessionLocal()
    try:
        art = _lookup_article(db, code_or_url)
        db.execute(
            text("""
                INSERT INTO admin_source_requests
                (requester_name, requester_email, article_id, article_title, url, jurisdiction_or_region, notes, status)
                VALUES (:name, :email, :aid, :atitle, :url, :jur, :notes, 'pending')
            """),
            {
                "name": payload.requester_name.strip()[:160],
                "email": payload.requester_email.strip()[:255],
                "aid": art.id if art else None,
                "atitle": art.title if art else code_or_url[:300],
                "url": code_or_url[:500],
                "jur": "Global",
                "notes": payload.reason.strip()[:1000],
            },
        )
        db.commit()
        return {"ok": True, "message": "Source request received. Our editorial desk will email you the recorded sources."}
    finally:
        db.close()


@router.post("/source-requests")
def create_source_request(payload: SourceRequestCreate, _admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        if not payload.article_id and not (payload.url.strip() or payload.article_title.strip() or payload.notes.strip()):
            raise HTTPException(400, "Select an article or provide a URL or request details.")
        if payload.requester_email.strip() and not _valid_address(payload.requester_email.strip()):
            raise HTTPException(400, "Enter a valid email address.")
        art = _lookup_article(db, payload.url, payload.article_id)
        if payload.article_id and not art:
            raise HTTPException(404, "Article not found.")
        art_title = art.title if art else payload.article_title.strip()
        row = db.execute(
            text("""
                INSERT INTO admin_source_requests
                (requester_name, requester_email, article_id, article_title, url, jurisdiction_or_region, notes, status)
                VALUES (:name, :email, :aid, :atitle, :url, :jur, :notes, 'pending')
                RETURNING id, requester_name, requester_email, article_id, article_title, url,
                          jurisdiction_or_region, notes, status, rejection_reason, created_at
            """),
            {
                "name": payload.requester_name.strip(),
                "email": payload.requester_email.strip(),
                "aid": art.id if art else None,
                "atitle": art_title,
                "url": payload.url.strip(),
                "jur": payload.jurisdiction_or_region.strip() or "Global",
                "notes": payload.notes.strip(),
            },
        ).mappings().first()
        db.commit()
        return {"request": dict(row)}
    finally:
        db.close()


def _send_smtp_mail(to_email: str, subject: str, body: str) -> Dict[str, Any]:
    cfg = get_settings()
    host = cfg.SMTP_HOST.strip()
    if not host:
        return {"emailed": False, "note": "SMTP is not configured."}
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = cfg.SMTP_FROM_EMAIL or cfg.SMTP_USERNAME or "noreply@worldgame.in"
    msg["To"] = to_email
    msg.set_content(body)
    context = ssl.create_default_context()
    smtp = smtplib.SMTP_SSL if cfg.SMTP_PORT == 465 else smtplib.SMTP
    options = {"context": context} if cfg.SMTP_PORT == 465 else {}
    with smtp(host, cfg.SMTP_PORT, timeout=15, **options) as server:
        if cfg.SMTP_USE_TLS and cfg.SMTP_PORT != 465:
            server.starttls(context=context)
        if cfg.SMTP_USERNAME:
            server.login(cfg.SMTP_USERNAME, cfg.SMTP_PASSWORD)
        if server.send_message(msg):
            raise HTTPException(502, "SMTP rejected the recipient.")
    return {"emailed": True, "note": f"Sources emailed to {to_email}."}


@router.post("/source-requests/{req_id}/send-email")
def send_sources_by_email(req_id: int, payload: SendSourcesPayload, admin_user: dict = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        lock = " FOR UPDATE" if db.get_bind().dialect.name == "postgresql" else ""
        row = db.execute(text("SELECT * FROM admin_source_requests WHERE id = :id" + lock), {"id": req_id}).mappings().first()
        if not row:
            raise HTTPException(404, "Source request not found")
        if row["status"] != "pending":
            raise HTTPException(409, "This request was already handled.")
        to_email = (payload.recipient_email if payload.recipient_email is not None else row["requester_email"] or "").strip()
        subject = (payload.subject or f"Sources for: {row.get('article_title') or 'Article'}").strip()
        if not _valid_address(to_email) or not payload.body.strip() or not subject or re.search(r"[\r\n]", subject):
            raise HTTPException(400, "Enter a valid recipient, subject and message.")
        try:
            mail_status = _send_smtp_mail(to_email, subject, payload.body)
        except (OSError, ValueError, smtplib.SMTPException):
            raise HTTPException(502, "Email failed. Check SMTP configuration. The request remains pending.")
        if not mail_status["emailed"]:
            raise HTTPException(503, mail_status["note"])
        db.execute(
            text("""
                UPDATE admin_source_requests
                SET status = 'sent', sent_email_body = :body, handled_by = :admin, updated_at = CURRENT_TIMESTAMP
                WHERE id = :id
            """),
            {"id": req_id, "body": payload.body, "admin": admin_user["sub"][:160]},
        )
        db.commit()
        return {"status": "sent", **mail_status}
    finally:
        db.close()


@router.post("/source-requests/{req_id}/reject")
def reject_source_request(req_id: int, payload: RejectRequestPayload, admin_user: dict = Depends(require_admin)):
    _ensure_tables()
    if not payload.reason.strip():
        raise HTTPException(status_code=400, detail="Rejection reason is required")
    db = SessionLocal()
    try:
        # Claim the row until SMTP accepts the message. Closing without a
        # commit rolls back the decision if delivery fails.
        row = db.execute(text("""
            UPDATE admin_source_requests
            SET status = 'rejected', rejection_reason = :reason, handled_by = :admin,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = :id AND status = :expected AND COALESCE(sent_email_body, '') = ''
            RETURNING requester_email, article_title, article_id
        """), {"id": req_id, "reason": payload.reason.strip(), "admin": admin_user["sub"][:160],
               "expected": "rejected" if payload.notify_existing else "pending"}).mappings().first()
        if not row:
            if db.execute(text("SELECT id FROM admin_source_requests WHERE id=:id"), {"id": req_id}).first():
                raise HTTPException(409, "This request was already handled. Refresh the inbox.")
            raise HTTPException(404, "Source request not found")
        recipient = (row["requester_email"] or "").strip()
        if not recipient:
            if payload.notify_existing:
                raise HTTPException(400, "No requester email is on file.")
            db.commit()
            return {"status": "rejected", "emailed": False, "note": "Rejected without email. No address on file."}
        if not _valid_address(recipient):
            raise HTTPException(400, "Invalid requester email. No changes saved.")
        subject = f"World Game source request #{req_id} declined"
        article = f'Article: {row["article_title"]}\n\n' if row["article_id"] and row["article_title"] else ""
        body = (f"Hello,\n\nThank you for contacting World Game. We have declined your source request #{req_id}.\n\n"
                f"{article}Reason: {payload.reason.strip()}\n\nRegards,\nWorld Game Editorial Team")
        try:
            result = _send_smtp_mail(recipient, subject, body)
        except (OSError, ValueError, smtplib.SMTPException):
            raise HTTPException(502, "Rejection email failed. No changes saved. Check SMTP and retry.")
        if not result["emailed"]:
            raise HTTPException(503, "Rejection email failed. Check SMTP settings. No changes saved.")
        db.execute(text("UPDATE admin_source_requests SET sent_email_body=:body WHERE id=:id"),
                   {"body": body, "id": req_id})
        db.commit()
        return {"status": "rejected", "emailed": True, "note": f"Rejection email accepted by SMTP for {recipient}."}
    finally:
        db.close()


@router.get("/ga4")
def ga4_report(response: Response, days: int = Query(30, ge=1, le=366), start: str = "",
               end: str = "", detailed: bool = False, _admin: str = Depends(require_admin)):
    from app.services.ga4 import report
    response.headers["Cache-Control"] = "private, no-store"
    return report(days, start, end, detailed=detailed)


def search_bots_allowed():
    try:
        with SessionLocal() as db:
            raw = db.execute(text("SELECT settings_json FROM admin_platform_settings WHERE id = 1")).scalar()
            return bool(raw and json.loads(raw).get("integrations", {}).get("allowSearchBots") is True)
    except Exception:
        return False


def _measurement_id(integrations):
    # Legacy settings stored an empty placeholder before GA4 was implemented.
    if integrations.get("ga4Disabled") is True and not integrations.get("ga4Id"):
        return ""
    value = str(integrations.get("ga4Id") or get_settings().GA4_MEASUREMENT_ID).strip().upper()
    return value if re.fullmatch(r"G-[A-Z0-9]{4,20}", value) else ""


@router.get("/public/site-config")
def get_public_site_config(response: Response):
    response.headers["Cache-Control"] = "no-store"
    _ensure_tables()
    defaults = _default_settings()
    db = SessionLocal()
    try:
        row = db.execute(text("SELECT settings_json FROM admin_platform_settings WHERE id = 1")).first()
        measurement = _measurement_id({})
        if row and row[0]:
            saved = json.loads(row[0])
            measurement = _measurement_id(saved.get("integrations") or {})
            if isinstance(saved.get("general"), dict):
                defaults["general"].update(saved["general"])
            if isinstance(saved.get("ads"), dict):
                defaults["ads"].update(saved["ads"])
        language_settings = saved.get("languages", {}) if row and row[0] else {}
        gen = defaults["general"]
        ads = defaults["ads"]
        return {
            "ga4Id": measurement,
            "enabledLanguages": (language_settings.get("enabledLanguages")
                                 if language_settings.get("limitMenu") is True else None),
            "social": {
                "youtube": (gen.get("socialYoutube") or "").strip(),
                "instagram": (gen.get("socialInstagram") or "").strip(),
                "facebook": (gen.get("socialFacebook") or "").strip(),
                "x": (gen.get("socialX") or "").strip(),
            },
            "share": {
                "whatsapp": (gen.get("shareWhatsapp") or "").strip(),
                "x": (gen.get("shareX") or "").strip(),
                "facebook": (gen.get("shareFacebook") or "").strip(),
                "instagram": (gen.get("shareInstagram") or "").strip(),
            },
            "ads": {
                "headerSlot": bool(ads.get("headerSlot")),
                "headerImageUrl": (ads.get("headerImageUrl") or "").strip(),
                "headerTargetUrl": (ads.get("headerTargetUrl") or "").strip(),
                "inArticleSlot": bool(ads.get("inArticleSlot")),
                "inArticleImageUrl": (ads.get("inArticleImageUrl") or "").strip(),
                "inArticleTargetUrl": (ads.get("inArticleTargetUrl") or "").strip(),
                "sidebarSlot": bool(ads.get("sidebarSlot")),
                "sidebarImageUrl": (ads.get("sidebarImageUrl") or "").strip(),
                "sidebarTargetUrl": (ads.get("sidebarTargetUrl") or "").strip(),
                "footerSlot": bool(ads.get("footerSlot")),
                "footerImageUrl": (ads.get("footerImageUrl") or "").strip(),
                "footerTargetUrl": (ads.get("footerTargetUrl") or "").strip(),
            },
        }
    finally:
        db.close()


_AD_IMAGES_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "static", "ad_images"))


@router.post("/settings/ad-image")
async def upload_ad_image(request: Request, _admin: str = Depends(require_admin)):
    content_type = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    ext_map = {"image/png": ".png", "image/jpeg": ".jpg", "image/jpg": ".jpg", "image/webp": ".webp", "image/gif": ".gif"}
    ext = ext_map.get(content_type)
    if not ext:
        raise HTTPException(status_code=400, detail="Only PNG, JPG, WEBP, or GIF images are allowed.")
    data = await request.body()
    if not data or len(data) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image must be non-empty and under 5 MB.")
    os.makedirs(_AD_IMAGES_DIR, exist_ok=True)
    fname = f"ad_{uuid.uuid4().hex[:12]}{ext}"
    with open(os.path.join(_AD_IMAGES_DIR, fname), "wb") as f:
        f.write(data)
    return {"url": f"/api/v1/admin-ops/public/ad-image/{fname}"}


@router.get("/public/ad-image/{filename}")
def get_ad_image(filename: str):
    safe_name = os.path.basename(filename or "")
    if not safe_name or safe_name != filename:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    target = os.path.abspath(os.path.join(_AD_IMAGES_DIR, safe_name))
    if not target.startswith(_AD_IMAGES_DIR + os.sep) or not os.path.isfile(target):
        raise HTTPException(status_code=404, detail="Ad image not found.")
    return FileResponse(target)


_GENERATED_IMAGES_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "static", "generated_images"))


@router.get("/public/generated-image/{filename}")
def get_generated_image(filename: str):
    safe_name = os.path.basename(filename or "")
    if not safe_name or safe_name != filename:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    target = os.path.abspath(os.path.join(_GENERATED_IMAGES_DIR, safe_name))
    if not target.startswith(_GENERATED_IMAGES_DIR + os.sep) or not os.path.isfile(target):
        raise HTTPException(status_code=404, detail="Generated image not found.")
    return FileResponse(target, media_type="image/webp")


@router.delete("/settings/ad-image")
def delete_ad_image(url: str = "", _admin: str = Depends(require_admin)):
    prefix = "/api/v1/admin-ops/public/ad-image/"
    if prefix in (url or ""):
        fname = os.path.basename(url.split(prefix, 1)[-1].split("?")[0])
        if fname:
            target = os.path.abspath(os.path.join(_AD_IMAGES_DIR, fname))
            if target.startswith(_AD_IMAGES_DIR + os.sep) and os.path.isfile(target):
                os.remove(target)
    return {"deleted": True}


@router.get("/settings")
def get_admin_settings(_admin: str = Depends(require_admin)):
    _ensure_tables()
    defaults = _default_settings()
    db = SessionLocal()
    try:
        row = db.execute(text("SELECT settings_json, updated_at FROM admin_platform_settings WHERE id = 1")).first()
        if row and row[0]:
            saved = json.loads(row[0])
            for section, vals in saved.items():
                if isinstance(vals, dict) and isinstance(defaults.get(section), dict):
                    defaults[section].update(vals)
        defaults["integrations"]["ga4Id"] = _measurement_id(defaults["integrations"])
        return {
            "settings": defaults,
            "integrations_status": _integration_status(),
            "updated_at": row[1] if row else None,
        }
    finally:
        db.close()


@router.put("/settings")
def save_admin_settings(payload: Dict[str, Any], _admin: str = Depends(require_admin)):
    _ensure_tables()
    from app.services.translation import LANGUAGES

    settings_data = payload.get("settings", payload)
    defaults = _default_settings()
    if not isinstance(settings_data, dict) or not settings_data:
        raise HTTPException(400, "Expected settings sections.")
    for section, values in settings_data.items():
        if section not in defaults or not isinstance(values, dict):
            raise HTTPException(400, "Invalid settings section.")
        for key, value in values.items():
            default = defaults[section].get(key)
            if isinstance(default, bool) and not isinstance(value, bool):
                raise HTTPException(400, f"Invalid toggle for {key}.")
            if isinstance(default, str) and not isinstance(value, str):
                raise HTTPException(400, f"Enter text for {key}.")
    languages = settings_data.get("languages", {})
    if "enabledLanguages" in languages:
        codes = languages["enabledLanguages"]
        if not isinstance(codes, list) or any(not isinstance(c, str) or
                c not in {"en", *LANGUAGES} for c in codes):
            raise HTTPException(400, "Select supported languages.")
        languages["enabledLanguages"] = list(dict.fromkeys(["en", *codes]))
    notifications = settings_data.get("notifications", {})
    recipients = notifications.get("recipientEmails", "").strip()
    if recipients and not all(_valid_address(email.strip()) for email in recipients.split(",")):
        raise HTTPException(400, "Check the notification email addresses.")
    integrations = settings_data.get("integrations", {})
    measurement = str(integrations.get("ga4Id") or "").strip().upper()
    if measurement and not re.fullmatch(r"G-[A-Z0-9]{4,20}", measurement):
        raise HTTPException(400, "GA4 Measurement ID must start with G- followed by letters and numbers.")
    if "ga4Id" in integrations:
        integrations["ga4Id"] = measurement
        integrations["ga4Disabled"] = not measurement
    pub = settings_data.get("publishing", {})
    hero = settings_data.get("hero", {})
    for section, field, minimum, maximum in (
        (pub, "dailyTarget", 200, 2147483647), (pub, "cadenceMinutes", 1, 1440),
        (hero, "halfLifeHours", 1, 2147483647), (hero, "maxHeroHours", 1, 2147483647),
        (notifications, "failureThreshold", 1, 2147483647),
    ):
        if field in section:
            raw = str(section[field]).strip()
            if not re.fullmatch(r"[0-9]{1,10}", raw):
                raise HTTPException(400, f"Enter a whole number for {field}.")
            if not minimum <= int(raw) <= maximum:
                raise HTTPException(400, f"{field} must be between {minimum} and {maximum}.")
            section[field] = int(raw)
    db = SessionLocal()
    try:
        raw = db.execute(text("SELECT settings_json FROM admin_platform_settings WHERE id = 1")).scalar()
        for source in (json.loads(raw) if raw else {}, settings_data):
            for section, values in source.items():
                if section in defaults and isinstance(values, dict):
                    defaults[section].update(values)
        defaults["integrations"]["ga4Id"] = _measurement_id(defaults["integrations"])
        settings_data = defaults
        db.execute(
            text("""
                INSERT INTO admin_platform_settings (id, settings_json, updated_at)
                VALUES (1, :sj, CURRENT_TIMESTAMP)
                ON CONFLICT (id) DO UPDATE SET settings_json = EXCLUDED.settings_json, updated_at = CURRENT_TIMESTAMP
            """),
            {"sj": json.dumps(settings_data)},
        )
        auto = db.query(AutomationState).first()
        if not auto and pub:
            auto = AutomationState(is_running=False)
            db.add(auto)
        if auto:
            if pub.get("dailyTarget"):
                auto.daily_limit = max(200, int(pub["dailyTarget"]))
            if pub.get("cadenceMinutes"):
                auto.interval_seconds = max(60, int(pub["cadenceMinutes"]) * 60)
        db.commit()
        return {"status": "saved", "settings": settings_data, "integrations_status": _integration_status()}
    finally:
        db.close()


@router.post("/settings/smtp-test")
def test_smtp_connection(payload: Dict[str, Any], _admin: str = Depends(require_admin)):
    cfg = get_settings()
    host = cfg.SMTP_HOST.strip()
    if not host:
        return {"ok": False, "message": "SMTP_HOST is not configured in .env"}
    recipient = (payload.get("email") or cfg.SMTP_FROM_EMAIL or cfg.SMTP_USERNAME).strip()
    try:
        if not _valid_address(recipient):
            raise HTTPException(400, "Enter a valid recipient email.")
        res = _send_smtp_mail(recipient, "World Game — SMTP Test", "SMTP connection test succeeded.")
        return {"ok": res["emailed"], "message": res["note"]}
    except HTTPException:
        raise
    except Exception:
        return {"ok": False, "message": "SMTP test failed. Check the mail server and credentials."}


class UsernamePayload(BaseModel):
    username: str


def _assign_username(db, user_id, value):
    username = value.strip().lower()
    if not re.fullmatch(r"[a-z0-9][a-z0-9_.-]{2,63}", username):
        raise HTTPException(400, "Use 3-64 letters, digits, dots, underscores or hyphens. Start with a letter or digit.")
    if username == get_settings().ADMIN_USERNAME.strip().lower():
        raise HTTPException(409, "This username is reserved.")
    try:
        db.execute(text("""
            INSERT INTO admin_team_logins (user_id, username, revision)
            VALUES (:id, :username, :revision)
            ON CONFLICT (user_id) DO UPDATE SET username = excluded.username, revision = excluded.revision
        """), {"id": user_id, "username": username, "revision": uuid.uuid4().hex})
    except IntegrityError:
        raise HTTPException(409, "Username is already taken.")
    db.execute(text("UPDATE admin_team_users SET status='active' WHERE id=:id"), {"id": user_id})
    return username


@router.patch("/users/{user_id}/username")
def rename_user(user_id: int, payload: UsernamePayload, _admin: dict = Depends(require_admin)):
    _ensure_tables()
    with SessionLocal() as db:
        if not db.execute(text("SELECT id FROM admin_team_users WHERE id=:id AND role IN ('Editor','Viewer')"),
                          {"id": user_id}).first():
            raise HTTPException(400, "Select an editor or viewer.")
        username = _assign_username(db, user_id, payload.username)
        db.commit()
        return {"username": username}


class InviteUserPayload(UsernamePayload):
    email: str
    name: str = ""
    role: str = "Editor"


class UpdateRolePayload(BaseModel):
    role: str


class VerifyTotpPayload(BaseModel):
    code: str


class OwnerEmailPayload(BaseModel):
    email: str


@router.patch("/users/owner/email")
def update_owner_email(payload: OwnerEmailPayload, admin: dict = Depends(require_admin)):
    if admin.get("role") != "admin":
        raise HTTPException(403, "Only the owner can change this address.")
    email = payload.email.strip().lower()
    if len(email) > 255 or not re.fullmatch(r"[^@\s]+@[^@\s]+[.][^@\s]+", email):
        raise HTTPException(400, "Enter a valid email address.")
    _ensure_tables()
    with SessionLocal() as db:
        _seed_initial_users(db)
        owner = db.execute(text("SELECT id FROM admin_team_users WHERE role='Owner' ORDER BY id LIMIT 1")).scalar()
        if owner is None:
            raise HTTPException(404, "Owner record missing.")
        if db.execute(text("SELECT id FROM admin_team_users WHERE lower(email)=:email AND id<>:id"),
                      {"email": email, "id": owner}).first():
            raise HTTPException(409, "This email already belongs to another member.")
        try:
            db.execute(text("UPDATE admin_team_users SET email=:email WHERE id=:id AND role='Owner'"),
                       {"email": email, "id": owner})
            db.commit()
        except IntegrityError:
            raise HTTPException(409, "This email already belongs to another member.")
    return {"email": email}


@router.get("/users")
def list_admin_users(_admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        _seed_initial_users(db)
        users = db.execute(text("""
            SELECT u.id, u.name, u.email, u.role, u.totp_enabled, u.totp_required, u.status,
                   u.last_active_at, u.created_at, l.username
            FROM admin_team_users u LEFT JOIN admin_team_logins l ON l.user_id=u.id ORDER BY u.id ASC
        """)).mappings().all()
        history = db.execute(text("""
            SELECT id, user_email, role, ip_address, user_agent, method, success, created_at
            FROM admin_login_history ORDER BY id DESC LIMIT 50
        """)).mappings().all()
        settings = get_settings()
        owner_id = next((u["id"] for u in users if u["role"] == "Owner"), None)
        members = [dict(u, can_edit_email=u["id"] == owner_id, login_ready=bool(u["username"] and u["totp_enabled"] and settings.ADMIN_PASSWORD)) for u in users]
        return {"users": members, "login_history": [dict(h) for h in history]}
    finally:
        db.close()


@router.post("/users/invite")
def invite_admin_user(payload: InviteUserPayload, request: Request, admin_user: dict = Depends(require_admin)):
    _ensure_tables()
    email = payload.email.strip().lower()
    if len(email) > 255 or not re.fullmatch(r"[^@\s]+@[^@\s]+[.][^@\s]+", email):
        raise HTTPException(status_code=400, detail="Valid email is required")
    if payload.role not in ("Editor", "Viewer"):
        raise HTTPException(400, "Choose Editor or Viewer.")
    role = payload.role
    name = payload.name.strip() or payload.username.strip()
    totp_required = True
    secret = base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")
    db = SessionLocal()
    try:
        _seed_initial_users(db)
        if db.execute(text("SELECT id FROM admin_team_users WHERE LOWER(email) = :e"), {"e": email}).first():
            raise HTTPException(status_code=409, detail="User already exists")
        row = db.execute(
            text("""
                INSERT INTO admin_team_users (name, email, role, totp_enabled, totp_required, totp_secret, status)
                VALUES (:name, :email, :role, FALSE, :treq, :secret, 'invited')
                RETURNING id, name, email, role, totp_enabled, totp_required, status, last_active_at, created_at
            """),
            {"name": name, "email": email, "role": role, "treq": totp_required, "secret": secret},
        ).mappings().first()
        username = _assign_username(db, row["id"], payload.username)
        db.execute(
            text("""
                INSERT INTO admin_login_history (user_email, role, ip_address, user_agent, method, success)
                VALUES (:email, :role, :ip, :ua, 'invited', TRUE)
            """),
            {"email": email, "role": role, "ip": request.client.host if request.client else "", "ua": f"Invited by {admin_user['sub']}"},
        )
        db.commit()
        return {"user": dict(row, username=username, status="active")}
    finally:
        db.close()


@router.patch("/users/{user_id}/role")
def update_user_role(user_id: int, payload: UpdateRolePayload, _admin: str = Depends(require_admin)):
    _ensure_tables()
    if payload.role not in ("Editor", "Viewer"):
        raise HTTPException(400, "Choose Editor or Viewer.")
    role = payload.role
    totp_required = True
    db = SessionLocal()
    try:
        row = db.execute(
            text("""
                UPDATE admin_team_users SET role = :role, totp_required = :treq
                WHERE id = :id AND role != 'Owner'
                RETURNING id, name, email, role, totp_enabled, totp_required, status, last_active_at
            """),
            {"id": user_id, "role": role, "treq": totp_required},
        ).mappings().first()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        db.commit()
        return {"user": dict(row)}
    finally:
        db.close()


@router.post("/users/{user_id}/totp/setup")
def setup_user_totp(user_id: int, _admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        row = db.execute(text("SELECT id, email, totp_secret, totp_enabled FROM admin_team_users WHERE id = :id AND role != 'Owner'"), {"id": user_id}).mappings().first()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        if row["totp_enabled"]:
            raise HTTPException(409, "Authenticator already enrolled.")
        secret = row["totp_secret"] or base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")
        db.execute(text("UPDATE admin_team_users SET totp_secret = :s WHERE id = :id"), {"id": user_id, "s": secret})
        db.commit()
        uri = f"otpauth://totp/WorldGame:{row['email']}?secret={secret}&issuer=WorldGame"
        return {"secret": secret, "otpauth_url": uri}
    finally:
        db.close()


@router.post("/users/{user_id}/totp/verify")
def verify_user_totp(user_id: int, payload: VerifyTotpPayload, _admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        row = db.execute(text("SELECT id, email, role, totp_secret FROM admin_team_users WHERE id = :id AND role != 'Owner' AND totp_enabled = FALSE"), {"id": user_id}).mappings().first()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        if not _verify_totp_code(row["totp_secret"], payload.code):
            raise HTTPException(status_code=400, detail="Invalid 6-digit TOTP code")
        db.execute(
            text("UPDATE admin_team_users SET totp_enabled = TRUE, status = 'active', last_active_at = CURRENT_TIMESTAMP WHERE id = :id"),
            {"id": user_id},
        )
        db.execute(
            text("""
                INSERT INTO admin_login_history (user_email, role, ip_address, user_agent, method, success)
                VALUES (:email, :role, '127.0.0.1', 'TOTP Verification', 'totp', TRUE)
            """),
            {"email": row["email"], "role": row["role"]},
        )
        db.commit()
        return {"totp_enabled": True}
    finally:
        db.close()


@router.delete("/users/{user_id}")
def delete_admin_user(user_id: int, _admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        db.execute(text("DELETE FROM admin_team_logins WHERE user_id=:id"), {"id": user_id})
        result = db.execute(text("DELETE FROM admin_team_users WHERE id = :id AND role != 'Owner'"), {"id": user_id})
        if not result.rowcount:
            raise HTTPException(404, "User not found")
        db.commit()
        return {"deleted": True}
    finally:
        db.close()


@router.get("/image-usage")
def image_usage(response: Response, _admin: str = Depends(require_admin)):
    from app.services.image_identity import image_report
    response.headers["Cache-Control"] = "private, no-store"
    with SessionLocal() as db:
        return image_report(db, review=True)


@router.post("/backfill-missing-images")
async def backfill_missing_images(limit: int = 25, _admin: str = Depends(require_admin)):
    """Populate primary_image_url for published articles that currently lack an image."""
    from app.database.models import GameArticle, GameTopic
    from app.services.image_identity import ImageIndex, reserve_image
    from app.services.image_service import ImageService

    from app.services.cache_service import cache_service
    safe_limit = max(1, min(limit, 100))
    service = ImageService()
    updated = skipped = 0
    with SessionLocal() as db:
        rows = (db.query(GameArticle.id, GameArticle.subcategory, GameTopic.name, GameArticle.title,
                         GameArticle.category, GameArticle.content)
                .join(GameTopic).filter(GameArticle.status == "PUBLISHED",
                                        GameArticle.primary_image_url.is_(None))
                .order_by(GameArticle.id.desc()).limit(safe_limit).all())
        used = ImageIndex.load(db)
    for article_id, child, name, title, category, content in rows:
        img = await service.get_permitted_image(child or name, category, used, title,
                                                article_content=content)
        with SessionLocal() as db:
            article = db.query(GameArticle).filter_by(
                id=article_id, status="PUBLISHED", primary_image_url=None
            ).with_for_update().first()
            reserved = reserve_image(db, img) if article and article.title == title else None
            if not reserved:
                skipped += 1
                continue
            article.primary_image_url = reserved["image_url"]
            article.image_hash = reserved.get("image_hash")
            article.image_caption = reserved.get("caption")
            article.image_license = reserved.get("license")
            article.image_attribution = reserved.get("attribution")
            used.add(reserved["image_url"], reserved.get("image_hash"))
            db.commit()
            cache_service.invalidate()
            updated += 1
    return {"checked": len(rows), "updated": updated, "skipped": skipped}
