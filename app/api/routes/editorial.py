"""Authenticated editorial inventory and actions, independent of cached public feeds."""
from datetime import date, datetime, timedelta, timezone
import json
import shutil
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, text
from sqlalchemy.orm import defer

from app.api.routes.auth import require_admin
from app.database.models import GameArticle, GameTopic, QualityEvaluation, SystemSetting
from app.database.session import SessionLocal
from app.services.cache_service import cache_service
from app.services.topic_cycles import publishing_categories as categories, WORLD_GAME_TOPICS
from app.services.image_identity import ImageIndex, reserve_image
from app.services.image_service import ImageService
from app.services.publisher_service import serialize_article

router = APIRouter(prefix="/admin-ops", tags=["Editorial"], dependencies=[Depends(require_admin)])


class Child(BaseModel):
    id: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=100)
    enabled: bool = True


class Category(BaseModel):
    mergeFrom: list[str] = Field(default_factory=list)
    children: list[Child] = Field(default_factory=list)
    id: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=100)
    showInMenu: bool
    isDefault: bool
    seoIntro: str = ""
    inCycle: bool | None = None
    dailySharePct: int = Field(default=0, ge=0, le=100)


@router.put("/categories")
def save_categories(items: list[Category]):
    names = {item.name.strip().casefold() for item in items}
    if not names or "" in names or len(names) != len(items) or len({i.id for i in items}) != len(items):
        raise HTTPException(400, "Use unique nonempty category names.")
    core = {t["name"] for t in WORLD_GAME_TOPICS}
    for item in items:
        if item.inCycle is None:
            item.inCycle = item.name.strip() in core
        for child in item.children:
            child.name = child.name.strip()
        child_names = {child.name.casefold() for child in item.children}
        if ("" in child_names or len(child_names) != len(item.children)
                or len({c.id for c in item.children}) != len(item.children)):
            raise HTTPException(400, "Use unique nonempty subcategories within each category.")
        if item.inCycle and item.children and not any(c.enabled for c in item.children):
            raise HTTPException(400, f"Enable a subcategory or pause {item.name}.")
    if "all" in names:
        raise HTTPException(400, "All is reserved for the public filter.")
    if not any(i.inCycle for i in items):
        raise HTTPException(400, "Select at least one publishing topic.")
    merges = [(source, item) for item in items for source in item.mergeFrom]
    if len({name for name, _ in merges}) != len(merges) or any(
            not source or source.casefold() in names for source, _ in merges):
        raise HTTPException(400, "Choose a single destination for each removed category.")
    data = [dict(item.model_dump(exclude={"mergeFrom"}), order=i, name=item.name.strip()) for i, item in enumerate(items)]
    with SessionLocal() as db:
        previous = {row["id"]: row for row in categories(db)}
        destinations = {row["id"]: row for row in data}
        sources = {source for source, _ in merges}
        for key, old in previous.items():
            dest = destinations.get(key)
            if not dest:
                if old["name"] not in sources and db.query(GameArticle.id).filter_by(category=old["name"]).first():
                    raise HTTPException(400, f"Merge {old['name']} before removing it.")
                continue
            if dest["name"] != old["name"] and any(
                    other["name"].casefold() == dest["name"].casefold() and other["id"] != key
                    for other in previous.values()):
                raise HTTPException(400, "Rename categories one at a time without swapping names.")
            dest["cycleType"] = old["cycleType"]
            children = {c["id"]: c["name"] for c in dest["children"]}
            changes = {c["name"]: children.get(c["id"]) for c in old["children"]
                       if children.get(c["id"]) != c["name"]}
            if changes:
                from sqlalchemy import case
                db.query(GameArticle).filter_by(category=old["name"]).update({
                    GameArticle.subcategory: case(changes, value=GameArticle.subcategory,
                                                   else_=GameArticle.subcategory)
                }, synchronize_session=False)
            if dest["name"] != old["name"]:
                for model in (GameArticle, GameTopic):
                    db.query(model).filter_by(category=old["name"]).update(
                        {"category": dest["name"]}, synchronize_session=False)
        for source, item in merges:
            child_names = {c.name.casefold(): c.name for c in item.children}
            for article in db.query(GameArticle).filter_by(category=source).options(defer(GameArticle.content)):
                article.category = item.name.strip()
                article.subcategory = child_names.get((article.subcategory or source).casefold())
            db.query(GameTopic).filter_by(category=source).update(
                {"category": item.name.strip()}, synchronize_session=False)
        saved = db.query(SystemSetting).filter_by(key="editorial_categories").first()
        if not saved:
            saved = SystemSetting(key="editorial_categories")
            db.add(saved)
        saved.value = json.dumps(data)
        db.commit()
        cache_service.invalidate()
        return categories(db)


