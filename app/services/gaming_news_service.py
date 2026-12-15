"""
Free, Zero-API-Key Gaming & Esports News Discovery Service (World Game).
Sources:
  - Steam Web News API (api.steampowered.com/ISteamNews/GetNewsForApp/v2) — no API key required
  - Steam Featured Store API (store.steampowered.com/api/featured/) — no API key required
  - PlayStation Blog RSS (blog.playstation.com/feed/) — PS5 / PlayStation official
  - Xbox Wire RSS (news.xbox.com/en-us/feed/) — Xbox official
  - Google News RSS (topic-targeted queries for Esports, Indian Gaming, Releases, Updates, PS5/Xbox)
  - GDELT DOC 2.0 API (api.gdeltproject.org/api/v2/doc/doc) — free, no API key required
"""

from __future__ import annotations

import logging
import random
import re
import urllib.parse
import xml.etree.ElementTree as ET
from typing import Dict, List, Optional, Set

import httpx

logger = logging.getLogger(__name__)

_HEADERS = {"User-Agent": "WorldGameEditorialBot/1.0 (+https://worldgame.in)"}

STEAM_TOP_APPS = [
    (730, "Counter-Strike 2"),
    (570, "Dota 2"),
    (578080, "PUBG: BATTLEGROUNDS"),
    (1172470, "Apex Legends"),
    (271590, "Grand Theft Auto V"),
    (1091500, "Cyberpunk 2077"),
    (1245620, "ELDEN RING"),
    (1086940, "Baldur's Gate 3"),
    (553850, "HELLDIVERS 2"),
    (2694490, "Path of Exile 2"),
]

GOOGLE_NEWS_QUERIES: Dict[str, List[str]] = {
    "Game News": [
        "PlayStation PS5 Xbox video game news",
        "PC gaming Nintendo Switch Steam news",
    ],
    "Releases": [
        "new video game release date PS5 Xbox Steam",
        "upcoming PS5 Xbox PC game launch",
    ],
    "Updates": [
        "game patch notes update season DLC PS5 Xbox Steam",
        "Valorant CS2 BGMI Fortnite major update",
    ],
    "Esports": [
        "esports tournament Valorant CS2 Dota 2 League of Legends",
        "esports championship prize pool match result",
    ],
    "Indian Gaming": [
        "Indian gaming BGMI Valorant esports India",
        "India gaming tournament creator Krafton Nodwin",
    ],
    "Guides & Tips": [
        "game beginner guide tips settings PS5 Xbox PC",
    ],
    "Game Profiles": [
        "popular video game overview review gameplay PS5 Xbox Steam",
    ],
}


def _parse_rss_items(xml_text: str, limit: int = 10) -> List[Dict[str, str]]:
    items: List[Dict[str, str]] = []
    try:
        root = ET.fromstring(xml_text)
        for item in root.findall(".//item")[:limit]:
            title = (item.findtext("title") or "").strip()
            link = (item.findtext("link") or "").strip()
            if title and link:
                # Strip trailing " - Publisher" from Google News titles if present
                clean_title = title.rsplit(" - ", 1)[0].strip() if " - " in title else title
                items.append({"title": clean_title, "url": link})
    except Exception:
        pass
    return items


