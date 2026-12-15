"""Translate published content only, using Google Cloud Translation Basic v2."""
import hashlib
import json
import re
from datetime import datetime, timezone
from html import unescape
from sqlalchemy import text

import httpx
from fastapi import HTTPException

from app.config import get_settings
from app.database.models import ArticleTranslation, GameArticle
from app.database.session import SessionLocal

LANGUAGES = dict(hi="Hindi", gu="Gujarati", mr="Marathi", bn="Bengali", ta="Tamil",
                 te="Telugu", kn="Kannada", ml="Malayalam", pa="Punjabi (Gurmukhi)",
                 ur="Urdu", es="Spanish", fr="French", de="German", ar="Arabic")

# Keep Markdown structure, URLs and code outside the text sent to Google.
_MARKUP = re.compile(
    r"(\x60{3}[\s\S]*?\x60{3}|\x60[^\n\x60]*\x60|https?://[^\s)]+|\]\([^\n)]*\)|"
    r"^[ \t]*(?:#{1,6}|[-*+>]|\d+[.)])[ \t]+|\n+|\*+|__|!?\[|\||<[^>\n]+>)", re.M)


def _reserve(count):
    """Atomically reserve the month's input characters across VPS workers."""
    key = datetime.now(timezone.utc).strftime("translation_chars_%Y_%m")
    limit = min(450_000, get_settings().GOOGLE_TRANSLATE_MONTHLY_CHARS)
    if count > limit:
        raise HTTPException(429, "Monthly translation allowance reached.")
    with SessionLocal() as db:
        result = db.execute(text("""
            INSERT INTO system_settings (key, value) VALUES (:key, :initial)
            ON CONFLICT (key) DO UPDATE SET
            value=CAST(CAST(system_settings.value AS BIGINT) + :count AS TEXT)
            WHERE CAST(system_settings.value AS BIGINT) + :count <= :cap
        """), {"key": key, "initial": str(count), "count": count, "cap": limit})
        if result.rowcount != 1:
            raise HTTPException(429, "Monthly translation allowance reached.")
        db.commit()


def _generate(api_key, language, fields):
    if not api_key:
        raise HTTPException(503, "Translation is not configured.")
    parts = {}
    segments = {}
    for field, value in fields.items():
        pieces = parts[field] = _MARKUP.split(value)
        for i in range(0, len(pieces), 2):
            phrase = pieces[i].strip()
            if any(c.isalpha() for c in phrase):
                segments.setdefault(phrase, []).append((field, i))
    chunks = [phrase[i:i+4500] for phrase in segments for i in range(0, len(phrase), 4500)]
    if not chunks:
        return fields
    _reserve(sum(map(len, chunks)))
    translated = []
    with httpx.Client(timeout=20, trust_env=False) as client:
        index = 0
        while index < len(chunks):
            batch, size = [], 0
            while index < len(chunks) and len(batch) < 100 and size + len(chunks[index]) <= 5000:
                batch.append(chunks[index])
                size += len(chunks[index])
                index += 1
            response = client.post("https://translation.googleapis.com/language/translate/v2",
                                   headers={"X-Goog-Api-Key": api_key},
                                   json={"q": batch, "source": "en", "target": language, "format": "text"})
            if response.status_code == 429 or (
                response.status_code == 403 and any(term in response.text.lower()
                                                    for term in ("limit exceeded", "quotaexceeded", "ratelimitexceeded"))
            ):
                raise HTTPException(429, "Translation provider limit reached.")
            response.raise_for_status()
            rows = response.json()["data"]["translations"]
            if len(rows) != len(batch):
                raise ValueError("Incomplete translation")
            for row in rows:
                value = unescape(row["translatedText"]).strip()
                if not value:
                    raise ValueError("Empty translation")
                translated.append(value)
    results = iter(translated)
    for phrase, positions in segments.items():
        value = " ".join(next(results) for _ in range(0, len(phrase), 4500))
        for field, i in positions:
            parts[field][i] = parts[field][i].replace(phrase, value)
    return {field: "".join(values) for field, values in parts.items()}


def _card(article):
    fields = {"title": article.title}
    if article.summary and article.summary.strip():
        fields["summary"] = article.summary
    return fields


def _fingerprint(fields):
    return hashlib.sha256(json.dumps(["google-v2", fields], sort_keys=True).encode()).hexdigest()


def cached_cards(ids, language):
    if language not in LANGUAGES:
        raise HTTPException(400, "Unsupported language.")
    with SessionLocal() as db:
        rows = db.query(GameArticle.id, GameArticle.title, GameArticle.summary,
                        ArticleTranslation.fingerprint, ArticleTranslation.payload).join(
            ArticleTranslation, ArticleTranslation.article_id == GameArticle.id).filter(
            GameArticle.id.in_(ids), GameArticle.status == "PUBLISHED",
            ArticleTranslation.language == language, ArticleTranslation.section == "card").all()
        return {str(row.id): json.loads(row.payload) for row in rows
                if row.fingerprint == _fingerprint(_card(row))}


def translate_article(article_id, language):
    if language not in LANGUAGES:
        raise HTTPException(400, "Unsupported language.")
    with SessionLocal() as db:
        if db.get_bind().dialect.name == "postgresql":
            # Only one worker may translate the same article/language at a time.
            lock = int.from_bytes(language.encode(), "big")
            if not db.scalar(text("SELECT pg_try_advisory_xact_lock(:lang, :id)"),
                             {"lang": lock, "id": article_id}):
                raise HTTPException(409, "Translation in progress.")
        article = db.query(GameArticle).filter_by(id=article_id, status="PUBLISHED").first()
        if not article:
            raise HTTPException(404, "Article unavailable.")
        sections = {"card": _card(article)}
        if article.content.strip():
            sections["body"] = {"content": article.content}
        output = {}
        pending = {}
        for section, fields in sections.items():
            fingerprint = _fingerprint(fields)
            saved = db.get(ArticleTranslation, (article_id, language, section))
            if saved and saved.fingerprint == fingerprint:
                output.update(json.loads(saved.payload))
                continue
            pending[section] = fields
        if pending:
            # Reserve the entire uncached article before sending even the title.
            missing = {k: v for fields in pending.values() for k, v in fields.items()}
            try:
                output.update(_generate(get_settings().GOOGLE_TRANSLATE_API_KEY.strip(), language, missing))
            except (httpx.HTTPError, ValueError, KeyError, TypeError):
                raise HTTPException(503, "Translation unavailable.")
        for section, fields in pending.items():
            translated = {k: output[k] for k in fields}
            db.merge(ArticleTranslation(article_id=article_id, language=language, section=section,
                                        fingerprint=_fingerprint(fields), payload=json.dumps(translated)))
        db.commit()
        return output
