"""Discover attributable photos and reject reused or unsuitable candidates."""
import asyncio
from html import unescape
import re
from urllib.parse import urlsplit

import httpx
from PIL import Image

from app.config import get_settings
from app.services.image_identity import ImageIndex, fingerprint
from app.utils.logging import logger


def plain(value):
    return " ".join(unescape(re.sub(r"<[^>]+>", "", value or "")).split())


_NOISE_WORDS = {
    "the", "a", "an", "and", "or", "of", "for", "to", "on", "in", "with", "at",
    "from", "is", "as", "by", "new", "news", "how", "why", "what", "after", "vs",
    "his", "her", "this", "that", "its", "their", "will", "has", "have", "are",
    "announces", "announced", "reveals", "revealed", "confirms", "confirmed",
    "launches", "launched", "release", "releases", "released", "update", "updates",
    "patch", "notes", "million", "billion", "first", "last", "best", "top",
    "major", "event", "season", "year", "official", "officially", "special",
    "broadcast", "scheduled", "worldwide", "anniversary", "tournament", "global",
    "report", "reports", "says", "details", "everything", "know", "guide", "tips",
    "against", "returns", "win", "wins", "gaming", "game", "games", "esports",
    "air", "lite", "version", "gb", "mb", "keeps", "keep", "player", "players",
    "eligible", "events", "all", "one", "two", "three", "monday", "tuesday",
    "wednesday", "thursday", "friday", "saturday", "sunday", "today", "tomorrow",
    "series", "prize", "pool", "rolls", "out", "new", "pro", "edition", "special",
}

_OFFTOPIC_PHOTO_RE = re.compile(
    r"\b(?:airplane|aircraft|airline|airlines|airport|aviation|airbus|boeing|runway|cockpit|jetliner|bangkok air)\b",
    re.I,
)

_GAMING_CONTEXT_WORDS = {
    "game", "games", "gaming", "gamer", "gamers", "esport", "esports",
    "controller", "console", "playstation", "ps5", "ps4", "xbox", "nintendo",
    "switch", "steam", "arcade", "pc", "keyboard", "headset", "tournament",
    "arena", "lan", "joystick", "vr", "gpu", "cpu", "monitor", "setup",
    "pubg", "bgmi", "krafton", "valorant", "counter", "strike", "dota",
    "league", "capcom", "mega", "man", "riot", "valve", "fortnite",
}

_GENERIC_TOPICS = {
    "game news", "releases", "updates", "indian gaming", "esports",
    "guides & tips", "game profiles",
}

_TOPIC_FALLBACK_QUERIES = {
    "esports": ["esports tournament", "esports gaming", "competitive gaming", "gaming arena", "video game"],
    "game news": ["video game", "gaming setup", "game controller", "pc gaming", "video games"],
    "releases": ["video game", "game controller", "pc gaming", "gaming console"],
    "updates": ["video game", "pc gaming", "gaming setup", "game controller"],
    "indian gaming": ["esports gaming", "mobile gaming", "pc gaming", "gaming setup"],
    "guides & tips": ["gaming setup", "game controller", "pc gaming", "video game"],
    "game profiles": ["video game", "pc gaming", "game controller", "gaming"],
}


def _extract_headline_queries(headline):
    """Extract concise game/subject search phrases from a headline (even ALL CAPS)."""
    cleaned = re.sub(r"\$[0-9.,]+|\b\d+(?:st|nd|rd|th)?\b", " ", headline or "")
    cleaned = re.sub(r"[^\w\s'-]", " ", cleaned)
    tokens = [t.strip("'-") for t in cleaned.split()]
    keywords = [t for t in tokens if len(t) >= 2 and t.casefold() not in _NOISE_WORDS]
    results = []
    if len(keywords) >= 2:
        # Pair of strongest consecutive keywords (e.g. "Mega Man", "Counter-Strike Malta")
        for i in range(len(keywords) - 1):
            pair = f"{keywords[i]} {keywords[i + 1]}"
            if len(pair) >= 5:
                results.append(pair)
                break
    for kw in keywords[:3]:
        if len(kw) >= 3:
            results.append(kw)
    seen = set()
    unique = []
    for item in results:
        key = item.casefold()
        if key not in seen:
            seen.add(key)
            unique.append(item)
    return unique[:4]


