"""
WorldGames AI - Traffic, AI Referrer & Bot Analytics Router (IST + Device + State, Country + Session Duration).
"""

import json
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any
from urllib.parse import urlparse, parse_qs
from urllib.request import urlopen
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.routes.auth import require_admin
from app.database.session import get_db
from app.database.models import TrafficEvent

router = APIRouter(prefix="/analytics", tags=["Traffic & AI Source Analytics"])
IST = timezone(timedelta(hours=5, minutes=30))

_COUNTRY_CODE_NAMES = {
    "IN": "India", "US": "United States", "GB": "United Kingdom", "UK": "United Kingdom",
    "CA": "Canada", "AU": "Australia", "DE": "Germany", "FR": "France",
    "SG": "Singapore", "AE": "United Arab Emirates", "JP": "Japan", "NL": "Netherlands",
    "BR": "Brazil", "IT": "Italy", "ES": "Spain", "CH": "Switzerland",
}
_TIMEZONE_LOCATIONS = {
    "Asia/Kolkata": "India",
    "Asia/Calcutta": "India",
    "America/New_York": "New York, United States",
    "America/Chicago": "Illinois, United States",
    "America/Denver": "Colorado, United States",
    "America/Los_Angeles": "California, United States",
    "Europe/London": "England, United Kingdom",
    "Europe/Paris": "France",
    "Europe/Berlin": "Germany",
    "Asia/Dubai": "Dubai, United Arab Emirates",
    "Asia/Singapore": "Singapore",
    "Asia/Tokyo": "Tokyo, Japan",
    "Australia/Sydney": "New South Wales, Australia",
}
_geo_lock = threading.Lock()
_geo_cache: Dict[str, tuple[float, str]] = {}


def _to_ist_iso(dt: Optional[datetime]) -> str:
    if dt is None:
        return ""
    aware = dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt
    return aware.astimezone(IST).isoformat()


def _format_duration(seconds: int) -> str:
    sec = max(0, int(seconds or 0))
    if sec < 60:
        return f"{sec}s"
    mins, rem_sec = divmod(sec, 60)
    if mins < 60:
        return f"{mins}m {rem_sec:02d}s"
    hrs, rem_min = divmod(mins, 60)
    return f"{hrs}h {rem_min:02d}m"


def classify_traffic_source(referrer: str = "", user_agent: str = "", path: str = "") -> tuple[str, str]:
    ref = (referrer or "").strip().lower()
    ua = (user_agent or "").strip().lower()
    raw_path = (path or "").strip()

    if "oai-searchbot" in ua or "chatgpt-user" in ua or "gptbot" in ua:
        return "ChatGPT (AI Crawler)", "ai_crawler"
    if "perplexitybot" in ua or "perplexity-user" in ua:
        return "Perplexity (AI Crawler)", "ai_crawler"
    if "claudebot" in ua or "claude-web" in ua or "anthropic-ai" in ua:
        return "Claude (AI Crawler)", "ai_crawler"
    if "google-extended" in ua:
        return "Gemini / Google-Extended", "ai_crawler"
    if "meta-externalagent" in ua or "facebookbot" in ua:
        return "Meta AI (AI Crawler)", "ai_crawler"
    if "applebot-extended" in ua:
        return "Apple AI (AI Crawler)", "ai_crawler"
    if "amazonbot" in ua:
        return "Amazonbot (AI Crawler)", "ai_crawler"
    if "bytespider" in ua:
        return "Bytespider (AI Crawler)", "ai_crawler"
    if "ccbot" in ua:
        return "CCBot (AI Crawler)", "ai_crawler"
    if "cohere-ai" in ua:
        return "Cohere (AI Crawler)", "ai_crawler"
    if "youbot" in ua:
        return "You.com (AI Crawler)", "ai_crawler"
    if "grok" in ua or "xai" in ua:
        return "Grok / xAI (AI Crawler)", "ai_crawler"

    if "googlebot" in ua:
        return "Googlebot", "search_crawler"
    if "bingbot" in ua:
        return "Bingbot", "search_crawler"
    if "duckduckbot" in ua:
        return "DuckDuckBot", "search_crawler"
    if "applebot" in ua:
        return "Applebot", "search_crawler"
    if "yandexbot" in ua:
        return "YandexBot", "search_crawler"
    if any(b in ua for b in ("bot/", "crawler", "spider")):
        return "Web Crawler", "search_crawler"

    if "?" in raw_path:
        qs = parse_qs(urlparse(raw_path).query)
        tag = " ".join(qs.get("utm_source", []) + qs.get("ref", []) + qs.get("source", [])).lower()
        if "chatgpt" in tag or "openai" in tag:
            return "ChatGPT", "ai_search"
        if "perplexity" in tag:
            return "Perplexity", "ai_search"
        if "gemini" in tag or "bard" in tag:
            return "Gemini", "ai_search"
        if "claude" in tag or "anthropic" in tag:
            return "Claude", "ai_search"
        if "copilot" in tag:
            return "Copilot", "ai_search"
        if "grok" in tag:
            return "Grok", "ai_search"
        if "google" in tag:
            return "Google", "search_engine"
        if "bing" in tag:
            return "Bing", "search_engine"

    if ref:
        host = urlparse(ref).netloc.replace("www.", "")
        if "chatgpt.com" in host or "chat.openai.com" in host:
            return "ChatGPT", "ai_search"
        if "perplexity.ai" in host:
            return "Perplexity", "ai_search"
        if "gemini.google.com" in host or "bard.google.com" in host:
            return "Gemini", "ai_search"
        if "claude.ai" in host:
            return "Claude", "ai_search"
        if "copilot.microsoft.com" in host:
            return "Copilot", "ai_search"
        if "grok.com" in host or "x.ai" in host:
            return "Grok", "ai_search"
        if "you.com" in host or "phind.com" in host:
            return host.split(".")[0].capitalize(), "ai_search"
        if "google." in host or "ampproject.org" in host:
            return "Google", "search_engine"
        if "bing.com" in host:
            return "Bing", "search_engine"
        if "duckduckgo.com" in host:
            return "DuckDuckGo", "search_engine"
        if "search.yahoo.com" in host or "yahoo." in host:
            return "Yahoo", "search_engine"
        if "search.brave.com" in host:
            return "Brave Search", "search_engine"
        if "ecosia.org" in host:
            return "Ecosia", "search_engine"
        if "yandex." in host:
            return "Yandex", "search_engine"
        if "baidu.com" in host:
            return "Baidu", "search_engine"
        if any(s in host for s in ("t.co", "twitter.com", "x.com", "facebook.com", "l.facebook.com", "instagram.com", "linkedin.com", "reddit.com", "pinterest.com", "whatsapp.com")):
            return "Social Media", "social"
        if "worldgame.in" in host or "localhost" in host or "127.0.0.1" in host:
            return "Direct", "direct"
        if host:
            return host, "referral"

    return "Direct", "direct"


