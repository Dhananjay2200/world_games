"""
IndexNow pinging helper for instant Bing/Yandex URL submission on publish.
Only active when INDEXNOW_KEY is configured in environment variables.
"""

import logging
import os
import threading
import urllib.request
import json

logger = logging.getLogger(__name__)


def get_indexnow_key() -> str:
    return (os.getenv("INDEXNOW_KEY", "") or "").strip()


def ping_indexnow(article_url: str, site_url: str = "") -> None:
    key = get_indexnow_key()
    if not key or not article_url:
        return

    def _send():
        try:
            host = site_url.replace("https://", "").replace("http://", "").split("/")[0]
            if not host:
                host = article_url.replace("https://", "").replace("http://", "").split("/")[0]
            payload = json.dumps({
                "host": host,
                "key": key,
                "keyLocation": f"https://{host}/{key}.txt",
                "urlList": [article_url],
            }).encode("utf-8")
            req = urllib.request.Request(
                "https://api.indexnow.org/indexnow",
                data=payload,
                headers={"Content-Type": "application/json; charset=utf-8"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=8) as resp:
                logger.info(f"[IndexNow] Submitted {article_url} -> HTTP {resp.status}")
        except Exception as exc:
            logger.debug(f"[IndexNow] Ping skipped/failed for {article_url}: {exc}")

    threading.Thread(target=_send, daemon=True).start()
