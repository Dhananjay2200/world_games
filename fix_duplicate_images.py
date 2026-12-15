"""Preview duplicate article photos. Use --apply to repair a bounded batch."""
import argparse
import asyncio
import httpx

from app.database.models import GameArticle
from app.database.session import SessionLocal
from app.services.image_identity import ImageIndex, image_report, reserve_image
from app.services.image_service import ImageService, matches_article, photo_hash


async def backfill():
    with SessionLocal() as db:
        urls = db.query(GameArticle.primary_image_url).filter(
            GameArticle.primary_image_url.isnot(None), GameArticle.image_hash.is_(None)).distinct().all()
    async with httpx.AsyncClient(timeout=8, headers=ImageService.headers) as client:
        for (url,) in urls:
            digest = await photo_hash(client, url)
            if digest:
                with SessionLocal() as db:
                    db.query(GameArticle).filter(GameArticle.primary_image_url == url,
                        GameArticle.image_hash.is_(None)).update(
                        {GameArticle.image_hash: digest, GameArticle.updated_at: GameArticle.updated_at})
                    db.commit()
            await asyncio.sleep(0.5)


def suspect(article):
    if not article.primary_image_url or article.image_license == "AI-generated illustration":
        return False
    subject = article.subcategory or (article.topic.name if article.topic else article.category)
    return not matches_article(subject, article.title, article.image_caption)


async def repair_one(article_id, used, *, review_mismatches=False):
    with SessionLocal() as db:
        article = db.get(GameArticle, article_id)
        if not article or article.status != "PUBLISHED":
            return False
        old = article.primary_image_url
        name = article.topic.name if article.topic else article.title
        name = article.subcategory or name
        headline, content = article.title, article.content
        category = article.category
    result = await ImageService().get_permitted_image(name, category, used, headline, article_content=content)
    if not result:
        return False
    with SessionLocal() as db:
        article = db.query(GameArticle).filter_by(id=article_id).with_for_update().first()
        if not article or article.primary_image_url != old or article.status != "PUBLISHED":
            return False
        if article.title != headline or article.content != content:
            return False
        if old and not (review_mismatches and suspect(article)):
            # Another repair may have already removed the other copies.
            report = image_report(db)
            if not any(article_id in item["ids"][1:] for item in report["items"]):
                return False
        image = reserve_image(db, result)
        if not image:
            return False
        article.primary_image_url = image["image_url"]
        article.image_hash = image["image_hash"]
        article.image_caption = image["caption"]
        article.image_license = image["license"]
        article.image_attribution = image["attribution"]
        db.commit()
    used.add(image["image_url"], image["image_hash"])
    return True


async def run(args):
    if args.apply and args.backfill:
        await backfill()
    with SessionLocal() as db:
        report = image_report(db)
        used = ImageIndex.load(db)
        mismatches = []
        if args.mismatches:
            from sqlalchemy.orm import joinedload, defer
            for article in db.query(GameArticle).options(joinedload(GameArticle.topic),
                    defer(GameArticle.content)).filter_by(status="PUBLISHED"):
                if suspect(article):
                    mismatches.append(article.id)
    ids = [i for group in report["items"] for i in group["ids"][1:]] + report["missing"]
    candidates = set(ids + mismatches)
    if args.missing_only:
        candidates = set(report["missing"])
    if args.ids:
        candidates.intersection_update(args.ids)
    batch = sorted((i for i in candidates if i > args.after_id and
                    (args.before_id is None or i < args.before_id)), reverse=args.newest)[:args.limit]
    if args.mismatches:
        print("Possible caption mismatches:", len(mismatches))
        print("Review these IDs:", [i for i in batch if i in mismatches])
    print(f"Published {report['total']}, duplicates {report['duplicates']}, missing {len(report['missing'])}")
    print("Candidate IDs:", batch)
    if not args.apply:
        print("Preview only. No database writes or image downloads.")
        return
    for article_id in batch:
        changed = await repair_one(article_id, used, review_mismatches=args.mismatches)
        print(article_id, "replaced" if changed else "unchanged", flush=True)
        await asyncio.sleep(1)
    if batch:
        print("Continue with --newest --before-id" if args.newest else "Continue with --after-id", batch[-1])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--backfill", action="store_true", help="With --apply, fingerprint legacy photos first")
    parser.add_argument("--mismatches", action="store_true", help="Also review unmatched image captions")
    parser.add_argument("--missing-only", action="store_true", help="Only fill empty image slots")
    parser.add_argument("--newest", action="store_true", help="Start with highest article IDs")
    parser.add_argument("--before-id", type=int)
    parser.add_argument("--ids", type=int, nargs="+", help="Limit to reviewed article IDs")
    parser.add_argument("--after-id", type=int, default=0)
    parser.add_argument("--limit", type=int, default=10)
    options = parser.parse_args()
    if not 1 <= options.limit <= 100:
        parser.error("Use a batch size from 1 to 100")
    asyncio.run(run(options))