def detect_device_name(user_agent: str = "") -> str:
    low = (user_agent or "").strip().lower()
    if not low:
        return "Unknown Device"
    if any(b in low for b in ("gptbot", "oai-searchbot", "chatgpt-user", "perplexitybot", "perplexity-user", "claudebot", "claude-web", "anthropic-ai", "google-extended", "meta-externalagent", "applebot-extended", "cohere-ai", "youbot")):
        return "AI Crawler"
    if any(b in low for b in ("googlebot", "bingbot", "duckduckbot", "applebot", "yandexbot", "amazonbot", "bytespider", "ccbot", "bot/", "crawler", "spider")):
        return "Search Bot"

    if "iphone" in low:
        os_name = "iPhone"
    elif "ipad" in low:
        os_name = "iPad"
    elif "android" in low:
        os_name = "Android"
    elif "windows" in low:
        os_name = "Windows"
    elif "macintosh" in low or "mac os" in low:
        os_name = "macOS"
    elif "linux" in low:
        os_name = "Linux"
    else:
        os_name = "Desktop"

    if "edg/" in low:
        browser = "Edge"
    elif "opr/" in low or "opera" in low:
        browser = "Opera"
    elif "chrome/" in low or "crios/" in low:
        browser = "Chrome"
    elif "firefox/" in low or "fxios/" in low:
        browser = "Firefox"
    elif "safari/" in low:
        browser = "Safari"
    else:
        browser = "Browser"

    return f"{os_name} · {browser}"


def _is_private_ip(ip: str) -> bool:
    if not ip or ip in ("127.0.0.1", "::1", "localhost", "testclient"):
        return True
    return ip.startswith(("10.", "192.168.", "172.16.", "172.17.", "172.18.", "172.19.", "172.2", "172.30.", "172.31."))


def _lookup_ip_state_country(ip: str) -> str:
    if _is_private_ip(ip):
        return ""
    now = time.time()
    with _geo_lock:
        cached = _geo_cache.get(ip)
        if cached and cached[0] > now:
            return cached[1]
    loc = ""
    try:
        with urlopen(f"http://ip-api.com/json/{ip}?fields=status,regionName,country", timeout=1.5) as resp:
            payload = json.loads(resp.read().decode("utf-8", errors="ignore"))
            if payload.get("status") == "success":
                region = (payload.get("regionName") or "").strip()
                country = (payload.get("country") or "").strip()
                if region and country:
                    loc = f"{region}, {country}"
                elif country:
                    loc = country
    except Exception:
        loc = ""
    if loc:
        with _geo_lock:
            _geo_cache[ip] = (now + 86400, loc)
    return loc