def queries(topic, headline, category=None):
    sport = topic.split("(")[0].strip() or topic
    is_generic = sport.casefold() in _GENERIC_TOPICS
    if headline:
        # Prefer clean extracted game/subject phrases (works for both Title Case and ALL CAPS)
        for q in _extract_headline_queries(headline):
            yield q[:120], q if " " in q or "-" in q else "", 0
        if not is_generic:
            names = re.findall(r"\b[A-Z][\w'-]+(?: [A-Z][\w'-]+){0,2}", headline)
            names = [n for n in names if n.lower() not in {sport.lower(), "the", "how", "why", "what", "news"}]
            if names:
                subject = re.sub(r"^(The|How|Why|What|News) ", "", max(names, key=lambda n: len(n.split())))
                if sport.lower() not in subject.lower():
                    yield f"{subject} {sport}"[:120], subject, 0

    if not is_generic:
        for offset in range(0, 120, 30):
            yield sport, "", offset

    # Always cascade to curated gaming/esports fallback queries so articles never end up imageless
    cat_key = (category or sport or "").strip().casefold()
    fallbacks = _TOPIC_FALLBACK_QUERIES.get(cat_key) or _TOPIC_FALLBACK_QUERIES.get(sport.casefold()) or [
        "video game", "esports", "gaming setup", "game controller", "pc gaming"
    ]
    for fb in fallbacks:
        yield fb, "", 0
    for fb in fallbacks[:2]:
        yield fb, "", 30


def related(term, subject, title, *, is_stock_photo=False):
    """Require evidence in provider metadata, never the generated caption."""
    if is_stock_photo and _OFFTOPIC_PHOTO_RE.search(title or "") and not _OFFTOPIC_PHOTO_RE.search(term or ""):
        return False
    title_norm = (title or "").replace("_", " ").replace("-", " ").casefold()
    title_words = set(re.findall(r"\w+", title_norm))
    if is_stock_photo and not (title_words & _GAMING_CONTEXT_WORDS):
        # Prevent homonyms like "Air" -> airplane or "Malta" -> beach from matching gaming news
        return False
    if subject:
        subj = subject.replace("-", " ").casefold()
        if subj in title_norm:
            return True
        subj_words = set(re.findall(r"\w+", subj))
        if subj_words and subj_words.issubset(title_words):
            return True
    ignored = {"the", "a", "an", "and", "of", "for", "to", "on", "in", "with", "at",
               "from", "is", "as", "new", "news", "how", "why", "what", "after", "vs",
               "his", "her", "this", "that", "its", "their", "will", "has", "are", "by",
               "wins", "win", "returns", "first", "last", "best", "top", "against"}
    words = set(re.findall(r"\w+", term.replace("-", " ").casefold())) - ignored
    words = {word for word in words if not word.isdigit()}
    if len(words) > 1:
        words -= {"game", "games", "sports", "sport", "world", "team", "match"}
    if "football" in words or "soccer" in words:
        words.update(("football", "soccer"))
    if words & {"esport", "esports", "gaming", "gamer"}:
        words.update(("esport", "esports", "gaming", "gamer", "tournament", "controller", "pc"))
    return bool(words.intersection(title_words))


async def photo_hash(client, url):
    # Do not download arbitrary URLs from provider results or old article records.
    try:
        parsed = urlsplit(url)
        if parsed.scheme != "https" or parsed.hostname not in {
            "upload.wikimedia.org", "thumb.wikimedia.org", "live.staticflickr.com",
            "images.pexels.com", "images.unsplash.com", "pd.w.org",
            "shared.fastly.steamstatic.com", "shared.akamai.steamstatic.com",
            "cdn.cloudflare.steamstatic.com",
        } or parsed.port not in (None, 443) or parsed.username is not None:
            return None
        async with client.stream("GET", url, follow_redirects=False) as response:
            if response.status_code != 200 or not response.headers.get("content-type", "").startswith("image/"):
                return None
            data = bytearray()
            async for chunk in response.aiter_bytes(65536):
                data.extend(chunk)
                if len(data) > 6000000:
                    return None
        return await asyncio.to_thread(fingerprint, data)
    except (httpx.HTTPError, ValueError, OSError, SyntaxError, Image.DecompressionBombError):
        return None


