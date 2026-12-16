"""Daily parent quotas and persistent subcategory rotation in India Standard Time."""
from __future__ import annotations

import math
import json
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from sqlalchemy import func
from sqlalchemy.orm import Session, load_only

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


SPORTS = {
    "Team Sports": ["Cricket", "Football", "Basketball", "Hockey", "Volleyball"],
    "Combat Sports": ["Boxing", "Wrestling", "Judo", "Karate", "MMA"],
    "Racquet Sports": ["Tennis", "Badminton", "Table Tennis", "Squash"],
}
ALIASES = {
    "Field & Team Ball Sports": "Team Sports",
    "Combat Sports & Martial Arts": "Combat Sports",
    "Martial Arts": "Combat Sports",
    "Racquet & Paddle Sports": "Racquet Sports",
    "Esports & Competitive Digital Gaming": "Esports",
}
CHILD_PARENT = {child: parent for parent, children in SPORTS.items() for child in children}
CHILD_PARENT["Soccer"] = "Team Sports"
LEGACY = {name.casefold(): target for name, target in {**ALIASES, **CHILD_PARENT}.items()}


def classify(parent, old, title):
    if old.casefold() == "soccer":
        return "Football"
    for child in SPORTS.get(parent, []):
        if child.casefold() == old.casefold():
            return child
    text = re.sub(r"(?i)\bsoccer\b", "Football", title or "")
    matches = set()
    for child in sorted(SPORTS.get(parent, []), key=len, reverse=True):
        text, hits = re.subn(r"\b" + re.escape(child) + r"\b", " ", text, flags=re.I)
        if hits:
            matches.add(child)
    return next(iter(matches)) if len(matches) == 1 else None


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
    result = []
    direct = {row["name"].casefold() for row in rows}
    for row in rows:
        original = row["name"]
        if "children" not in row and row["id"].startswith("article-") and original.casefold() not in LEGACY:
            # Auto-appended article labels are available in the merge editor only.
            continue
        name = LEGACY.get(original.casefold(), original) if "children" not in row else original
        if name != original and name.casefold() in direct:
            continue
        if any(r["name"].casefold() == name.casefold() for r in result):
            continue
        row["name"] = name
        topic = core.get(name.casefold())
        if "children" not in row:
            row["children"] = [dict(id=f"{row['id']}-{i}", name=n, enabled=True)
                               for i, n in enumerate(SPORTS.get(name, []))]
            if name in ("Team Sports", "Combat Sports"):
                row["inCycle"] = True
        row.setdefault("inCycle", bool(topic))
        row["cycleType"] = topic["article_type"] if topic else row.get("cycleType", "PLAYBOOK")
        row["core"] = bool(topic)
        result.append(row)
    return result


def migrate_categories(db):
    """One transaction on first startup. Never rediscover removed menu rows."""
    if db.get_bind().dialect.name == "postgresql":
        from sqlalchemy import text
        db.execute(text("SELECT pg_advisory_xact_lock(742190316)"))
    if db.query(SystemSetting).filter_by(key="category_tree_v1").first():
        return
    rows = publishing_categories(db)
    names = {r["name"].casefold(): r["name"] for r in rows}
    from app.database.models import GameTopic
    for model in (GameArticle, GameTopic):
        for old, in db.query(model.category).distinct().all():
            key = old.strip().casefold()
            parent = names.get(LEGACY.get(key, old.strip()).casefold())
            if not parent:
                continue
            query = db.query(model).filter(model.category == old)
            if model is GameArticle and parent in SPORTS:
                for article in query.options(load_only(
                        GameArticle.category, GameArticle.title, GameArticle.subcategory)):
                    article.subcategory = article.subcategory or classify(parent, old, article.title)
                    article.category = parent
            elif parent != old:
                query.update({"category": parent}, synchronize_session=False)
    saved = db.query(SystemSetting).filter_by(key="editorial_categories").first()
    if not saved:
        saved = SystemSetting(key="editorial_categories")
        db.add(saved)
    saved.value = json.dumps(rows)
    db.add(SystemSetting(key="category_tree_v1", value="1"))
    db.commit()


def child_stats(db, row, start, target, done):
    enabled = [c for c in row["children"] if c["enabled"]]
    if not enabled:
        return [], None
    published = db.query(GameArticle).filter(
        GameArticle.status == "PUBLISHED", GameArticle.category == row["name"],
        GameArticle.subcategory.in_([c["name"] for c in enabled]))
    previous = published.with_entities(GameArticle.subcategory).filter(GameArticle.published_at < start).order_by(
        GameArticle.published_at.desc(), GameArticle.id.desc()).first()
    if previous:
        pivot = next(i+1 for i,c in enumerate(enabled) if c["name"] == previous.subcategory)
        enabled = enabled[pivot:] + enabled[:pivot]
    counts = dict(published.filter(GameArticle.published_at >= start,
        GameArticle.published_at < start + timedelta(days=1)).with_entities(
        GameArticle.subcategory, func.count(GameArticle.id)).group_by(GameArticle.subcategory).all())
    # Unclassified or paused articles still consume the parent's daily allocation.
    quota = max(0, target - done) + sum(counts.values())
    base, extra = divmod(quota, len(enabled))
    children = [dict(**c, written_today=counts.get(c["name"], 0),
                     target_today=base + int(i < extra)) for i, c in enumerate(enabled)]
    cursor = db.query(SystemSetting).filter_by(key="child_attempt:" + row["id"]).first()
    pivot = next((i+1 for i,c in enumerate(children) if cursor and
                  cursor.value == f"{start.date()}/{c['id']}"), 0)
    order = children[pivot:] + children[:pivot]
    pending = [c for c in order if c["written_today"] < c["target_today"]]
    chosen = min(pending, key=lambda c: c["written_today"]) if pending and done < target else None
    return children, chosen


def get_topic_cycle_stats(db: Session, daily_limit: int = 200, skip_topics=()) -> Dict[str, Any]:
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
        topic = dict(topic, article_type=row["cycleType"])
        target = base + int(i < extra)
        done = today.get(name, 0)
        children, child = child_stats(db, row, start, target, done)
        topics.append(dict(topic, category=name, order=i+1, written_today=done,
                           parent_id=row["id"], children=children,
                           subcategory=child["name"] if child else None,
                           child_id=child["id"] if child else None,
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
    skip_set = {s.casefold() for s in (skip_topics or ())}
    avail_pending = [t for t in pending if t["name"].casefold() not in skip_set]
    target_level = min((t["written_today"] for t in avail_pending), default=completed)
    candidate = next((t for t in topics[last:] + topics[:last]
                      if t["remaining_today"] and t["name"].casefold() not in skip_set
                      and t["written_today"] == target_level), None)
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


def pick_next_round_robin_topic(db: Session, daily_limit: int = 200, skip_topics=()):
    stats = get_topic_cycle_stats(db, daily_limit, skip_topics=skip_topics)
    topic = next((t for t in stats["topics"] if t["is_next"]), None)
    if topic:
        cursor = db.query(SystemSetting).filter_by(key="cycle_last_attempt").first()
        if not cursor:
            cursor = SystemSetting(key="cycle_last_attempt")
            db.add(cursor)
        cursor.value = f"{stats['day']}/{topic['key']}"
        if topic["child_id"]:
            key = "child_attempt:" + topic["parent_id"]
            child = db.query(SystemSetting).filter_by(key=key).first()
            if not child:
                child = SystemSetting(key=key)
                db.add(child)
            child.value = f"{_ist_today_start_utc().date()}/{topic['child_id']}"
        db.commit()
    return topic
