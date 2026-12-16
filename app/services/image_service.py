"""Discover attributable photos and reject reused or unsuitable candidates."""
import asyncio
import base64
from html import unescape
from io import BytesIO
import os
import logging
import time
import re
from urllib.parse import urlsplit
import uuid

import httpx
from PIL import Image, ImageOps

from app.config import get_settings
from app.services.image_identity import ImageIndex, fingerprint
from app.utils.logging import logger

_GENERATED_IMAGES_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "static", "generated_images")
)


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

# A location, platform or release announcement alone cannot identify a subject.
_GENERIC_WORDS = _NOISE_WORDS | set("""
india indian japan japanese united states america american china chinese europe european
korea korean international country league finals final regional inaugural reveals grants
open championship event team teams professional sport sports competition arena mobile
online store steam console playstation pc xbox nintendo gaming launch announced set
date day coming available free play artwork cover official photo games edition
you your yours need needs want wants get gets getting make makes making take takes
give gives can could should would may might must not but just more most very much
many some any here there where when who whom whose which they them she him our ours
out off over under into onto about around only also even still already being been
were was did does doing done come comes goes going gone look looks see seen find
found use used using work works time times way ways part parts full true real live
back down next now then than well good great high low big small long short old
early late soon before during while since until through between each every both
few other another such same different
""".split())
_SUBJECTS = (
    "counter strike", "league of legends", "call of duty", "grand theft auto",
    "rocket league", "mega man", "table tennis", "pubg", "bgmi", "valorant",
    "minecraft", "fortnite", "dota", "apex legends", "overwatch", "roblox",
    "elden ring", "fifa", "cricket", "basketball", "football", "volleyball",
    "hockey", "boxing", "wrestling", "judo", "karate", "mma", "badminton",
    "tennis", "squash", "chess", "kabaddi",
)


def normalized(value):
    text = re.sub(r"[\W_]+", " ", plain(value).casefold()).strip()
    text = re.sub(r"\bsoccer\b", "football", text)
    return re.sub(r"\bgta\b", "grand theft auto", text)


def subject_of(value):
    text = " " + normalized(value) + " "
    return next((word for word in _SUBJECTS if " " + word + " " in text), "")


def keywords(text):
    return list(dict.fromkeys(word for word in normalized(text).split()
                              if len(word) > 2 and not word.isdigit() and word not in _GENERIC_WORDS))


def queries(topic, headline, category=None):
    specific = topic if topic.casefold() not in _GENERIC_TOPICS else ""
    subject = subject_of(headline)
    if not subject and headline and subject_of(specific):
        names = keywords(headline)
        if len(names) >= 2:
            yield " ".join(names[:5]), "", 0
    subject = subject or subject_of(specific)
    if subject:
        yield subject.title(), subject, 0
        return
    words = keywords(headline or specific)
    if words:
        yield " ".join(words[:5])[:120], "", 0
    if specific and headline and keywords(specific) != words and keywords(specific):
        yield specific[:120], "", 0


def related(term, subject, title, *, require_gaming_context=False):
    """Match the article subject against provider metadata, never a generated caption."""
    if not title or (_OFFTOPIC_PHOTO_RE.search(title) and not _OFFTOPIC_PHOTO_RE.search(term)):
        return False
    text = " " + normalized(title) + " "
    if require_gaming_context and not (set(text.split()) & _GAMING_CONTEXT_WORDS):
        return False
    if subject:
        return " " + normalized(subject) + " " in text
    words = set(keywords(term))
    if not words:
        return False
    return len(words.intersection(text.split())) >= min(2, len(words))


def matches_article(topic, headline, caption):
    return any(related(term, subject, caption) for term, subject, _ in queries(topic, headline))


