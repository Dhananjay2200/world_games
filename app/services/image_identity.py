"""Shared identity rules for publishing, repair and admin reporting."""
from io import BytesIO
import re
from urllib.parse import urlsplit, unquote, parse_qsl, urlencode

from PIL import Image, ImageOps
from sqlalchemy import text

from app.database.models import GameArticle


def image_key(url):
    if not url:
        return ""
    try:
        parts = urlsplit(url.strip())
    except ValueError:
        return url.strip()
    host = (parts.hostname or "").lower()
    path = unquote(parts.path)
    if host in {"shared.fastly.steamstatic.com", "shared.akamai.steamstatic.com",
                "cdn.cloudflare.steamstatic.com"}:
        match = re.search(r"/apps/([0-9]+)/(?:capsule_[^/]+|header)[.]jpg$", path)
        if match:
            return "steam-art:" + match[1]
    if host in {"upload.wikimedia.org", "thumb.wikimedia.org"}:
        if "/thumb/" in path:
            path = path.replace("/thumb/", "/", 1).rsplit("/", 1)[0]
        return "upload.wikimedia.org" + path.replace(" ", "_")
    if host in {"images.unsplash.com", "images.pexels.com"}:
        return host + path
    if host.endswith(".staticflickr.com"):
        match = re.search(r"/(\d+)_[a-zA-Z0-9]+", path)
        if match:
            return "flickr:" + match[1]
    params = [(k, v) for k, v in parse_qsl(parts.query)
              if k.lower() not in {"w", "h", "width", "height", "q", "quality", "fit", "auto", "dpr"}]
    return host + path + ("?" + urlencode(sorted(params)) if params else "")


def fingerprint(raw):
    """128-bit horizontal and vertical difference hash of a bounded raster."""
    with Image.open(BytesIO(raw), formats=["JPEG", "PNG", "WEBP"]) as source:
        if source.width * source.height > 16000000 or source.width < 400 or source.height < 200:
            raise ValueError("Unsuitable image dimensions")
        source.draft("L", (160, 160))
        gray = ImageOps.exif_transpose(source).convert("L").resize((9, 9), Image.Resampling.LANCZOS)
        bits = 0
        for y in range(8):
            for x in range(8):
                pixel = gray.getpixel((x, y))
                for other in ((x + 1, y), (x, y + 1)):
                    bits = (bits << 1) | (pixel > gray.getpixel(other))
        return f"{bits:032x}"


class ImageIndex:
    def __init__(self):
        self.keys = {}
        self.hashes = {}

    def match(self, url, digest=None):
        key = image_key(url)
        if key in self.keys:
            return self.keys[key]
        if digest:
            number = int(digest, 16)
            for existing, group in self.hashes.items():
                if (number ^ existing).bit_count() <= 5:
                    return group
        return None

    def add(self, url, digest=None):
        key = image_key(url)
        group = self.match(url, digest) or key
        self.keys[key] = group
        if digest:
            self.hashes[int(digest, 16)] = group
        return group

    @classmethod
    def load(cls, db):
        result = cls()
        for url, digest in db.query(GameArticle.primary_image_url, GameArticle.image_hash).filter(
                GameArticle.primary_image_url.isnot(None)).distinct():
            result.add(url, digest)
        return result


def reserve_image(db, data):
    """Serialize the final check through commit, after all network I/O."""
    url = data.get("image_url")
    if not url:
        return {}
    if db.get_bind().dialect.name == "postgresql":
        db.execute(text("SELECT pg_advisory_xact_lock(742190315)"))
    if ImageIndex.load(db).match(url, data.get("image_hash")):
        return {}
    return data

def image_report(db, *, review=False):
    """Group published images without loading article bodies."""
    index = ImageIndex()
    groups = {}
    missing = []
    missing_articles = []
    total = 0
    hashed = 0
    from app.services.image_service import matches_article
    from app.database.models import GameTopic
    mismatches = []
    rows = db.query(GameArticle.id, GameArticle.title, GameArticle.primary_image_url,
                    GameArticle.image_hash, GameArticle.image_attribution, GameArticle.image_license,
                    GameArticle.image_caption, GameArticle.subcategory, GameTopic.name
                    ).outerjoin(GameTopic).filter(GameArticle.status == "PUBLISHED").order_by(GameArticle.id)
    for article_id, title, url, digest, credit, license_name, caption, child, topic in rows:
        total += 1
        if not url:
            missing.append(article_id)
            if review:
                missing_articles.append({"id": article_id, "title": title})
            continue
        if (review and license_name != "AI-generated illustration"
                and not matches_article(child or topic or "", title, caption)):
            mismatches.append({"id": article_id, "title": title, "caption": caption, "url": url})
        hashed += bool(digest)
        key = index.add(url, digest)
        group = groups.setdefault(key, {"url": url, "title": title, "credit": credit,
                                       "license": license_name, "ids": []})
        group["ids"].append(article_id)
    items = sorted(groups.values(), key=lambda g: len(g["ids"]), reverse=True)
    return {"missing_articles": missing_articles, "mismatches": mismatches, "total": total, "hashed": hashed, "missing": missing, "items": items,
            "reused": sum(len(g["ids"]) > 1 for g in items),
            "duplicates": total - len(missing) - len(items)}
