"""
Round-Robin Topic Cycle Manager for World Game.
Covers all 7 core World Game topics once per cycle and splits the daily 200
article target equally across them.
"""

from __future__ import annotations

import math
import json
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database.models import GameArticle, SystemSetting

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


def publishing_categories(db):
    from app.services.discovery_service import GAME_CATEGORIES
    setting = db.query(SystemSetting).filter_by(key="editorial_categories").first()
    if setting:
        rows = json.loads(setting.value)
    else:
        rows = [
            dict(id="core-"+topic["key"], name=topic["name"], showInMenu=True,
                 isDefault=i == 0, order=i, seoIntro="", dailySharePct=0)
            for i, topic in enumerate(WORLD_GAME_TOPICS)
        ] + [
            dict(id=f"category-{i}", name=name, showInMenu=True, isDefault=False,
                 order=len(WORLD_GAME_TOPICS) + i, seoIntro="", dailySharePct=0)
            for i, name in enumerate(GAME_CATEGORIES)
        ]
    core = {t["name"].casefold(): t for t in WORLD_GAME_TOPICS}
    names = {row["name"].casefold() for row in rows}
    for name, topic in core.items():
        if name not in names:
            rows.append(dict(id="core-"+topic["key"], name=topic["name"], order=len(rows),
                             showInMenu=True, isDefault=False, seoIntro="", dailySharePct=0))
            names.add(name)
    # Also include any category present on published articles so nothing is hidden
    pub_cats = (
        db.query(GameArticle.category)
        .filter(GameArticle.status == "PUBLISHED", GameArticle.category.isnot(None))
        .distinct()
        .all()
    )
    for (cat_name,) in pub_cats:
        clean = (cat_name or "").strip()
        if clean and clean.casefold() not in names:
            slug = re.sub(r"[^a-z0-9]+", "-", clean.casefold()).strip("-") or "custom"
            rows.append(dict(id=f"article-{slug}", name=clean, order=len(rows),
                             showInMenu=True, isDefault=False, seoIntro="", dailySharePct=0))
            names.add(clean.casefold())
    for row in rows:
        topic = core.get(row["name"].casefold())
        row.setdefault("inCycle", bool(topic))
        row["cycleType"] = topic["article_type"] if topic else "PLAYBOOK"
        row["core"] = bool(topic)
    return rows


def get_topic_cycle_stats(db: Session, daily_limit: int = 200) -> Dict[str, Any]:
    limit = max(1, int(daily_limit or 200))
    start = _ist_today_start_utc()
    day = (start + timedelta(hours=5, minutes=30)).date()
    rows = [c for c in publishing_categories(db) if c["inCycle"]]
    base, extra = divmod(limit, len(rows))
    offset = day.toordinal() * extra % len(rows)
    rows = rows[offset:] + rows[:offset]
    published = db.query(GameArticle.category, func.count(GameArticle.id)).filter(
        GameArticle.status == "PUBLISHED")
    totals = dict(published.group_by(GameArticle.category).all())
    today = dict(published.filter(GameArticle.published_at >= start,
                                  GameArticle.published_at < start + timedelta(days=1))
                 .group_by(GameArticle.category).all())
    count = sum(today.values())
    topics = []
    core = {t["name"].casefold(): t for t in WORLD_GAME_TOPICS}
    for i, row in enumerate(rows):
        name = row["name"]
        topic = core.get(name.casefold(), dict(key="custom-"+row["id"], name=name,
                         article_type="PLAYBOOK", region=None, country=None))
        target = base + int(i < extra)
        done = today.get(name, 0)
        topics.append(dict(topic, category=name, order=i+1, written_today=done,
                           target_today=target, total_written=totals.get(name, 0),
                           remaining_today=max(0, target-done)))

    rounds = math.ceil(limit / len(rows))
    pending = [t for t in topics if t["remaining_today"]]
    completed = min((t["written_today"] for t in pending), default=rounds)
    current = min(completed+1, rounds)
    # Failed attempts move to the end of the same round, without consuming quota.
    cursor = db.query(SystemSetting).filter_by(key="cycle_last_attempt").first()
    last = next((t["order"] for t in topics if cursor and
                 cursor.value == f"{day}/{t['key']}"), 0)
    candidate = next((t for t in topics[last:] + topics[:last]
                      if t["remaining_today"] and t["written_today"] == completed), None)
    if count >= limit:
        candidate = None
    for t in topics:
        t["is_next"] = t is candidate
        t["in_current_cycle_done"] = not t["remaining_today"] or t["written_today"] >= current
    return dict(day=str(day), daily_limit=limit, total_topics=len(rows), total_cycles=rounds,
                completed_cycles=completed, current_cycle=current, published_today=count,
                outside_cycle=count-sum(t["written_today"] for t in topics),
                total_published_all_time=sum(totals.values()), topics=topics,
                next_topic=candidate["name"] if candidate else None)


def pick_next_round_robin_topic(db: Session, daily_limit: int = 200):
    stats = get_topic_cycle_stats(db, daily_limit)
    topic = next((t for t in stats["topics"] if t["is_next"]), None)
    if topic:
        cursor = db.query(SystemSetting).filter_by(key="cycle_last_attempt").first()
        if not cursor:
            cursor = SystemSetting(key="cycle_last_attempt")
            db.add(cursor)
        cursor.value = f"{stats['day']}/{topic['key']}"
        db.commit()
    return topic