class ImageService:
    headers = {"User-Agent": "WorldGame/1.0 (https://worldgame.in)"}

    async def unsplash(self, client, query, offset):
        key = get_settings().UNSPLASH_ACCESS_KEY.strip()
        if not key or offset or getattr(self, "_skip_unsplash", False):
            return
        headers = {"Authorization": f"Client-ID {key}", "Accept-Version": "v1"}
        # The consumer stops iterating as soon as a unique photo passes validation.
        for page in (1, 2):
            response = await client.get(
                "https://api.unsplash.com/search/photos",
                params={"query": query, "orientation": "landscape", "content_filter": "high",
                        "per_page": 30, "page": page},
                headers=headers, follow_redirects=False, timeout=4,
            )
            response.raise_for_status()
            data = response.json()
            for candidate in self._unsplash_candidates(data, query):
                yield candidate
            if page >= data.get("total_pages", 1) or response.headers.get("X-Ratelimit-Remaining") == "1":
                break

    @staticmethod
    def _unsplash_candidates(data, query):
        for photo in data.get("results", []):
            user = photo.get("user") or {}
            handle = user.get("username") or ""
            url = (photo.get("urls") or {}).get("regular") or ""
            tracking = (photo.get("links") or {}).get("download_location") or ""
            if not (re.fullmatch(r"[A-Za-z0-9_-]{1,80}", handle)
                    and url.startswith("https://images.unsplash.com/")
                    and re.fullmatch(r"https://api[.]unsplash[.]com/photos/[A-Za-z0-9_-]+/download(?:[?][^#]*)?", tracking)):
                continue
            artist = plain(user.get("name"))[:200] or handle
            caption = plain(photo.get("alt_description") or photo.get("description"))
            yield {"title": caption, "caption": caption or query, "image_url": url,
                   "attribution": f"Photo by {artist} (@{handle}) on Unsplash",
                   "license": "Unsplash License", "tracking": tracking}

    async def commons(self, client, query, offset):
        response = await client.get("https://commons.wikimedia.org/w/api.php", params={
            "action": "query", "format": "json", "generator": "search",
            "gsrsearch": query + " filetype:bitmap", "gsrnamespace": 6,
            "gsrlimit": 30, "gsroffset": offset, "prop": "imageinfo",
            "iiprop": "url|extmetadata|size|mime", "iiurlwidth": 1280,
            "iiextmetadatafilter": "Artist|LicenseShortName|ImageDescription",
        })
        response.raise_for_status()
        pages = response.json().get("query", {}).get("pages", {})
        for page in sorted(pages.values(), key=lambda p: p.get("index", 0)):
            title = page.get("title", "")
            if re.search(r"logo|flag of|icon|map of|bia[łl]oruski|indoor.athletics.arena|diagram", title, re.I):
                continue
            info = (page.get("imageinfo") or [{}])[0]
            if info.get("mime") not in ("image/jpeg", "image/png", "image/webp"):
                continue
            meta = info.get("extmetadata", {})
            lic = plain(meta.get("LicenseShortName", {}).get("value"))
            if not re.fullmatch(r"(?:CC BY(?:-SA)?(?: [0-9.]+)?|CC0(?: 1.0)?|Public domain)", lic, re.I):
                continue
            artist = plain(meta.get("Artist", {}).get("value"))
            if not artist and "BY" in lic.upper():
                continue
            yield {"title": title, "image_url": info.get("thumburl") or info.get("url"),
                   "caption": plain(meta.get("ImageDescription", {}).get("value")) or title,
                   "attribution": f"{artist or 'Public domain'} via Wikimedia Commons | {title}",
                   "license": lic}

    async def wordpress(self, client, query, offset):
        # Directory photos often have no Openverse category, unlike Flickr.
        if offset:
            return
        response = await client.get("https://api.openverse.org/v1/images/", params={
            "q": query, "source": "wordpress", "license": "cc0", "page_size": 20,
        }, timeout=4)
        response.raise_for_status()
        for item in response.json().get("results", []):
            url = item.get("url") or ""
            title = plain(item.get("title"))
            page = item.get("foreign_landing_url") or ""
            if (item.get("source") != "wordpress" or item.get("license") != "cc0"
                    or not title or not url.startswith("https://pd.w.org/")
                    or not page.startswith("https://wordpress.org/photos/photo/")):
                continue
            artist = plain(item.get("creator")) or "Contributor"
            yield {"image_url": url, "title": title, "caption": title,
                   "attribution": f"{artist} via WordPress Photo Directory | {page}",
                   "license": "CC0"}

    async def openverse(self, client, query, offset):
        response = await client.get("https://api.openverse.org/v1/images/", params={
            "q": query, "license": "by,by-sa,cc0,pdm", "page_size": 30,
            "page": 1 + offset // 30, "source": "flickr", "category": "photograph",
        })
        response.raise_for_status()
        for item in response.json().get("results", []):
            lic = item.get("license", "")
            artist = plain(item.get("creator"))
            if lic not in ("by", "by-sa", "cc0", "pdm") or (not artist and lic.startswith("by")):
                continue
            yield {"image_url": item.get("url"), "caption": plain(item.get("title")) or query,
                   "title": plain(item.get("title")),
                   "attribution": f"{artist or 'Public domain'} via Openverse | {item.get('foreign_landing_url') or ''}",
                   "license": f"{lic.upper()} {item.get('license_version') or ''}".strip()}

    async def pexels(self, client, query, offset):
        key = get_settings().PEXELS_API_KEY.strip()
        if not key:
            return
        response = await client.get("https://api.pexels.com/v1/search",
            headers={"Authorization": key}, params={"query": query, "orientation": "landscape",
                                                     "per_page": 30, "page": 1 + offset // 30})
        response.raise_for_status()
        for photo in response.json().get("photos", []):
            yield {"image_url": photo["src"]["large2x"], "caption": photo.get("alt") or query,
                   "title": photo.get("alt") or "",
                   "attribution": f"{photo['photographer']} via Pexels | {photo['url']}",
                   "license": "Pexels License"}

    async def steam_store(self, client, query, offset):
        """Free no-key Steam Store search for game & esports official banners."""
        if offset:
            return
        response = await client.get(
            "https://store.steampowered.com/api/storesearch/",
            params={"term": query, "l": "english", "cc": "US"},
            timeout=5,
        )
        response.raise_for_status()
        for item in (response.json().get("items") or [])[:6]:
            appid = item.get("id")
            name = plain(item.get("name"))
            if not appid or not name:
                continue
            for variant in ("capsule_616x353.jpg", "header.jpg"):
                url = f"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{appid}/{variant}"
                yield {
                    "image_url": url,
                    "title": name,
                    "caption": f"{name} official artwork",
                    "attribution": f"Valve / Steam Store | {name}",
                    "license": "Steam Storefront Press",
                }

    async def wikipedia_images(self, client, query, offset):
        """Free no-key Wikipedia pageimages search for games, consoles, studios, and esports."""
        if offset:
            return
        response = await client.get(
            "https://en.wikipedia.org/w/api.php",
            params={
                "action": "query",
                "format": "json",
                "generator": "search",
                "gsrsearch": query,
                "gsrlimit": 6,
                "prop": "pageimages",
                "pithumbsize": 1280,
            },
            timeout=5,
        )
        response.raise_for_status()
        pages = response.json().get("query", {}).get("pages", {})
        for page in sorted(pages.values(), key=lambda p: p.get("index", 0)):
            title = plain(page.get("title"))
            url = (page.get("thumbnail") or {}).get("source") or ""
            if not title or not url:
                continue
            if re.search(r"logo|flag|icon|map|diagram|\.svg", url, re.I):
                continue
            yield {
                "image_url": url,
                "title": title,
                "caption": title,
                "attribution": f"Wikipedia / Wikimedia Commons | {title}",
                "license": "Wikimedia Commons",
            }

    async def _selected(self, client, image, digest):
        if image.get("tracking"):
            key = get_settings().UNSPLASH_ACCESS_KEY.strip()
            tracked = await client.get(image["tracking"], headers={
                "Authorization": f"Client-ID {key}", "Accept-Version": "v1",
            }, follow_redirects=False, timeout=4)
            tracked.raise_for_status()
        return {"image_url": image["image_url"], "image_hash": digest,
                "caption": image["caption"][:500], "license": image["license"][:100],
                "attribution": image["attribution"][:500]}

    async def _choose(self, client, topic, headline, used, backups=None, category=None):
        tried = set()
        stock_providers = {self.unsplash, self.pexels, self.commons, self.wordpress, self.openverse}
        providers = (
            (
                self.steam_store,
                self.wikipedia_images,
                self.unsplash,
                self.pexels,
                self.commons,
                self.wordpress,
                self.openverse,
            )
            if headline
            else (
                self.unsplash,
                self.pexels,
                self.steam_store,
                self.wikipedia_images,
                self.commons,
                self.wordpress,
                self.openverse,
            )
        )
        for term, subject, offset in queries(topic, headline, category=category):
            for provider in providers:
                try:
                    is_stock = provider in stock_providers
                    search_term = term
                    if is_stock and not (set(re.findall(r"\w+", term.casefold())) & _GAMING_CONTEXT_WORDS):
                        search_term = f"{term} gaming"
                    async for image in provider(client, search_term, offset):
                        if not related(term, subject, image["title"], is_stock_photo=is_stock):
                            continue
                        url = image.get("image_url")
                        if not url or len(url) > 1000 or url in tried:
                            continue
                        tried.add(url)
                        if used.match(url):
                            if backups is not None and len(backups) < 12:
                                backups.append((image, None))
                            continue
                        digest = await photo_hash(client, url)
                        if not digest:
                            continue
                        if used.match(url, digest):
                            if backups is not None and len(backups) < 12:
                                backups.append((image, digest))
                            continue
                        return await self._selected(client, image, digest)
                except (httpx.HTTPError, KeyError, TypeError, ValueError, AttributeError) as exc:
                    if provider == self.unsplash:
                        self._skip_unsplash = True
                        status = getattr(getattr(exc, "response", None), "status_code", None)
                        logger.warning(f"Unsplash unavailable ({status or type(exc).__name__}), trying other providers")
                    logger.debug(f"Image provider {provider.__name__}: {type(exc).__name__}")
        return {}

    async def _reuse(self, client, backups):
        for image, digest in backups:
            digest = digest or await photo_hash(client, image["image_url"])
            if digest:
                try:
                    return await self._selected(client, image, digest)
                except httpx.HTTPError:
                    continue
        return {}

    async def get_permitted_image(self, topic_name, category, used=None, headline=None,
                                  *, allow_reuse=False, archive=()):
        self._skip_unsplash = False
        backups = [] if allow_reuse else None
        async with httpx.AsyncClient(timeout=6, headers=self.headers) as client:
            try:
                result = await asyncio.wait_for(
                    self._choose(client, topic_name, headline, used or ImageIndex(), backups, category=category),
                    timeout=25 if allow_reuse else 30)
                if result:
                    return dict(result, allow_reuse=True) if allow_reuse else result
            except asyncio.TimeoutError:
                logger.warning("Image search timed out for %s", topic_name)
            if allow_reuse:
                backups.extend((item, None) for item in archive
                               if related(topic_name, "", item["caption"]))
                if not backups and archive:
                    backups.extend((item, None) for item in archive[:5])
                try:
                    result = await asyncio.wait_for(self._reuse(client, backups), timeout=5)
                    if result:
                        return dict(result, allow_reuse=True)
                except asyncio.TimeoutError:
                    logger.warning("Image fallback timed out for %s", topic_name)
            return {}