@router.get("/inventory")
def inventory(response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    with SessionLocal() as db:
        rows = db.query(GameArticle).options(defer(GameArticle.content)).order_by(GameArticle.id.desc())
        articles = []
        for row in rows:
            item = serialize_article(row, include_content=False, public=False)
            for field in ("published_at", "updated_at", "created_at"):
                if item[field]:
                    item[field] = getattr(row, field).replace(tzinfo=timezone.utc).isoformat()
            item["hero_pinned"] = bool(row.hero_pinned)
            item["article_code"] = f"WG-{row.id}"
            articles.append(item)
        gates = db.query(QualityEvaluation.passed, func.count(QualityEvaluation.id)).filter(
            QualityEvaluation.created_at >= datetime.utcnow() - timedelta(days=1)
        ).group_by(QualityEvaluation.passed).all()
        disk = shutil.disk_usage(".")
        return {"articles": articles, "categories": categories(db),
                "passed": dict(gates).get(True, 0), "failed": dict(gates).get(False, 0),
                "diskPct": round(100 * disk.used / disk.total)}


@router.get("/inventory/{article_id}")
def preview(article_id: int, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    with SessionLocal() as db:
        article = db.get(GameArticle, article_id)
        if not article:
            raise HTTPException(404, "Article no longer exists.")
        return serialize_article(article, public=False)


class Action(BaseModel):
    action: Literal["archive", "reject", "pin", "unpin"]
    ids: list[int] = Field(min_length=1)


@router.post("/inventory")
def change_articles(payload: Action):
    ids = set(payload.ids)
    with SessionLocal() as db:
        if payload.action in ("pin", "unpin") and db.get_bind().dialect.name == "postgresql":
            db.execute(text("SELECT pg_advisory_xact_lock(742190316)"))
        articles = db.query(GameArticle).filter(GameArticle.id.in_(ids)).with_for_update().all()
        if len(articles) != len(ids):
            raise HTTPException(409, "Article list changed. Refresh before retrying.")
        if payload.action in ("pin", "unpin"):
            if len(ids) != 1 or articles[0].status != "PUBLISHED":
                raise HTTPException(400, "Select one published article.")
            if payload.action == "pin":
                db.query(GameArticle).filter_by(hero_pinned=True).update({"hero_pinned": False})
            articles[0].hero_pinned = payload.action == "pin"
        else:
            for article in articles:
                if payload.action == "reject" and article.status != "IN_REVIEW":
                    raise HTTPException(409, "Only held articles can be rejected.")
                article.status = "REJECTED" if payload.action == "reject" else "ARCHIVED"
                article.hero_pinned = False
        db.commit()
    cache_service.invalidate()
    return {"updated": len(ids)}


@router.post("/inventory/{article_id}/image")
async def replace_image(article_id: int):
    with SessionLocal() as db:
        article = db.get(GameArticle, article_id)
        if not article:
            raise HTTPException(404, "Article no longer exists.")
        topic = article.topic.name if article.topic else article.title
        headline, content = article.title, article.content
        topic = article.subcategory or topic
        category, original = article.category, article.primary_image_url
        used = ImageIndex.load(db)
    candidate = await ImageService().get_permitted_image(topic, category, used, headline, article_content=content)
    with SessionLocal() as db:
        article = db.query(GameArticle).filter_by(id=article_id).with_for_update().first()
        if (not article or article.primary_image_url != original or article.title != headline
                or article.content != content):
            raise HTTPException(409, "Article changed. Please refresh.")
        image = reserve_image(db, candidate)
        if not image:
            raise HTTPException(409, "No unique replacement found. Original image retained.")
        article.primary_image_url = image["image_url"]
        article.image_hash = image["image_hash"]
        article.image_caption = image["caption"]
        article.image_license = image["license"]
        article.image_attribution = image["attribution"]
        db.commit()
    cache_service.invalidate()
    return {"updated": 1}

@router.get("/dedup-report")
def dedup_report(response: Response, day: date | None = None):
    from app.services.dedup_report import daily_report
    response.headers["Cache-Control"] = "private, no-store"
    with SessionLocal() as db:
        return daily_report(db, day)


@router.get("/server-usage")
def server_usage(response: Response):
    """Sample host usage in FastAPI's thread pool, without blocking the event loop."""
    response.headers["Cache-Control"] = "private, no-store"
    try:
        import psutil
        cpu = psutil.cpu_percent(interval=0.3)
        ram = psutil.virtual_memory()
        disk = shutil.disk_usage(".")
    except (ImportError, OSError):
        raise HTTPException(503, "Server metrics unavailable.")

    def capacity(used, total):
        return {"used": used, "total": total, "percent": round(100 * used / total, 1)}

    return {"sampledAt": datetime.now(timezone.utc).isoformat(),
            "cpu": {"percent": cpu, "cores": psutil.cpu_count()},
            "ram": capacity(ram.total - ram.available, ram.total),
            "disk": capacity(disk.used, disk.total)}