class GamingNewsService:
    async def fetch_steam_news(self, limit_apps: int = 4) -> List[Dict[str, str]]:
        stories: List[Dict[str, str]] = []
        apps = random.sample(STEAM_TOP_APPS, min(limit_apps, len(STEAM_TOP_APPS)))
        async with httpx.AsyncClient(timeout=10.0, headers=_HEADERS, follow_redirects=True) as client:
            for appid, app_name in apps:
                try:
                    r = await client.get(
                        f"https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid={appid}&count=3&maxlength=300&format=json"
                    )
                    if r.status_code != 200:
                        continue
                    news_items = r.json().get("appnews", {}).get("newsitems", [])
                    for ni in news_items:
                        title = (ni.get("title") or "").strip()
                        if title:
                            stories.append({
                                "topic_name": app_name, "url": ni.get("url"),
                                "news_angle": f"{app_name}: {title}",
                                "region": "Global & Multi-Regional",
                                "country": "Global",
                                "source": "steam",
                            })
                except Exception:
                    continue
        return stories

    async def fetch_console_rss(self) -> List[Dict[str, str]]:
        feeds = [
            ("https://blog.playstation.com/feed/", "PlayStation 5", "PS5"),
            ("https://news.xbox.com/en-us/feed/", "Xbox Series X|S", "Xbox"),
        ]
        stories: List[Dict[str, str]] = []
        async with httpx.AsyncClient(timeout=10.0, headers=_HEADERS, follow_redirects=True) as client:
            for url, topic, tag in feeds:
                try:
                    r = await client.get(url)
                    if r.status_code != 200:
                        continue
                    for it in _parse_rss_items(r.text, limit=8):
                        stories.append({
                            "topic_name": topic, "url": it["url"],
                            "news_angle": f"{tag}: {it['title']}",
                            "region": "Global & Multi-Regional",
                            "country": "Global",
                            "source": tag.lower(),
                        })
                except Exception:
                    continue
        return stories

    async def fetch_google_news_rss(self, topic_category: str) -> List[Dict[str, str]]:
        queries = GOOGLE_NEWS_QUERIES.get(topic_category, [topic_category])
        q = random.choice(queries) + " when:7d"
        encoded = urllib.parse.quote(q)
        is_india = topic_category == "Indian Gaming"
        gl = "IN" if is_india else "US"
        ceid = "IN:en" if is_india else "US:en"
        url = f"https://news.google.com/rss/search?q={encoded}&hl=en-{gl}&gl={gl}&ceid={ceid}"
        stories: List[Dict[str, str]] = []
        async with httpx.AsyncClient(timeout=10.0, headers=_HEADERS, follow_redirects=True) as client:
            try:
                r = await client.get(url)
                if r.status_code == 200:
                    for it in _parse_rss_items(r.text, limit=60):
                        stories.append({
                            "topic_name": topic_category,
                            "news_angle": it["title"], "url": it["url"],
                            "region": "South Asia" if is_india else "Global & Multi-Regional",
                            "country": "India" if is_india else "Global",
                            "source": "google_news_rss",
                        })
            except Exception:
                pass
        return stories

    async def fetch_gdelt_gaming(self, topic_category: str) -> List[Dict[str, str]]:
        q_map = {
            "Esports": "esports tournament gaming",
            "Indian Gaming": "India gaming esports BGMI",
            "Releases": "video game release PlayStation Xbox Steam",
            "Updates": "video game update patch Steam PlayStation Xbox",
        }
        query = urllib.parse.quote(q_map.get(topic_category, "PlayStation Xbox Steam gaming"))
        url = f"https://api.gdeltproject.org/api/v2/doc/doc?query={query}&mode=artlist&maxrecords=50&timespan=7d&format=json"
        stories: List[Dict[str, str]] = []
        async with httpx.AsyncClient(timeout=10.0, headers=_HEADERS, follow_redirects=True) as client:
            try:
                r = await client.get(url)
                if r.status_code == 200:
                    for art in (r.json().get("articles") or []):
                        title = (art.get("title") or "").strip()
                        if title:
                            stories.append({
                                "topic_name": topic_category,
                                "news_angle": title, "url": art.get("url"),
                                "region": "South Asia" if topic_category == "Indian Gaming" else "Global & Multi-Regional",
                                "country": "India" if topic_category == "Indian Gaming" else "Global",
                                "source": "gdelt",
                            })
            except Exception:
                pass
        return stories

    async def pick_fresh_gaming_story(
        self,
        topic_category: str = "Game News",
        existing_titles: Optional[Set[str]] = None,
        subcategory: Optional[str] = None,
    ) -> Optional[Dict[str, str]]:
        existing_lower = {t.lower().strip() for t in (existing_titles or set()) if t}
        pool: List[Dict[str, str]] = []

        if topic_category in ("Updates", "Releases", "Game News"):
            pool.extend(await self.fetch_steam_news(limit_apps=3))
        if topic_category in ("Game News", "Releases", "Updates"):
            pool.extend(await self.fetch_console_rss())
        pool.extend(await self.fetch_google_news_rss(subcategory or topic_category))

        filters = {
            "Releases": r"release|launch|coming to|out now|arrives|debut",
            "Updates": r"update|patch|hotfix|changelog|bug fix|buffs|nerfs",
            "Indian Gaming": r"\bindia[n]?\b|\bbgmi\b",
            "Esports": r"e-?sports|championship|tournament|playoffs|pro league|valorant masters",
        }
        def select(items):
            random.shuffle(items)
            for item in items:
                angle = (item.get("news_angle") or "").strip()
                if not angle or angle.lower() in existing_lower or not item.get("url"):
                    continue
                if subcategory and subcategory.casefold() not in angle.casefold():
                    continue
                if re.search(filters.get(topic_category, ""), angle, re.I):
                    return dict(item, category=topic_category)
            return None

        return select(pool) or select(await self.fetch_gdelt_gaming(topic_category))
