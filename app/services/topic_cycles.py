"""
Round-Robin Topic Cycle Manager for World Game.
Covers all 7 core World Game topics once per cycle and splits the daily 200
article target equally across them.
"""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database.models import GameArticle

IST = timezone(timedelta(hours=5, minutes=30))

WORLD_GAME_TOPICS: List[Dict[str, str]] = [
    {
        "key": "game_news",
        "name": "Game News",
        "article_type": "NEWS",
        "region": "Global & Multi-Regional",
        "country": "Global",
    },
    {
        "key": "releases",
        "name": "Releases",
        "article_type": "NEWS",
        "region": "Global & Multi-Regional",
        "country": "Global",
    },
    {
        "key": "updates",
        "name": "Updates",
        "article_type": "NEWS",
        "region": "Global & Multi-Regional",
        "country": "Global",
    },
    {
        "key": "guides_tips",
        "name": "Guides & Tips",
        "article_type": "PLAYBOOK",
        "region": "Global & Multi-Regional",
        "country": "Global",
    },
    {
        "key": "esports",
        "name": "Esports",
        "article_type": "NEWS",
        "region": "Global & Multi-Regional",
        "country": "Global",
    },
    {
        "key": "indian_gaming",
        "name": "Indian Gaming",
        "article_type": "NEWS",
        "region": "South Asia",
        "country": "India",
    },
    {
        "key": "game_profiles",
        "name": "Game Profiles",
        "article_type": "PLAYBOOK",
        "region": "Global & Multi-Regional",
        "country": "Global",
    },
]


def _ist_today_start_utc() -> datetime:
    now_ist = datetime.now(IST)
    return datetime(now_ist.year, now_ist.month, now_ist.day, tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)


def _map_article_to_topic_key(category: str, article_type: str, country: str) -> str:
    cat = (category or "").strip().lower()
    atype = (article_type or "").strip().upper()
    ctry = (country or "").strip().lower()

    for t in WORLD_GAME_TOPICS:
        if cat == t["name"].lower():
            return t["key"]

    if "esport" in cat:
        return "esports"
    if "india" in cat or "india" in ctry:
        return "indian_gaming"
    if "release" in cat:
        return "releases"
    if "update" in cat or "patch" in cat:
        return "updates"
    if "guide" in cat or "tip" in cat:
        return "guides_tips"
    if atype == "NEWS":
        return "game_news"
    return "game_profiles"


def get_topic_cycle_stats(db: Session, daily_limit: int = 200) -> Dict[str, Any]:
    limit = max(1, int(daily_limit or 200))
    n_topics = len(WORLD_GAME_TOPICS)
    base_share = limit // n_topics
    remainder = limit % n_topics
    today_start_utc = _ist_today_start_utc()

    today_rows = (
        db.query(GameArticle.category, GameArticle.article_type, GameArticle.origin_country, func.count(GameArticle.id))
        .filter(GameArticle.status == "PUBLISHED", GameArticle.published_at >= today_start_utc)
        .group_by(GameArticle.category, GameArticle.article_type, GameArticle.origin_country)
        .all()
    )
    today_map: Dict[str, int] = {}
    for cat, atype, ctry, cnt in today_rows:
        k = _map_article_to_topic_key(cat, atype, ctry)
        today_map[k] = today_map.get(k, 0) + int(cnt)

    total_rows = (
        db.query(GameArticle.category, GameArticle.article_type, GameArticle.origin_country, func.count(GameArticle.id))
        .filter(GameArticle.status == "PUBLISHED")
        .group_by(GameArticle.category, GameArticle.article_type, GameArticle.origin_country)
        .all()
    )
    total_map: Dict[str, int] = {}
    for cat, atype, ctry, cnt in total_rows:
        k = _map_article_to_topic_key(cat, atype, ctry)
        total_map[k] = total_map.get(k, 0) + int(cnt)

    all_today_published = sum(today_map.values())
    all_time_published = sum(total_map.values())

    topics_out: List[Dict[str, Any]] = []
    for idx, t in enumerate(WORLD_GAME_TOPICS):
        target_today = base_share + (1 if idx < remainder else 0)
        written_today = today_map.get(t["key"], 0)
        total_written = total_map.get(t["key"], 0)
        topics_out.append({
            "order": idx + 1,
            "key": t["key"],
            "name": t["name"],
            "article_type": t["article_type"],
            "region": t["region"],
            "country": t["country"],
            "written_today": written_today,
            "target_today": target_today,
            "total_written": total_written,
            "remaining_today": max(0, target_today - written_today),
        })

    completed_cycles = min(t["written_today"] for t in topics_out) if topics_out else 0
    total_cycles = math.ceil(limit / n_topics)
    current_cycle = min(completed_cycles + 1, total_cycles)

    # Next topic in round-robin: lowest written_today among topics still below target_today
    eligible = [t for t in topics_out if t["written_today"] < t["target_today"]]
    if eligible:
        next_topic = min(eligible, key=lambda t: (t["written_today"], t["order"]))
    else:
        next_topic = min(topics_out, key=lambda t: (t["written_today"], t["order"]))

    for t in topics_out:
        t["in_current_cycle_done"] = t["written_today"] >= current_cycle
        t["is_next"] = (t["key"] == next_topic["key"]) and (all_today_published < limit)

    return {
        "daily_limit": limit,
        "total_topics": n_topics,
        "total_cycles": total_cycles,
        "completed_cycles": completed_cycles,
        "current_cycle": current_cycle,
        "published_today": all_today_published,
        "total_published_all_time": all_time_published,
        "next_topic": next_topic["name"] if all_today_published < limit else None,
        "topics": topics_out,
    }


def pick_next_round_robin_topic(db: Session, daily_limit: int = 200) -> Dict[str, Any]:
    stats = get_topic_cycle_stats(db, daily_limit=daily_limit)
    eligible = [t for t in stats["topics"] if t["written_today"] < t["target_today"]]
    if eligible:
        return min(eligible, key=lambda t: (t["written_today"], t["order"]))
    return min(stats["topics"], key=lambda t: (t["written_today"], t["order"]))