def detect_location(request: Request, timezone_name: str = "") -> str:
    country_raw = (
        request.headers.get("cf-ipcountry")
        or request.headers.get("x-vercel-ip-country")
        or request.headers.get("x-country-code")
        or request.headers.get("x-geo-country")
        or ""
    ).strip()
    region = (
        request.headers.get("cf-region")
        or request.headers.get("x-vercel-ip-country-region")
        or request.headers.get("x-geo-region")
        or request.headers.get("x-geo-state")
        or ""
    ).strip()
    if country_raw and country_raw.upper() != "XX":
        country = _COUNTRY_CODE_NAMES.get(country_raw.upper(), country_raw)
        return f"{region}, {country}" if region else country

    forwarded = request.headers.get("x-forwarded-for") or request.headers.get("x-real-ip") or ""
    ip = forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else "")
    geo_loc = _lookup_ip_state_country(ip)
    if geo_loc:
        return geo_loc

    tz = (timezone_name or "").strip()
    if tz in _TIMEZONE_LOCATIONS:
        return _TIMEZONE_LOCATIONS[tz]
    if "/" in tz:
        return tz.split("/", 1)[1].replace("_", " ")

    if _is_private_ip(ip):
        return "Localhost"
    return ip or "Unknown"


def record_traffic_event(
    db: Session,
    path: str,
    referrer: str = "",
    user_agent: str = "",
    article_slug: Optional[str] = None,
    device_name: Optional[str] = None,
    location: Optional[str] = None,
    session_id: Optional[str] = None,
    is_heartbeat: bool = False,
) -> Optional[TrafficEvent]:
    now_utc = datetime.utcnow()
    resolved_device = (device_name or detect_device_name(user_agent))[:120]
    resolved_location = (location or "Unknown")[:200]
    sid = (session_id or "").strip()[:100] or None

    if sid:
        cutoff = now_utc - timedelta(hours=12)
        existing = (
            db.query(TrafficEvent)
            .filter(TrafficEvent.session_id == sid, TrafficEvent.created_at >= cutoff)
            .order_by(TrafficEvent.created_at.desc())
            .first()
        )
        if existing:
            created = existing.created_at
            if created.tzinfo is not None:
                created = created.astimezone(timezone.utc).replace(tzinfo=None)
            elapsed = max(0, int((now_utc - created).total_seconds()))
            existing.duration_seconds = max(existing.duration_seconds or 0, elapsed)
            existing.last_seen_at = now_utc
            if path:
                existing.path = path[:500]
            if article_slug:
                existing.article_slug = article_slug[:500]
            if existing.location in (None, "", "Unknown", "Localhost") and resolved_location not in ("Unknown", "Localhost"):
                existing.location = resolved_location
            db.commit()
            db.refresh(existing)
            return existing

    if is_heartbeat:
        return None

    source_name, source_type = classify_traffic_source(referrer=referrer, user_agent=user_agent, path=path)
    ev = TrafficEvent(
        source_name=source_name[:100],
        source_type=source_type[:50],
        referrer=(referrer or "")[:1000] or None,
        user_agent=(user_agent or "")[:500] or None,
        path=(path or "/")[:500],
        article_slug=(article_slug or "")[:500] or None,
        device_name=resolved_device,
        location=resolved_location,
        session_id=sid,
        duration_seconds=0,
        last_seen_at=now_utc,
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return ev


class TrackVisitRequest(BaseModel):
    path: str = Field(default="/", max_length=500)
    referrer: Optional[str] = Field(default="", max_length=1000)
    article_slug: Optional[str] = Field(default=None, max_length=500)
    timezone: Optional[str] = Field(default="", max_length=120)
    session_id: Optional[str] = Field(default=None, max_length=100)
    is_heartbeat: bool = False


@router.post("/track")
def track_visit(
    payload: TrackVisitRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    ua = request.headers.get("user-agent", "")
    ref = payload.referrer or ""
    ev = record_traffic_event(
        db=db,
        path=payload.path,
        referrer=ref,
        user_agent=ua,
        article_slug=payload.article_slug,
        device_name=detect_device_name(ua),
        location=detect_location(request, payload.timezone or ""),
        session_id=payload.session_id,
        is_heartbeat=payload.is_heartbeat,
    )
    if not ev:
        return {"recorded": False}
    return {
        "recorded": True,
        "source_name": ev.source_name,
        "source_type": ev.source_type,
        "duration_seconds": ev.duration_seconds or 0,
    }


@router.get("/traffic")
def get_traffic_analytics(
    days: int = Query(30, ge=1, le=3650),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
) -> Dict[str, Any]:
    now_utc = datetime.utcnow()
    now_ist = datetime.now(IST)
    today_ist_start_utc = datetime(now_ist.year, now_ist.month, now_ist.day, tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)

    start_dt = now_utc - timedelta(days=days)
    end_dt = None
    if start_date:
        try:
            d1 = datetime.strptime(start_date[:10], "%Y-%m-%d").replace(tzinfo=IST)
            start_dt = d1.astimezone(timezone.utc).replace(tzinfo=None)
        except Exception:
            pass
    if end_date:
        try:
            d2 = datetime.strptime(end_date[:10], "%Y-%m-%d").replace(tzinfo=IST) + timedelta(days=1)
            end_dt = d2.astimezone(timezone.utc).replace(tzinfo=None)
        except Exception:
            pass

    reader = TrafficEvent.source_type.notin_(("ai_crawler", "search_crawler"))
    q_filter = [reader, TrafficEvent.created_at >= start_dt]
    if end_dt is not None:
        q_filter.append(TrafficEvent.created_at < end_dt)

    total_visits = db.query(func.count(TrafficEvent.id)).filter(*q_filter).scalar() or 0
    total_visits_all_time = db.query(func.count(TrafficEvent.id)).filter(reader).scalar() or 0
    today_visits = db.query(func.count(TrafficEvent.id)).filter(reader, TrafficEvent.created_at >= today_ist_start_utc).scalar() or 0

    source_rows = (
        db.query(TrafficEvent.source_name, TrafficEvent.source_type, func.count(TrafficEvent.id))
        .filter(*q_filter)
        .group_by(TrafficEvent.source_name, TrafficEvent.source_type)
        .order_by(func.count(TrafficEvent.id).desc())
        .all()
    )

    recent_rows = (
        db.query(TrafficEvent)
        .filter(*q_filter)
        .order_by(TrafficEvent.created_at.desc())
        .limit(limit)
        .all()
    )

    ai_visits = sum(cnt for _, stype, cnt in source_rows if stype == "ai_search")
    search_visits = sum(cnt for _, stype, cnt in source_rows if stype == "search_engine")
    avg_read = db.query(func.avg(TrafficEvent.duration_seconds)).filter(
        *q_filter, TrafficEvent.duration_seconds > 0).scalar()
    active = db.query(func.count(func.distinct(TrafficEvent.session_id))).filter(
        reader, TrafficEvent.session_id != "",
        TrafficEvent.last_seen_at >= now_utc - timedelta(minutes=5)).scalar()
    # Traffic timestamps are stored as naive UTC. Group by local calendar day.
    day = func.date(TrafficEvent.created_at + timedelta(hours=5, minutes=30))
    if db.get_bind().dialect.name == "sqlite":
        day = func.date(TrafficEvent.created_at, "+330 minutes")
    counts = {str(d): n for d, n in db.query(day, func.count(TrafficEvent.id)).filter(
        reader, TrafficEvent.created_at >= today_ist_start_utc - timedelta(days=13)
    ).group_by(day).all()}
    dates = [now_ist.date() - timedelta(days=i) for i in reversed(range(14))]

    return {
        "daily_visits": [{"date": d.strftime("%d %b"), "visits": counts.get(str(d), 0)} for d in dates],
        "active_sessions": active,
        "summary": {"avg_duration_seconds": round(avg_read or 0)},
        "days": days,
        "start_date": start_date,
        "end_date": end_date,
        "total_visits": total_visits,
        "today_visits": today_visits,
        "total_visits_all_time": total_visits_all_time,
        "ai_visits": ai_visits,
        "search_visits": search_visits,
        "sources": [
            {"source_name": name, "source_type": stype, "count": cnt}
            for name, stype, cnt in source_rows
        ],
        "recent_events": [
            {
                "id": ev.id,
                "source_name": ev.source_name,
                "source_type": ev.source_type,
                "path": ev.path,
                "article_slug": ev.article_slug,
                "referrer": ev.referrer,
                "device_name": ev.device_name or detect_device_name(ev.user_agent or ""),
                "location": ev.location or "Unknown",
                "duration_seconds": ev.duration_seconds or 0,
                "duration": _format_duration(ev.duration_seconds or 0),
                "created_at": _to_ist_iso(ev.created_at),
            }
            for ev in recent_rows
        ],
    }
