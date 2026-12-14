"""
WorldGames AI - Multi-Source Research Service.
Integrates Wikipedia REST/Action API, Wikidata, and Tavily Search API to gather
authentic facts, rules, dimensions, equipment, and historical context.
"""

from datetime import date
import html
import re
from typing import Dict, List, Optional
import urllib.parse
import xml.etree.ElementTree as ET
import httpx
from app.config import get_settings
from app.services.apitube_service import APITubeNewsService
from app.services.espn_news_service import ESPNNewsService
from app.utils.logging import logger


class ResearchService:
    def __init__(self):
        self.settings = get_settings()

    async def fetch_wikipedia_summary(self, topic_name: str) -> Optional[Dict]:
        """Fetches extracts and page data from Wikipedia API."""
        url = "https://en.wikipedia.org/w/api.php"
        params = {
            "action": "query",
            "format": "json",
            "titles": topic_name,
            "prop": "extracts|pageprops|info",
            "exintro": "1",
            "explaintext": "1",
            "redirects": "1",
        }
        headers = {"User-Agent": "WorldGamesAI/1.0 (contact: info@worldgames.ai)"}

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(url, params=params, headers=headers)
                if resp.status_code == 200:
                    data = resp.json()
                    pages = data.get("query", {}).get("pages", {})
                    for page_id, page in pages.items():
                        if page_id != "-1":
                            return {
                                "title": page.get("title", topic_name),
                                "extract": page.get("extract", ""),
                                "page_id": page_id,
                                "source": "Wikipedia",
                            }
        except Exception as e:
            logger.warning(f"Wikipedia fetch error for '{topic_name}': {e}")
        return None

    async def fetch_tavily_research(
        self,
        topic_name: str,
        category: str,
        article_type: str = "PLAYBOOK",
        news_angle: Optional[str] = None,
    ) -> List[Dict]:
        """Queries Tavily Search API for rules (PLAYBOOK) or latest breaking news (NEWS)."""
        if not self.settings.TAVILY_API_KEY or self.settings.TAVILY_API_KEY.startswith("tvly-placeholder"):
            return []

        url = "https://api.tavily.com/search"
        current_year = date.today().year
        if article_type == "NEWS":
            query_text = f"{topic_name} {news_angle or 'latest breaking news results tournament'} {current_year}"
            payload = {
                "api_key": self.settings.TAVILY_API_KEY,
                "query": query_text,
                "topic": "news",
                "search_depth": self.settings.TAVILY_SEARCH_DEPTH,
                "include_answer": True,
                "max_results": 5,
            }
        else:
            payload = {
                "api_key": self.settings.TAVILY_API_KEY,
                "query": f"{topic_name} {category} official rules equipment field dimensions history tournaments",
                "search_depth": self.settings.TAVILY_SEARCH_DEPTH,
                "include_answer": True,
                "max_results": 5,
            }

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(url, json=payload)
                if resp.status_code == 200:
                    data = resp.json()
                    results = []
                    answer = data.get("answer")
                    if answer:
                        results.append({"title": f"{topic_name} Overview", "content": answer, "url": "tavily_answer"})
                    for r in data.get("results", []):
                        results.append({
                            "title": r.get("title", ""),
                            "content": r.get("content", ""),
                            "url": r.get("url", ""),
                        })
                    return results
        except Exception as e:
            logger.warning(f"Tavily search error for '{topic_name}': {e}")
        return []

    async def fetch_espn_news(self, topic_name: str, news_angle: Optional[str] = None) -> List[Dict]:
        """Queries ESPN live sports news API for Cricket and global sports headlines."""
        service = ESPNNewsService()
        query = (topic_name or "").strip() or "sports"
        items = await service.fetch_sports_news(query=query, limit=5)
        if not items and news_angle:
            # Try general sports feed or match keywords from news_angle
            items = await service.fetch_sports_news(query="sports", limit=5)
        elif not items:
            items = await service.fetch_sports_news(query="sports", limit=5)
        return [
            {
                "title": item.get("title", ""),
                "content": item.get("story_text") or item.get("description", ""),
                "url": item.get("url", ""),
                "published_at": item.get("published_at"),
                "source": item.get("source_name", "ESPN"),
            }
            for item in items
        ]

    async def fetch_apitube_news(self, topic_name: str, news_angle: Optional[str] = None) -> List[Dict]:
        """Queries APITube News API for recent live sports news matching the topic or general sports."""
        service = APITubeNewsService()
        query = (topic_name or "").strip() or "sports"
        items = await service.fetch_sports_news(query=query, limit=5)
        if not items:
            # Fallback to latest breaking global sports headlines if niche sport name had no exact title match
            items = await service.fetch_sports_news(query="sports", limit=5)
        return [
            {
                "title": item.get("title", ""),
                "content": item.get("description", ""),
                "url": item.get("url", ""),
                "published_at": item.get("published_at"),
                "source": item.get("source_name", "APITube"),
            }
            for item in items
        ]

    async def gather_full_research(
        self,
        topic_name: str,
        category: str,
        region: str,
        country: str,
        article_type: str = "PLAYBOOK",
        news_angle: Optional[str] = None,
    ) -> Dict:
        """Assembles research dossier from Wikipedia, Tavily, and (for NEWS) ESPN + APITube."""
        wiki_data = await self.fetch_wikipedia_summary(topic_name)
        tavily_data = await self.fetch_tavily_research(
            topic_name,
            category,
            article_type=article_type,
            news_angle=news_angle,
        )
        from app.services.gaming_news_service import GOOGLE_NEWS_QUERIES
        sports_news = article_type == "NEWS" and category not in GOOGLE_NEWS_QUERIES
        espn_data = await self.fetch_espn_news(topic_name, news_angle=news_angle) if sports_news else []
        apitube_data = await self.fetch_apitube_news(topic_name, news_angle=news_angle) if sports_news else []

        live_news = espn_data + apitube_data

        # Keyless live news & data sources (Google News RSS, GDELT, Steam Store)
        rss_query = f"{topic_name} {news_angle or category}".strip()
        google_rss = await self.fetch_google_news_rss(rss_query, limit=4)
        gdelt_news = await self.fetch_gdelt_news(rss_query, limit=4)
        steam_info = (
            await self.fetch_steam_game_info(topic_name)
            if ("esports" in (category or "").lower() or "digital" in (category or "").lower())
            else []
        )
        live_news = live_news + google_rss + gdelt_news
        combined_findings = live_news + steam_info + tavily_data

        dossier = {
            "topic_name": topic_name,
            "category": category,
            "origin_region": region,
            "origin_country": country,
            "wikipedia_summary": wiki_data.get("extract") if wiki_data else "",
            "search_findings": combined_findings,
            "espn_news": espn_data,
            "apitube_news": apitube_data,
            "live_news": live_news,
            "citations": [
                r.get("url")
                for r in combined_findings
                if r.get("url") and r.get("url") != "tavily_answer"
            ],
        }
        if wiki_data and wiki_data.get("extract") and wiki_data.get("page_id"):
            dossier["citations"].append(f"https://en.wikipedia.org/?curid={wiki_data['page_id']}")
        return dossier

    async def fetch_google_news_rss(self, query: str, limit: int = 4) -> List[Dict]:
        """Keyless news lookup via Google News RSS."""
        items: List[Dict] = []
        try:
            q_enc = urllib.parse.quote_plus(query[:140])
            rss_url = f"https://news.google.com/rss/search?q={q_enc}&hl=en-US&gl=US&ceid=US:en"
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(rss_url)
                if resp.status_code == 200 and resp.text:
                    root = ET.fromstring(resp.text)
                    for el in root.findall("./channel/item")[:limit]:
                        title = html.unescape((el.findtext("title") or "").strip())
                        link = (el.findtext("link") or "").strip()
                        desc = re.sub(r"<[^>]+>", " ", html.unescape(el.findtext("description") or "")).strip()
                        if title:
                            items.append({
                                "title": title[:220],
                                "url": link,
                                "content": (desc or title)[:400],
                                "source": "Google News RSS",
                            })
        except Exception as exc:
            logger.debug(f"Google News RSS lookup note: {exc}")
        return items

    async def fetch_gdelt_news(self, query: str, limit: int = 4) -> List[Dict]:
        """Keyless global news lookup via GDELT Project 2.0 Doc API."""
        items: List[Dict] = []
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(
                    "https://api.gdeltproject.org/api/v2/doc/doc",
                    params={"query": query[:140], "mode": "artlist", "format": "json", "maxrecords": limit, "sourcelang": "eng"},
                )
                if resp.status_code == 200:
                    for art in resp.json().get("articles", [])[:limit]:
                        title = (art.get("title") or "").strip()
                        if title:
                            items.append({
                                "title": title[:220],
                                "url": (art.get("url") or "").strip(),
                                "content": f"{title} ({art.get('domain', 'GDELT')})",
                                "source": art.get("domain") or "GDELT",
                            })
        except Exception as exc:
            logger.debug(f"GDELT lookup note: {exc}")
        return items

    async def fetch_steam_game_info(self, topic_name: str) -> List[Dict]:
        """Keyless PC/Esports metadata lookup via Steam Store Search API."""
        items: List[Dict] = []
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.get(
                    "https://store.steampowered.com/api/storesearch/",
                    params={"term": topic_name[:80], "l": "english", "cc": "us"},
                )
                if resp.status_code == 200:
                    for g in resp.json().get("items", [])[:2]:
                        app_id = g.get("id")
                        name = g.get("name", topic_name)
                        if app_id:
                            items.append({
                                "title": f"{name} — Steam Store Record",
                                "url": f"https://store.steampowered.com/app/{app_id}/",
                                "content": f"Steam App ID {app_id}: {name} (Metacritic: {g.get('metascore') or 'N/A'})",
                                "source": "Steam Store API",
                            })
        except Exception as exc:
            logger.debug(f"Steam info lookup note: {exc}")
        return items
