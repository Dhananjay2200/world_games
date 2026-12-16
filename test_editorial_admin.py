"""Admin regressions. All writes use the per-test in-memory database."""
from unittest import TestCase
from unittest.mock import patch
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.routes import admin_ops, editorial, articles
from app.api.routes.auth import create_access_token
from app.database.session import Base, get_db
from app.main import app
from app.services.publisher_service import PublisherService
from app.services.cache_service import cache_service


class EditorialTests(TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
        Base.metadata.create_all(engine)
        self.addCleanup(engine.dispose)
        self.session = sessionmaker(engine)
        for module in (admin_ops, editorial, articles):
            self.enterContext(patch.object(module, "SessionLocal", self.session))
        self.enterContext(patch.multiple(admin_ops, engine=engine, _TABLES_READY=False))

        def database():
            with self.session() as db:
                yield db

        self.enterContext(patch.dict(app.dependency_overrides, {get_db: database}))
        self.client = TestClient(app, base_url="https://admin.worldgame.in")
        self.client.headers["Authorization"] = "Bearer " + create_access_token({"role": "admin", "sub": "test", "mfa": True, "method": "email_otp"})
        self.root = "/api/v1/admin-ops/"
        self.url = self.root + "inventory"
        self.addCleanup(cache_service.invalidate)
        with self.session() as db:
            for n, mode in enumerate(["draft", "buffer", "publish", "buffer"]):
                PublisherService(db).save_and_publish_article(
                    {"name": f"Sport {n}", "category": "Test", "origin_region": "Global"},
                    {"title": f"Story {n}", "content": "Article body"}, {"slug": f"story-{n}"}, {},
                    {"passed": n < 2}, publish_mode=mode)

    def test_daily_rotation_and_retries(self):
        from app.services.topic_cycles import get_topic_cycle_stats, pick_next_round_robin_topic
        from app.database.models import GameArticle
        from datetime import datetime
        with self.session() as db:
            stats = get_topic_cycle_stats(db)
            self.assertEqual([t["target_today"] for t in stats["topics"]], [23]*2 + [22]*7)
            missed = pick_next_round_robin_topic(db)
            for i in range(200):
                topic = pick_next_round_robin_topic(db)
                self.assertEqual(topic["written_today"], i//9)
                if i == 8:
                    self.assertEqual(missed["key"], topic["key"])
                db.add(GameArticle(topic_id=1, category=topic["name"], status="PUBLISHED",
                                   title="Test", slug=f"rotation-{i}", content="Text",
                                   meta_description="", summary="", origin_region="Global",
                                   origin_country="Global", published_at=datetime.utcnow()))
                db.commit()
            self.assertIsNone(pick_next_round_robin_topic(db))
            self.assertEqual(get_topic_cycle_stats(db)["completed_cycles"], 23)

    def test_extra_slots_rotate_over_nine_days(self):
        from app.services.topic_cycles import get_topic_cycle_stats
        from datetime import datetime, timedelta
        from collections import Counter
        counts = Counter()
        with self.session() as db:
            for i in range(9):
                start = datetime(2026, 1, 1, 18, 30) + timedelta(days=i)
                with patch("app.services.topic_cycles._ist_today_start_utc", return_value=start):
                    stats = get_topic_cycle_stats(db)
                    counts.update({t["key"]: t["target_today"] for t in stats["topics"]})
        self.assertEqual(set(counts.values()), {200})

    def test_category_tree_migration_and_filters(self):
        from app.services.topic_cycles import migrate_categories
        from app.database.models import GameArticle
        with self.session() as db:
            for i, (old, title) in enumerate([
                    ("Cricket", "Old match"), ("Field & Team Ball Sports", "Football results"),
                    ("Combat Sports & Martial Arts", "Judo final"), ("Team Sports", "Weekend roundup")]):
                row = db.get(GameArticle, i + 1)
                row.status, row.category, row.title = "PUBLISHED", old, title
            db.commit()
            migrate_categories(db)
            migrate_categories(db)
            rows, total = PublisherService(db).get_public_feed(category="Team Sports")
            self.assertEqual(total, 3)
            self.assertEqual({r.subcategory for r in rows}, {"Cricket", "Football", None})
            self.assertEqual(db.get(GameArticle, 3).subcategory, "Judo")
            self.assertEqual(db.get(GameArticle, 3).slug, "story-2")
            self.assertEqual(PublisherService(db).get_public_feed(
                category="Team Sports", subcategory="Football")[1], 1)
        items = self.client.get(self.url).json()["categories"]
        team = next(c for c in items if c["name"] == "Team Sports")
        team["name"] = "Ball Sports"
        team["children"][0]["name"] = "Test Cricket"
        team["children"][1]["enabled"] = False
        self.assertEqual(self.client.put(self.root+"categories", json=items).status_code, 200)
        tax = self.client.get("/api/v1/topics/taxonomy").json()
        self.assertNotIn("Team Sports", tax["categories"])
        self.assertNotIn("Football", tax["subcategories"]["Ball Sports"])
        with self.session() as db:
            self.assertEqual(db.get(GameArticle, 1).subcategory, "Test Cricket")
            self.assertEqual(db.get(GameArticle, 1).category, "Ball Sports")
        team["mergeFrom"] = ["Combat Sports"]
        items = [c for c in items if c["name"] != "Combat Sports"]
        self.assertEqual(self.client.put(self.root+"categories", json=items).status_code, 200)
        with self.session() as db:
            self.assertEqual(PublisherService(db).get_public_feed(category="Ball Sports")[1], 4)

    def test_disabled_children_and_public_feed_cache(self):
        from app.services.topic_cycles import get_topic_cycle_stats
        from app.database.models import GameArticle
        items = self.client.get(self.url).json()["categories"]
        team = next(c for c in items if c["name"] == "Team Sports")
        for child in team["children"]:
            child["enabled"] = False
        self.assertEqual(self.client.put(self.root+"categories", json=items).status_code, 400)
        team["children"][0]["enabled"] = True
        self.assertEqual(self.client.put(self.root+"categories", json=items).status_code, 200)
        with self.session() as db:
            for i, name in enumerate(["Cricket", "Football"], 1):
                row = db.get(GameArticle, i)
                row.category, row.subcategory, row.status = "Team Sports", name, "PUBLISHED"
            db.commit()
            t = next(t for t in get_topic_cycle_stats(db)["topics"] if t["name"] == "Team Sports")
            self.assertEqual(t["subcategory"], "Cricket")
            self.assertEqual(len(t["children"]), 1)
        for child, expected in [("", 2), ("Cricket", 1), ("Judo", 0)]:
            response = self.client.get("/api/v1/articles", params={"category": "Team Sports", "subcategory": child})
            self.assertEqual(response.json()["total"], expected)

    def test_scheduled_child_persists_on_article(self):
        import asyncio
        from unittest.mock import AsyncMock
        from app.graph import nodes
        from app.database.models import GameArticle
        self.enterContext(patch.object(nodes, "SessionLocal", self.session))
        discover = self.enterContext(patch.object(nodes.DiscoveryService, "discover_new_game", new=AsyncMock(
            return_value={"name": "Cricket: Fielding", "category": "Team Sports", "origin_region": "Global"})))
        result = asyncio.run(nodes.discover_node({"target_genre": "Team Sports", "subcategory": "Cricket"}))
        self.assertEqual(discover.await_args.kwargs["subcategory"], "Cricket")
        saved = asyncio.run(nodes.publisher_node({
            "topic": result["topic"], "article": {"title": "Cricket", "content": "Body"},
            "evaluation": {"passed": True}, "image": {}, "seo": {"slug": "cricket-fielding"},
            "publish_mode": "draft"}))
        with self.session() as db:
            self.assertEqual(db.get(GameArticle, saved["published_article_id"]).subcategory, "Cricket")

    def test_nested_rotation_across_sessions(self):
        from app.services.topic_cycles import pick_next_round_robin_topic, SPORTS
        from app.database.models import GameArticle
        from datetime import datetime
        items = self.client.get(self.url).json()["categories"]
        for c in items:
            c["inCycle"] = c["name"] in ("Team Sports", "Combat Sports")
        self.assertEqual(self.client.put(self.root+"categories", json=items).status_code, 200)
        seen = {}
        for i in range(20):
            with self.session() as db:
                t = pick_next_round_robin_topic(db, 20)
                seen.setdefault(t["name"], []).append(t["subcategory"])
                db.add(GameArticle(topic_id=1, category=t["name"], subcategory=t["subcategory"],
                    title="Test", slug=f"nested-{i}", content="Text", status="PUBLISHED",
                    meta_description="", summary="", origin_region="Global",
                    origin_country="Global", published_at=datetime.utcnow()))
                db.commit()
        for name in ("Team Sports", "Combat Sports"):
            self.assertEqual(seen[name], SPORTS[name] * 2)
        with self.session() as db:
            self.assertIsNone(pick_next_round_robin_topic(db, 20))

    def test_release_feed_falls_back_after_filtering(self):
        import asyncio
        from unittest.mock import AsyncMock
        from app.services.gaming_news_service import GamingNewsService
        service = GamingNewsService()
        service.fetch_steam_news = AsyncMock(return_value=[])
        service.fetch_console_rss = AsyncMock(return_value=[])
        service.fetch_google_news_rss = AsyncMock(return_value=[
            {"news_angle": "Old release", "url": "https://example.org/old"},
            {"news_angle": "Balance patch", "url": "https://example.org/patch"},
        ] * 4)
        service.fetch_gdelt_gaming = AsyncMock(return_value=[
            {"news_angle": "Game launch", "url": "https://example.org/game"},
        ])
        item = asyncio.run(service.pick_fresh_gaming_story("Releases", {"Old release"}))
        self.assertEqual(item["news_angle"], "Game launch")
        self.assertEqual(item["category"], "Releases")

    def test_category_rotation(self):
        from app.services.topic_cycles import get_topic_cycle_stats
        items = self.client.get(self.url).json()["categories"]
        for c in items:
            c["inCycle"] = False
        self.assertEqual(self.client.put(self.root+"categories", json=items).status_code, 400)
        items[0]["inCycle"] = items[1]["inCycle"] = True
        self.assertEqual(self.client.put(self.root+"categories", json=items).status_code, 200)
        with self.session() as db:
            stats = get_topic_cycle_stats(db)
            self.assertEqual([t["target_today"] for t in stats["topics"]], [100,100])
            self.assertEqual(stats["next_topic"], items[0]["name"])

    def test_four_layer_audit(self):
        from datetime import datetime, timedelta
        from app.database.models import GameArticle, ArticleResearch
        from app.graph.nodes import _reject_story
        url = self.root + "dedup-report"
        self.assertEqual(self.client.get(url).json()["comparisons"], 0)
        with self.session() as db:
            for i in (1, 2):
                item = db.get(GameArticle, i)
                item.status = "PUBLISHED"
                item.published_at = datetime.utcnow() - timedelta(days=2-i)
                item.topic_id = 1
                item.content = "one two three four five six " + str(i)
                item.title = "The new game rules"
                db.add(ArticleResearch(article_id=i, citations='["https://example.org/news?utm_id=%d"]' % i))
            db.commit()
            _reject_story(db)
        result = self.client.get(url).json()
        self.assertEqual(result["matches"], dict(L1=1, L2=1, L3=1, L4=1))
        self.assertEqual(result["story_drops"], 1)
        self.assertEqual(result["samples"][0]["body"], 0.5)
        self.assertEqual(result["flagged"][0]["ids"], [2, 1])
        self.assertEqual(self.client.get(url+"?day=2000-01-01").json()["published"], 0)
        self.client.headers.pop("Authorization")
        self.assertEqual(self.client.get(url).status_code, 401)

    def test_owner_managed_sign_in(self):
        from app.api.routes import auth
        import time
        from secrets import token_urlsafe
        password = token_urlsafe()
        config = auth.get_settings().model_copy(update={
            "ADMIN_USERNAME": "boss", "ADMIN_PASSWORD": password,
            "ADMIN_EMAIL": "boss@example.org"})
        self.enterContext(patch.object(auth, "SessionLocal", self.session))
        self.enterContext(patch.object(auth, "Settings", return_value=config))
        self.enterContext(patch.object(auth, "get_settings", return_value=config))
        self.enterContext(patch.object(admin_ops, "get_settings", return_value=config))
        self.enterContext(patch.object(auth, "_mem_lockouts", {}))

        def login(username, pwd, code=""):
            return self.client.post("/api/v1/auth/login", json=dict(username=username, password=pwd, code=code))

        def headers(result):
            self.assertEqual(result.status_code, 200)
            return {"Authorization": "Bearer " + result.json()["token"]}

        mail = self.enterContext(patch.object(auth, "_send_otp_email"))
        def issue(user, address):
            response = login(user, password)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), {"status":"otp_required","masked_email":auth._mask_email(address)})
            self.assertNotIn(address, response.text)
            self.assertEqual(mail.call_args.args[0], address)
            return mail.call_args.args[1]
        owner_code = issue("boss", "boss@example.org")
        self.assertEqual(login("boss", password).status_code, 429)
        self.client.headers.update(headers(login("boss", password, owner_code)))
        self.assertEqual(login("boss", password, owner_code).status_code, 401)
        users = self.root + "users"
        invite = users + "/invite"
        data = dict(username="author", email="member@example.org", role="Editor")
        self.assertEqual(self.client.post(invite, json=dict(data, username="BOSS")).status_code, 409)
        response = self.client.post(invite, json=data)
        self.assertEqual(response.status_code, 200)
        member = users + "/" + str(response.json()["user"]["id"])
        self.assertEqual(self.client.post(invite, json=dict(data, username="Author", email="x@example.org")).status_code, 409)
        code = issue("author", "member@example.org")
        self.assertEqual(login("author", password, "bad").status_code, 401)
        editor = headers(login("Author", password, code))
        self.assertEqual(self.client.get(self.url, headers=editor).status_code, 200)
        owner_url = users + "/owner/email"
        change = {"email": "New.Owner@example.org"}
        self.assertEqual(self.client.patch(owner_url, json=change, headers=editor).status_code, 403)
        self.assertEqual(self.client.patch(owner_url, json={"email":"invalid"}).status_code, 400)
        self.assertEqual(self.client.patch(owner_url, json={"email":data["email"]}).status_code, 409)
        self.assertEqual(self.client.patch(owner_url, json=change).status_code, 200)
        owner = self.client.get(users).json()["users"][0]
        self.assertTrue(owner["can_edit_email"])
        self.assertEqual(owner["email"], "new.owner@example.org")
        issue("boss", "new.owner@example.org")
        self.assertEqual(self.client.get(self.root+"server-usage", headers=editor).status_code, 403)
        self.assertEqual(self.client.get(users, headers=editor).status_code, 403)
        self.assertEqual(self.client.get(self.root+"settings", headers=editor).status_code, 403)
        self.assertEqual(self.client.delete(member, headers=editor).status_code, 403)
        self.assertEqual(self.client.patch(member+"/username", json={"username":"writer"}).status_code, 200)
        self.assertEqual(self.client.get(self.url, headers=editor).status_code, 401)
        self.assertEqual(login("author", password).status_code, 401)
        now = int(time.time())
        with patch.object(auth.time, "time", return_value=now+30):
            editor = headers(login("writer", password, issue("writer", "member@example.org")))
        self.assertEqual(self.client.patch(member+"/role", json={"role":"Viewer"}).status_code, 200)
        self.assertEqual(self.client.get(self.url, headers=editor).status_code, 401)
        with patch.object(auth.time, "time", return_value=now+60):
            viewer = headers(login("writer", password, issue("writer", "member@example.org")))
        self.assertEqual(self.client.get(self.url, headers=viewer).status_code, 200)
        self.assertEqual(self.client.put(self.root+"categories", json=[], headers=viewer).status_code, 403)
        self.assertNotIn(password, self.client.get(users).text)
        self.assertEqual(self.client.delete(member).status_code, 200)
        self.assertEqual(self.client.get(self.url, headers=viewer).status_code, 401)

    def test_server_usage(self):
        url = self.root + "server-usage"
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store", response.headers["cache-control"])
        for key in ("cpu", "ram", "disk"):
            self.assertTrue(0 <= response.json()[key]["percent"] <= 100)
        self.client.headers.pop("Authorization")
        self.assertEqual(self.client.get(url).status_code, 401)

    def test_lecto_translation_targets_cache_and_cap(self):
        from app.services import translation
        from app.database.models import GameArticle
        self.enterContext(patch.object(translation, "SessionLocal", self.session))
        self.enterContext(patch.object(translation, "_lecto_cache", None))
        config = self.enterContext(patch.object(translation, "get_settings")).return_value
        config.LECTO_API_KEY = "test-key"
        config.LECTO_CHARACTER_LIMIT = 19
        config.GOOGLE_TRANSLATE_API_KEY = "unused"
        client = self.enterContext(patch.object(translation.httpx, "Client")).return_value.__enter__.return_value
        client.get.return_value.json.return_value = {"languages": [
            {"language_code": code, "support_target": code != "te"} for code in translation.LANGUAGES]}
        client.post.return_value.json.return_value = {
            "translations": [{"to": "gu", "translated": ["Title GU", "Content GU"]}]}
        with self.session() as db:
            db.get(GameArticle, 1).status = "PUBLISHED"
            db.commit()
        path = "/api/v1/articles/id/1/translation/"
        self.assertEqual(self.client.post(path+"te").status_code, 422)
        client.post.assert_not_called()
        for _ in range(2):
            result = self.client.post(path+"gu")
            self.assertEqual(result.json(), {"title":"Title GU", "content":"Content GU"})
        self.assertEqual(self.client.post(path+"hi").status_code, 429)
        client.get.assert_called_once_with("https://api.lecto.ai/v1/translate/languages",
                                           headers={"X-API-Key": "test-key"})
        client.post.assert_called_once_with("https://api.lecto.ai/v1/translate/text",
            headers={"X-API-Key":"test-key"},
            json={"texts":["Story 0","Article body"], "from":"en", "to":["gu"]})

    def test_lecto_supported_languages_and_markdown(self):
        from app.services import translation
        self.enterContext(patch.object(translation, "_lecto_cache", None))
        self.enterContext(patch.object(translation, "_reserve"))
        client = self.enterContext(patch.object(translation.httpx, "Client")).return_value.__enter__.return_value
        codes = "hi gu mr bn ta kn ml pa ur es fr de ar".split()
        client.get.return_value.json.return_value = {"languages": [{"language_code": c} for c in codes]}
        for code in codes:
            client.post.return_value.json.return_value = {
                "translations":[{"to":code, "translated":["Translated", "Link"]}]}
            result = translation._generate("test", code, {"content":"## Hello\n[read](https://example.org)"}, lecto=True)
            self.assertEqual(result["content"], "## Translated\n[Link](https://example.org)")
        self.assertEqual(client.post.call_count, 13)

    def test_public_translation(self):
        from app.services import translation
        from app.database.models import GameArticle
        self.client.headers.pop("Authorization")
        self.enterContext(patch.object(translation, "get_settings",
            return_value=translation.get_settings().model_copy(update={"LECTO_API_KEY": ""})))
        path = "/api/v1/articles/id/1/translation/"
        cards = "/api/v1/articles/translations/gu?ids=1"
        with patch.object(translation, "SessionLocal", self.session), patch.object(
            translation, "_generate", side_effect=lambda api_key, lang, fields:
                {key: lang + value for key, value in fields.items()}
        ) as generate:
            self.assertEqual(self.client.post(path+"en").status_code, 400)
            self.assertEqual(self.client.post(path+"gu").status_code, 404)
            with self.session() as db:
                db.get(GameArticle, 1).status = "PUBLISHED"
                db.commit()
            self.assertEqual(self.client.get(cards).json(), {})
            generate.assert_not_called()
            for lang in translation.LANGUAGES:
                article = self.client.post(path+lang).json()
                self.assertEqual(article["title"], lang+"Story 0")
                self.assertEqual(article["content"], lang+"Article body")
            self.assertEqual(self.client.get(cards).json(), {"1": {"title":"guStory 0"}})
            self.client.post(path+"gu")
            self.assertEqual(generate.call_count, 14)
            with self.session() as db:
                row = db.get(GameArticle, 1)
                self.assertEqual(row.content, "Article body")
                row.title = "New title"
                db.commit()
            self.assertEqual(self.client.get(cards).json(), {})
            self.assertEqual(self.client.post(path+"gu").json()["title"], "guNew title")
            self.assertEqual(generate.call_count, 15)
            self.assertEqual(set(generate.call_args.args[2]), {"title"})

    def test_translation_budget_and_markdown(self):
        from app.services import translation
        from fastapi import HTTPException
        with patch.object(translation, "SessionLocal", self.session), patch.object(
            translation, "get_settings"
        ) as settings, patch.object(translation.httpx, "Client") as client:
            settings.return_value.GOOGLE_TRANSLATE_MONTHLY_CHARS = 9
            post = client.return_value.__enter__.return_value.post
            post.return_value.json.return_value = {"data":{"translations":[
                {"translatedText":"Hola"}, {"translatedText":"leer"}]}}
            result = translation._generate("test", "es", {"content":"## Hello\n[read](https://example.org)"})
            self.assertEqual(result["content"], "## Hola\n[leer](https://example.org)")
            self.assertEqual(post.call_args.kwargs["json"]["q"], ["Hello", "read"])
            with self.assertRaises(HTTPException) as exc:
                translation._generate("test", "es", {"title":"Another"})
            self.assertEqual(exc.exception.status_code, 429)
            self.assertEqual(post.call_count, 1)

    def test_inventory_and_preview(self):
        result = self.client.get(self.url).json()
        self.assertEqual([a["status"] for a in result["articles"]], ["IN_REVIEW", "IN_REVIEW", "READY", "DRAFT"])
        self.assertEqual((result["passed"], result["failed"]), (2, 2))
        self.assertNotIn("content", result["articles"][0])
        self.assertEqual(self.client.get(self.url + "/1").json()["content"], "Article body")
        self.assertEqual(self.client.get("/api/v1/articles/slug/story-0").status_code, 404)
        self.assertEqual(self.client.get("/api/v1/articles/id/1").status_code, 404)
        with patch.object(editorial.ImageService, "get_permitted_image", return_value={}):
            self.assertEqual(self.client.post(self.url + "/1/image").status_code, 409)

    def test_access(self):
        for path in [self.url, self.url + "/1", "/api/v1/publish/review-queue"]:
            self.assertEqual(TestClient(app).get(path).status_code, 401)
        self.client.headers["Authorization"] = "Bearer " + create_access_token({"role": "READER", "sub": "test"})
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_editorial_actions(self):
        def act(action, ids):
            return self.client.post(self.url, json={"action": action, "ids": ids}).status_code
        self.assertEqual(act("reject", [3, 1]), 409)
        self.assertEqual(act("reject", [3]), 200)
        self.assertEqual(act("pin", [1]), 400)
        self.assertEqual(self.client.post("/api/v1/publish/batch", json={"article_ids": [1, 2]}).json()["published_count"], 2)
        self.assertEqual(act("pin", [1]), 200)
        with self.session() as db:
            rows, total = PublisherService(db).get_public_feed()
            self.assertEqual((total, rows[0].id), (2, 1))
        self.assertEqual(act("archive", [1]), 200)
        self.assertEqual(self.client.get("/api/v1/articles/id/1").status_code, 404)
        self.assertEqual(self.client.delete("/api/v1/publish/1").status_code, 200)
        self.assertEqual(len(self.client.get(self.url).json()["articles"]), 3)

    def test_menu(self):
        items = self.client.get(self.url).json()["categories"]
        items[0]["showInMenu"] = False
        self.assertEqual(self.client.put(self.root+"categories", json=items).status_code, 200)
        self.assertNotIn(items[0]["name"], self.client.get("/api/v1/topics/taxonomy").json()["categories"])
        self.assertEqual(self.client.put(self.root+"categories", json=items*2).status_code, 400)

    def test_all_default_categories_share_publishing_target(self):
        import json
        from app.services.topic_cycles import get_topic_cycle_stats, publishing_categories
        from app.database.models import SystemSetting

        with self.session() as db:
            rows = publishing_categories(db)
            self.assertEqual(len(rows), 18)
            for row in rows:
                row["inCycle"] = True
            db.merge(SystemSetting(key="editorial_categories", value=json.dumps(rows)))
            db.flush()
            for limit in (200, 216):
                topics = get_topic_cycle_stats(db, daily_limit=limit)["topics"]
                self.assertEqual({t["name"] for t in topics}, {r["name"] for r in rows})
                targets = [t["target_today"] for t in topics]
                self.assertEqual(sum(targets), limit)
                self.assertLessEqual(max(targets) - min(targets), 1)

    def test_publish_disabled_header_without_changing_other_slots(self):
        url = self.root + "settings"
        photo = "https://picsum.photos/200/300"
        before = {"headerSlot": False, "headerImageUrl": photo,
                  "footerSlot": True, "footerImageUrl": "/brand/logo-light.svg"}
        self.assertEqual(self.client.put(url, json={"ads": before}).status_code, 200)
        update = {"headerSlot": True, "headerImageUrl": photo, "headerTargetUrl": ""}
        self.assertEqual(self.client.put(url, json={"settings": {"ads": update}}).status_code, 200)
        public = self.client.get(self.root + "public/site-config")
        self.assertEqual(public.headers["cache-control"], "no-store")
        for key, value in {**before, **update}.items():
            self.assertEqual(public.json()["ads"][key], value)

    def test_platform_tabs(self):
        url = self.root + "settings"
        sample = {
            "general": {"socialX": "https://x.com/example"},
            "publishing": {"dailyTarget": 240, "cadenceMinutes": 5},
            "hero": {"halfLifeHours": 8, "maxHeroHours": 24, "showLiveStrip": False},
            "languages": {"limitMenu": True, "enabledLanguages": ["en", "hi", "gu"]},
            "integrations": {"ga4Id": "G-TEST1234"},
            "notifications": {"recipientEmails": "qa@example.com", "failureThreshold": 2},
            "ads": {"headerSlot": True, "headerImageUrl": "/brand/logo-light.svg"},
        }
        for name, values in sample.items():
            result = self.client.put(url, json={"settings": {name: values}})
            self.assertEqual(result.status_code, 200, name)
        saved = self.client.get(url).json()["settings"]
        for name, values in sample.items():
            for key, value in values.items():
                self.assertEqual(saved[name][key], value)
        public = self.client.get(self.root + "public/site-config").json()
        self.assertEqual(public["social"]["x"], sample["general"]["socialX"])
        self.assertEqual(public["enabledLanguages"], ["en", "hi", "gu"])
        self.assertEqual(public["ga4Id"], "G-TEST1234")
        self.assertTrue(public["ads"]["headerSlot"])
        self.assertNotIn("notifications", public)
        with self.session() as db:
            self.assertEqual(db.query(admin_ops.AutomationState).one().daily_limit, 240)
        for bad in [{"publishing":{"dailyTarget":199}}, {"publishing":{"cadenceMinutes":1.5}},
                    {"hero":{"halfLifeHours":0}}, {"languages":{"enabledLanguages":["xx"]}},
                    {"integrations":{"ga4Id":"wrong"}}, {"notifications":{"recipientEmails":"wrong"}},
                    {"general":{"socialX":123}}, {"ads":{"headerSlot":"false"}}]:
            self.assertEqual(self.client.put(url, json=bad).status_code, 400, bad)
        self.assertEqual(self.client.get(url).json()["settings"], saved)

    def test_save_reload_and_invalid_cadence(self):
        url = self.root + "settings"
        settings = self.client.get(url).json()["settings"]
        settings["publishing"]["cadenceMinutes"] = "12"
        self.assertEqual(self.client.put(url, json={"settings":settings}).status_code, 200)
        saved = self.client.get(url).json()
        self.assertTrue(saved["updated_at"])
        self.assertEqual(saved["settings"]["publishing"]["cadenceMinutes"], 12)
        settings["publishing"]["cadenceMinutes"] = "0"
        self.assertEqual(self.client.put(url, json=settings).status_code, 400)
        with self.session() as db:
            self.assertEqual(db.query(admin_ops.AutomationState).one().interval_seconds, 720)

    def test_generate_news_draft_and_repeat(self):
        from app.graph import nodes
        from app.database.models import GameArticle
        self.enterContext(patch.object(nodes, "SessionLocal", self.session))
        research = self.enterContext(patch.object(nodes.ResearchService, "gather_full_research", return_value={}))
        self.enterContext(patch.object(nodes.WriterService, "generate_game_article", return_value={
            "title": "Chess tournament schedule", "summary": "Schedule", "content": "Sample body"}))
        self.enterContext(patch.object(nodes.SEOService, "generate_seo_metadata", return_value={"slug":"generic"}))
        self.enterContext(patch.object(nodes.ImageService, "get_permitted_image", return_value={}))
        self.enterContext(patch.object(nodes.EvaluatorService, "evaluate_article",
                                      return_value={"passed": True, "overall_score": 9}))
        payload = {"name": "Game News", "category": "Game News", "article_type": "NEWS",
                   "mode": "draft", "news_angle": "Report the latest official FIDE World Chess Championship schedule"}
        def run():
            response = self.client.post("/api/v1/workflow/run", json=payload)
            self.assertEqual(response.status_code, 200, response.text)
            return response.json()["workflow_result"]
        result = run()
        self.assertEqual(result["status"], "DRAFT")
        with self.session() as db:
            article = db.get(GameArticle, result["published_article_id"])
            self.assertEqual(article.category, "Game News")
            self.assertIsNone(article.published_at)
            self.assertIn("fide-world-chess", article.slug)
        self.assertEqual(run()["status"], "DUPLICATE_REJECTED")
        self.assertEqual(research.await_count, 1)
        payload["news_angle"] += " and qualifying rules"
        self.assertEqual(run()["status"], "DRAFT")

    def test_background_generation(self):
        from app.api.routes import workflow
        from app.database.models import GenerationJob
        self.enterContext(patch.object(workflow, "SessionLocal", self.session))
        url = "/api/v1/workflow/jobs"
        payload = {"name": "Chess", "mode": "draft"}
        with patch.object(workflow, "_generate") as task:
            first = self.client.post(url, json=payload)
            self.assertEqual(first.status_code, 202)
            job = first.json()["job_id"]
            self.assertEqual(self.client.post(url, json=payload).json()["job_id"], job)
            self.assertEqual(task.await_count, 1)
            self.assertEqual(self.client.get(url + "/" + job).json()["status"], "running")
            with self.session() as db:
                db.get(GenerationJob, job).owner = "different-admin"
                db.commit()
            self.assertEqual(self.client.get(url + "/" + job).status_code, 404)
        with patch.object(workflow, "run_single_game_workflow", return_value={
                "status": "DRAFT", "published_article_id": 42, "article": {"title": "Test"}}) as run:
            job = self.client.post(url, json=dict(payload, name="Go")).json()["job_id"]
            status = self.client.get(url + "/" + job)
            self.assertEqual(status.json()["workflow_result"]["published_article_id"], 42)
            self.assertEqual(run.await_args.kwargs["publish_mode"], "draft")
        with patch.object(workflow, "run_single_game_workflow", side_effect=RuntimeError("private")):
            job = self.client.post(url, json=dict(payload, name="Go")).json()["job_id"]
            status = self.client.get(url + "/" + job)
            self.assertEqual(status.json()["status"], "failed")
            self.assertNotIn("private", status.text)

    def test_generation_mode(self):
        with patch("app.api.routes.workflow.run_single_game_workflow", return_value={"status": "DRAFT"}) as run:
            response = self.client.post("/api/v1/workflow/run", json={"name": "Example", "mode": "draft"})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(run.await_args.kwargs["publish_mode"], "draft")
            self.assertEqual(self.client.post("/api/v1/workflow/run", json={"mode": "oops"}).status_code, 422)

    def test_team(self):
        config = admin_ops.get_settings().model_copy(update={"ADMIN_EMAIL":"owner@example.org", "ADMIN_USERNAME":"boss"})
        self.enterContext(patch.object(admin_ops, "get_settings", return_value=config))
        url = self.root + "users"
        self.assertTrue(self.client.get(url).json()["users"])
        self.assertEqual(self.client.post(url + "/invite", json={"email":"test@example.org"}).status_code, 422)
        res = self.client.post(url + "/invite", json={"email":"test@example.org", "username":"testeditor"})
        record = url + "/" + str(res.json()["user"]["id"])
        self.assertEqual(self.client.patch(record+"/role", json={"role":"Viewer"}).status_code, 200)
        self.assertEqual(self.client.post(record + "/totp/setup").status_code, 404)
        self.assertEqual(self.client.get(url).json()["users"][-1]["username"], "testeditor")
        self.assertEqual(self.client.patch(record+"/email",json={"email":"next@example.org"}).status_code, 200)
        self.assertEqual(self.client.get(url).json()["users"][-1]["email"],"next@example.org")
        self.assertEqual(self.client.delete(record).status_code, 200)
