"""Small authenticated probes. Never return credentials or provider response bodies."""
import asyncio
import re
from datetime import datetime, timezone

import httpx
from dotenv import dotenv_values

from app.config import Settings
from app.services.image_service import ImageService


async def check_image_providers(client, s):
    """Verify API access without generating an image or returning private data."""
    async def rawg():
        response = await client.get("https://api.rawg.io/api/games",
                                    params={"key": s.RAWG_API_KEY.strip(), "page_size": 1})
        response.raise_for_status()
        return response.json()["results"]

    async def igdb():
        return await ImageService.igdb_games(client, s, "fields id; limit 1;", fresh=True)

    async def cloudflare():
        account = s.CLOUDFLARE_ACCOUNT_ID.strip()
        model = s.CLOUDFLARE_IMAGE_MODEL
        response = await client.get(
            f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/models/search",
            params={"name": model}, headers={"Authorization": "Bearer " + s.CLOUDFLARE_API_TOKEN.strip()})
        response.raise_for_status()
        data = response.json()
        if not data.get("success"):
            return "Check failed"
        return "Healthy" if any(row["name"] == model for row in data["result"]) else "Model unavailable"

    async def probe(fn, *credentials):
        if not all(value.strip() for value in credentials):
            return "Not set"
        try:
            result = await asyncio.wait_for(fn(), timeout=15)
            if fn is cloudflare:
                return result
            return "Healthy" if isinstance(result, list) and result and result[0].get("id") else "Unexpected reply"
        except httpx.HTTPStatusError as exc:
            code = exc.response.status_code
            return {401: "Access denied", 403: "Access denied", 402: "Payment required",
                    429: "Rate limited"}.get(code, "Unavailable" if code >= 500 else f"HTTP {code}")
        except (asyncio.TimeoutError, httpx.TimeoutException):
            return "Timed out"
        except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
            return "Check failed"

    checks = {
        "RAWG": probe(rawg, s.RAWG_API_KEY),
        "IGDB / Twitch": probe(igdb, s.IGDB_CLIENT_ID, s.IGDB_CLIENT_SECRET),
        "Cloudflare Workers AI (model access)": probe(cloudflare, s.CLOUDFLARE_ACCOUNT_ID, s.CLOUDFLARE_API_TOKEN),
    }
    return [{"name": name, "status": status}
            for name, status in zip(checks, await asyncio.gather(*checks.values()))]


async def check_providers():
    s = Settings()
    probes = []
    known = {"RAWG_API_KEY", "CLOUDFLARE_API_TOKEN"}

    def add(field, name, url, expected, *, auth="Bearer ", header="Authorization", body=None):
        known.add(field)
        key = getattr(s, field).strip()

        async def run():
            if not key or key == "nvapi-placeholder":
                return "Not set"
            try:
                response = await asyncio.wait_for(
                    client.request(
                        "POST" if body else "GET", url, headers={header: auth + key}, json=body
                    ), timeout=15,
                )
                code = response.status_code
                if code in (401, 403):
                    return "Access denied"
                if code == 429:
                    return "Rate limited"
                if code == 402:
                    return "Payment required"
                if code >= 500 or (code == 400 and "degraded" in response.text.lower()):
                    return "Unavailable"
                if not response.is_success:
                    return f"HTTP {code}"
                data = response.json()
                if not isinstance(data, dict) or data.get("error"):
                    return "Check failed"
                if expected == "choices":
                    choices = data.get("choices")
                    if not choices or not choices[0]["message"]["content"].strip():
                        return "Empty reply"
                elif not isinstance(data.get(expected), (dict, list)):
                    return "Unexpected reply"
                return "Healthy"
            except (asyncio.TimeoutError, httpx.TimeoutException):
                return "Timed out"
            except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
                return "Check failed"

        probes.append((name, run))

    def chat(field, provider, base, model, **options):
        add(field, f"{provider} · {model}", base.rstrip("/") + "/chat/completions", "choices",
            body={"model": model, "messages": [{"role": "user", "content": "Reply only OK"}],
                  "max_tokens": 256, **options})

    chat("NVIDIA_API_KEY", "NVIDIA", s.NVIDIA_BASE_URL, s.NVIDIA_MODEL_NAME)
    chat("GROQ_API_KEY", "Groq", "https://api.groq.com/openai/v1", "openai/gpt-oss-120b",
         reasoning_effort="low", include_reasoning=False)
    if s.NVIDIA_FALLBACK_MODEL and s.NVIDIA_FALLBACK_MODEL != s.NVIDIA_MODEL_NAME:
        options = ({"chat_template_kwargs": {"enable_thinking": False}}
                   if s.NVIDIA_FALLBACK_MODEL == "nvidia/nemotron-3.5-lightning-30b-a3b" else {})
        chat("NVIDIA_API_KEY", "NVIDIA backup", s.NVIDIA_BASE_URL, s.NVIDIA_FALLBACK_MODEL, **options)
    add("TAVILY_API_KEY", "Tavily", "https://api.tavily.com/usage", "key")
    add("API_TUBE_KEY", "APITube", s.API_TUBE_BASE_URL.rstrip("/") + "/news/everything?per_page=1",
        "results", header="X-API-Key", auth="")
    add("UNSPLASH_ACCESS_KEY", "Unsplash", "https://api.unsplash.com/search/photos?query=sport&per_page=1",
        "results", auth="Client-ID ")
    add("LECTO_API_KEY", "Lecto Translation", "https://api.lecto.ai/v1/translate/languages",
        "languages", header="X-API-Key", auth="")
    add("PEXELS_API_KEY", "Pexels", "https://api.pexels.com/v1/curated?per_page=1", "photos", auth="")

    async with httpx.AsyncClient(timeout=12) as client:
        statuses, images = await asyncio.gather(
            asyncio.gather(*(run() for _, run in probes)), check_image_providers(client, s))
    rows = [{"name": name, "status": status} for (name, _), status in zip(probes, statuses)]
    rows.extend(images)
    for field, value in dotenv_values(".env").items():
        if field not in known and re.fullmatch(r"[A-Z][A-Z0-9_]*_(?:API_KEY|ACCESS_KEY|API_TOKEN)", field):
            rows.append({"name": field, "status": "No check available" if value else "Not set"})
    return {"providers": rows, "checked_at": datetime.now(timezone.utc).isoformat()}
