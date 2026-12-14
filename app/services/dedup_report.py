"""Read-only daily audit. Published matches are separate from workflow decisions."""
from collections import Counter
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import json
import random
import re
from urllib.parse import urlsplit

from app.database.models import ArticleResearch, DedupDecision, GameArticle
from app.services.topic_cycles import IST

# Bound request cost even on a large VPS archive. Report truncated coverage explicitly.
MAX_CURRENT = 500
MAX_HISTORY = 1000


def digest(text):
    return sha256(text.encode()).digest()


def sources(raw):
    result = set()
    try:
        urls = json.loads(raw or "[]")
    except ValueError:
        return result
    for url in urls if isinstance(urls, list) else []:
        if not isinstance(url, str):
            continue
        try:
            parsed = urlsplit(url)
            host = (parsed.hostname or "").removeprefix("amp.")
        except ValueError:
            continue
        if host:
            result.add(digest(host + parsed.path.rstrip("/").removesuffix("/amp")))
    return result


def features(row):
    words = re.findall(r"\w+", re.sub(r"<[^>]+>", " ", row.content).casefold())
    shingles = {hash(tuple(words[i:i+5])) for i in range(len(words)-4)}
    title = " ".join(re.findall(r"\w+", row.title.casefold()))
    grams = set()
    for word in title.split():
        padded = "  " + word + " "
        grams.update(padded[i:i+3] for i in range(len(word)+1))
    return dict(id=row.id, title=row.title, date=row.published_at, topic=row.topic_id,
                kind=row.article_type, slug=row.slug, meta=" ".join(row.meta_description.casefold().split()),
                title_key=title, grams=grams, sources=sources(row.citations),
                body=digest(" ".join(row.content.split())) if row.content.strip() else None,
                shingles=shingles)


def similarity(a, b):
    common = len(a & b)
    return common / (len(a) + len(b) - common) if common else 0.0


def daily_report(db, day=None):
    day = day or datetime.now(IST).date()
    start = datetime.combine(day, datetime.min.time(), IST).astimezone(timezone.utc).replace(tzinfo=None)
    end = start + timedelta(days=1)
    drops = db.query(DedupDecision).filter(
        DedupDecision.created_at >= start, DedupDecision.created_at < end,
        DedupDecision.layer == "L2", DedupDecision.action == "drop").count()
    a = GameArticle
    query = db.query(a.id, a.title, a.content, a.slug, a.topic_id, a.article_type,
                     a.published_at, a.meta_description, ArticleResearch.citations).outerjoin(
        ArticleResearch, ArticleResearch.article_id == a.id).filter(
        a.status == "PUBLISHED", a.published_at < end).order_by(a.published_at.desc(), a.id.desc())
    current = query.filter(a.published_at >= start).limit(MAX_CURRENT+1).all()
    history = query.filter(a.published_at < start).limit(MAX_HISTORY+1).all() if current else []
    today = [features(row) for row in reversed(current[:MAX_CURRENT])]
    counts = Counter()
    closest = {}
    flagged = []
    comparisons = 0

    def compare(new, old):
        nonlocal comparisons
        comparisons += 1
        age = new["date"] - old["date"]
        matches = []
        if (new["sources"] & old["sources"]) or (new["body"] and new["body"] == old["body"]):
            matches.append("L1")
        if new["kind"] == old["kind"]:
            if new["kind"] == "NEWS":
                if age <= timedelta(days=120) and new["title_key"] and new["title_key"] == old["title_key"]:
                    matches.append("L2")
            elif new["topic"] == old["topic"]:
                matches.append("L2")
        body = similarity(new["shingles"], old["shingles"])
        title = similarity(new["grams"], old["grams"])
        if body >= 0.30:
            matches.append("L3")
        if (age <= timedelta(days=90) and title >= 0.60) or new["slug"] == old["slug"] or (
                new["meta"] and new["meta"] == old["meta"]):
            matches.append("L4")
        counts.update(matches)
        score = max(body, title)
        if (matches and len(flagged) < 10) or score > closest.get(new["id"], (-1,))[0]:
            pair = dict(article=new["title"], previous=old["title"], ids=[new["id"], old["id"]],
                        body=round(body, 4), title=round(title, 4), layers=matches)
            if matches and len(flagged) < 10:
                flagged.append(pair)
            if score > closest.get(new["id"], (-1,))[0]:
                closest[new["id"]] = (score, pair)

    for i, new in enumerate(today):
        for old in today[:i]:
            compare(new, old)
    for row in history[:MAX_HISTORY]:
        old = features(row)
        for new in today:
            compare(new, old)
    samples = [pair for _, pair in closest.values()]
    return dict(day=str(day), published=len(today), history=min(len(history), MAX_HISTORY),
                truncated=len(current)>MAX_CURRENT or len(history)>MAX_HISTORY,
                comparisons=comparisons, matches=counts, story_drops=drops, flagged=flagged,
                samples=random.sample(samples, min(10, len(samples))))