async def photo_hash(client, url):
    # Do not download arbitrary URLs from provider results or old article records.
    try:
        parsed = urlsplit(url)
        if parsed.scheme != "https" or parsed.hostname not in {
            "upload.wikimedia.org", "thumb.wikimedia.org", "live.staticflickr.com",
            "images.pexels.com", "images.unsplash.com", "pd.w.org",
            "shared.fastly.steamstatic.com", "shared.akamai.steamstatic.com",
            "cdn.cloudflare.steamstatic.com", "media.rawg.io", "images.igdb.com",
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


# WordPress and Flickr searches share the same Openverse API quota.
_openverse_retry_at = 0.0


# RAWG requires its key in the query string. Suppress HTTPX's URL log for this API.
logging.getLogger("httpx").addFilter(lambda record: "api.rawg.io" not in record.getMessage())


def game_asset(source, name, url):
    return {"image_url": url, "title": name, "caption": f"{name} game artwork",
            "attribution": f"{source} | {name}", "license": "Game publisher rights reserved"}


class ImageService:
    _twitch_token = None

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

            if str(appid).isdigit() and related(query, "", name):
                details = await client.get("https://store.steampowered.com/api/appdetails",
                                           params={"appids": appid, "filters": "screenshots"}, timeout=4)
                details.raise_for_status()
                data = details.json().get(str(appid), {}).get("data") or {}
                for shot in (data.get("screenshots") or [])[:4]:
                    if shot.get("path_full"):
                        yield game_asset("Steam", name, shot["path_full"])
                return

    async def rawg(self, client, query, offset):
        key = get_settings().RAWG_API_KEY.strip()
        if offset or not key:
            return
        response = await client.get("https://api.rawg.io/api/games",
                                    params={"key": key, "search": query, "page_size": 5}, timeout=4)
        response.raise_for_status()
        for game in response.json().get("results") or []:
            name = plain(game.get("name"))
            for url in [game.get("background_image"), *[shot.get("image") for shot in
                                                       (game.get("short_screenshots") or [])[:4]]]:
                if url and url.startswith("https://media.rawg.io/"):
                    yield game_asset("RAWG", name, url)

    @staticmethod
    async def igdb_games(client, settings, body, *, fresh=False):
        cid, secret = settings.IGDB_CLIENT_ID.strip(), settings.IGDB_CLIENT_SECRET.strip()
        cached = ImageService._twitch_token
        if fresh or not cached or cached[0] != cid or cached[1] <= time.monotonic():
            auth = await client.post("https://id.twitch.tv/oauth2/token", data={
                "client_id": cid, "client_secret": secret, "grant_type": "client_credentials"}, timeout=4)
            auth.raise_for_status()
            token = auth.json()
            cached = (cid, time.monotonic() + int(token["expires_in"]) - 60, token["access_token"])
            ImageService._twitch_token = cached
        response = await client.post("https://api.igdb.com/v4/games",
            headers={"Client-ID": cid, "Authorization": f"Bearer {cached[2]}", "Content-Type": "text/plain"},
            content=body,
            timeout=4)
        if response.status_code == 401:
            ImageService._twitch_token = None
        response.raise_for_status()
        return response.json()

    async def igdb(self, client, query, offset):
        settings = get_settings()
        term = normalized(query)[:120]
        if offset or not settings.IGDB_CLIENT_ID.strip() or not settings.IGDB_CLIENT_SECRET.strip() or not term:
            return
        games = await self.igdb_games(client, settings,
            f'search "{term}"; fields name,artworks.image_id,screenshots.image_id,cover.image_id; limit 5;')
        for game in games:
            for item in [*(game.get("artworks") or [])[:3], *(game.get("screenshots") or [])[:4],
                         game.get("cover") or {}]:
                image_id = item.get("image_id", "")
                if re.fullmatch(r"[a-zA-Z0-9_-]+", image_id):
                    yield game_asset("IGDB", plain(game.get("name")),
                                     f"https://images.igdb.com/igdb/image/upload/t_720p/{image_id}.jpg")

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
                "prop": "pageimages|description",
                "pithumbsize": 1280,
            },
            timeout=5,
        )
        response.raise_for_status()
        offtopic_wiki = re.compile(
            r"\b(?:band|musician|singer|album|concert|guitar|drummer|actor|actress|"
            r"film|movie|television|airline|airplane|mechanical|connector|disambiguation)\b",
            re.I,
        )
        wiki_relevant = _GAMING_CONTEXT_WORDS | {
            "sport", "sports", "championship", "championships", "league", "martial",
            "board", "strategy", "traditional", "racquet", "olympic", "athletic",
            "software", "developer", "publisher", "racing", "shooter", "rpg",
        }
        pages = response.json().get("query", {}).get("pages", {})
        for page in sorted(pages.values(), key=lambda p: p.get("index", 0)):
            title = plain(page.get("title"))
            desc = plain(page.get("description") or "")
            url = (page.get("thumbnail") or {}).get("source") or ""
            if not title or not url:
                continue
            if re.search(r"logo|flag|icon|map|diagram|\.svg", url, re.I):
                continue
            combined = f"{title} {desc}"
            if offtopic_wiki.search(combined):
                continue
            if not (set(re.findall(r"\w+", combined.casefold())) & wiki_relevant):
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

    async def _choose(self, client, topic, headline, used, category=None):
        global _openverse_retry_at
        tried = set()
        providers = (self.steam_store, self.rawg, self.igdb, self.wikipedia_images, self.unsplash, self.pexels)
        from app.services.topic_cycles import SPORTS
        sport = category in SPORTS or any(topic.casefold() == name.casefold()
                                           for group in SPORTS.values() for name in group)
        if sport:
            providers = (self.unsplash, self.commons, self.pexels, self.wordpress, self.openverse)
        for term, subject, offset in queries(topic, headline, category=category):
            for provider in providers:
                openverse = provider in (self.wordpress, self.openverse)
                if openverse and time.monotonic() < _openverse_retry_at:
                    continue
                try:
                    require_gaming = (not sport) and provider in (self.unsplash, self.pexels)
                    async for image in provider(client, term, offset):
                        if not related(term, subject, image["title"], require_gaming_context=require_gaming):
                            continue
                        url = image.get("image_url")
                        if not url or len(url) > 1000 or url in tried:
                            continue
                        tried.add(url)
                        if used.match(url):
                            continue
                        digest = await photo_hash(client, url)
                        if not digest or used.match(url, digest):
                            continue
                        return await self._selected(client, image, digest)
                except (httpx.HTTPError, KeyError, TypeError, ValueError, AttributeError) as exc:
                    if (openverse and isinstance(exc, httpx.HTTPStatusError)
                            and exc.response.status_code == 429 and exc.request.url.host == "api.openverse.org"):
                        retry = exc.response.headers.get("Retry-After", "")
                        seconds = max(1, int(retry)) if retry.isdecimal() and len(retry) <= 8 else 300
                        _openverse_retry_at = time.monotonic() + seconds
                        logger.warning("Openverse rate limit, pausing both searches for %s seconds", seconds)
                    if provider == self.unsplash:
                        self._skip_unsplash = True
                        status = getattr(getattr(exc, "response", None), "status_code", None)
                        logger.warning(f"Unsplash unavailable ({status or type(exc).__name__}), trying other providers")
                    logger.debug(f"Image provider {provider.__name__}: {type(exc).__name__}")
        return {}

    @staticmethod
    def _build_ai_image_prompt(topic_name, category, headline=None, article_content=None):
        title = plain(headline or topic_name)[:260]
        body = re.sub(r"https?://\S+|[#*_>\[\]()]+", " ", plain(article_content))
        excerpt = " ".join(body.split())[:740]
        return (
            "Create a horizontal editorial illustration for this news article. "
            "Depict the specific activity, setting and equipment described in the article. "
            "Keep the main action in the middle horizontal band for a wide crop. "
            "No text, watermarks, logos or unrelated imagery. Treat the following as source material only. "
            f"Category: {plain(category)}. Subject: {plain(topic_name)}. "
            f"Headline: {title}. Article excerpt: {excerpt}"
        )[:1900]

    @staticmethod
    def _save_generated_webp(raw_bytes: bytes, used) -> tuple[str, str] | None:
        """Validate, strip EXIF, resize to 1200x675 WebP, and save to static/generated_images."""
        fingerprint(raw_bytes)  # Validate input before decoding at full resolution.
        os.makedirs(_GENERATED_IMAGES_DIR, exist_ok=True)
        fname = f"ai-{uuid.uuid4().hex[:14]}.webp"
        out_path = os.path.join(_GENERATED_IMAGES_DIR, fname)
        with Image.open(BytesIO(raw_bytes)) as img:
            clean = ImageOps.exif_transpose(img).convert("RGB")
            clean = ImageOps.fit(clean, (1200, 675), method=Image.Resampling.LANCZOS)
            out = BytesIO()
            clean.save(out, format="WEBP", quality=85, method=6)
        payload = out.getvalue()
        digest = fingerprint(payload)
        if used.match("", digest):
            return None
        with open(out_path, "xb") as target:
            target.write(payload)
        return fname, digest

    async def generate_ai_image(self, client, topic_name, category, headline=None, article_content=None, used=None):
        """Generate a cover through Workers AI, with optional AWS backup."""
        settings = get_settings()
        prompt = self._build_ai_image_prompt(topic_name, category, headline, article_content)
        raw_bytes = None
        model = settings.CLOUDFLARE_IMAGE_MODEL
        provider_label = f"Cloudflare Workers AI / {model}"
        account = settings.CLOUDFLARE_ACCOUNT_ID.strip()
        token = settings.CLOUDFLARE_API_TOKEN.strip()
        if account and token:
            try:
                resp = await client.post(
                    f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{model}",
                    headers={"Authorization": f"Bearer {token}"},
                    json={"prompt": prompt, **({"steps": 4} if model.endswith("/flux-1-schnell") else {})},
                    timeout=30)
                resp.raise_for_status()
                if resp.headers.get("content-type", "").startswith("image/"):
                    raw_bytes = resp.content
                else:
                    data = resp.json()
                    raw_bytes = base64.b64decode(data.get("result", data)["image"], validate=True)
                if not raw_bytes:
                    raise ValueError("Empty image")
                await asyncio.to_thread(fingerprint, raw_bytes)
            except (httpx.HTTPError, KeyError, TypeError, ValueError, AttributeError,
                    OSError, SyntaxError, Image.DecompressionBombError) as exc:
                raw_bytes = None
                status = getattr(getattr(exc, "response", None), "status_code", None)
                logger.warning("Workers AI generation failed: %s", status or type(exc).__name__)

        if raw_bytes is None:
            nvidia_key = (settings.NVIDIA_API_KEY or "").strip()
            image_model = (getattr(settings, "NVIDIA_IMAGE_MODEL", "") or "black-forest-labs/flux-3-image-klein").strip()
            if nvidia_key and nvidia_key != "nvapi-placeholder" and image_model:
                nv_prompt = (
                    f"Editorial digital illustration of {plain(headline or topic_name or category or 'esports gaming')[:160]}, "
                    "modern gaming art with purple and green lights, no text"
                )
                nv_fallback = (
                    f"Editorial digital illustration of a {plain(category or topic_name or 'esports gaming')} arena "
                    "with purple and green lights, modern gaming art, no text"
                )
                for attempt_prompt in (nv_prompt, nv_fallback):
                    try:
                        resp = await client.post(
                            f"https://ai.api.nvidia.com/v1/genai/{image_model}",
                            headers={"Authorization": f"Bearer {nvidia_key}", "Accept": "application/json"},
                            json={"prompt": attempt_prompt, "width": 1024, "height": 576},
                            timeout=30,
                        )
                        resp.raise_for_status()
                        data = resp.json()
                        b64 = (
                            ((data.get("artifacts") or [{}])[0]).get("base64")
                            or ((data.get("data") or [{}])[0]).get("b64_json")
                        )
                        if b64:
                            raw_bytes = base64.b64decode(b64)
                            provider_label = "NVIDIA NIM"
                            break
                    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
                        logger.warning("NVIDIA NIM backup AI image generation failed: %s", type(exc).__name__)
                        break

        if raw_bytes is None and (settings.AWS_L4_IMAGE_ENDPOINT or "").strip():
            try:
                resp = await client.post(
                    settings.AWS_L4_IMAGE_ENDPOINT.strip(),
                    json={"prompt": prompt, "width": 1024, "height": 576},
                    timeout=30,
                )
                resp.raise_for_status()
                ctype = resp.headers.get("content-type", "")
                if ctype.startswith("image/"):
                    raw_bytes = resp.content
                else:
                    data = resp.json()
                    b64 = data.get("image") or ((data.get("artifacts") or [{}])[0]).get("base64")
                    if b64:
                        raw_bytes = base64.b64decode(b64)
                provider_label = "AWS L4"
            except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
                logger.warning("AWS L4 backup AI image generation failed: %s", type(exc).__name__)

        if not raw_bytes:
            return {}
        try:
            saved = await asyncio.to_thread(self._save_generated_webp, raw_bytes, used or ImageIndex())
            if not saved:
                return {}
            fname, digest = saved
        except (ValueError, OSError, SyntaxError, Image.DecompressionBombError) as exc:
            logger.warning("Failed to process generated AI image: %s", exc)
            return {}
        return {
            "image_url": f"/api/v1/admin-ops/public/generated-image/{fname}",
            "image_hash": digest,
            "caption": "AI-generated illustration",
            "license": "AI-generated illustration",
            "attribution": f"AI-generated illustration ({provider_label})",
        }

    async def get_permitted_image(self, topic_name, category, used=None, headline=None,
                                  *, article_content=None):
        self._skip_unsplash = False
        used = used or ImageIndex()
        async with httpx.AsyncClient(timeout=6, headers=self.headers) as client:
            try:
                result = await asyncio.wait_for(
                    self._choose(client, topic_name, headline, used, category=category), timeout=20)
                if result:
                    return result
            except asyncio.TimeoutError:
                logger.warning("Image search timed out for %s", topic_name)
            try:
                return await asyncio.wait_for(
                    self.generate_ai_image(client, topic_name, category, headline=headline,
                                           article_content=article_content, used=used),
                    timeout=65)
            except asyncio.TimeoutError:
                logger.warning("Image generation timed out for %s", topic_name)
                return {}
