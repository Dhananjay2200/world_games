import unittest
import httpx
from unittest.mock import patch
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.database.session import Base
from app.database.models import GameArticle
from app.services.image_identity import ImageIndex, image_key, image_report
from app.services.publisher_service import PublisherService
from app.services.image_service import ImageService
import fix_duplicate_images as repair


class ImageTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        engine = create_engine("sqlite://")
        Base.metadata.create_all(engine)
        self.session = sessionmaker(engine)
        self.first = {"image_url": "https://images.unsplash.com/photo-1?w=800", "image_hash": "a"*32}
        self.second = {"image_url": "https://images.unsplash.com/photo-2", "image_hash": "b"*32,
                       "attribution": "artist", "license": "CC0", "caption": "Basketball"}

    @patch("app.services.image_service._openverse_retry_at", 0.0)
    async def test_openverse_cooldown_shared_between_searches(self):
        async def empty(*args):
            if False:
                yield {}
        calls = []
        def throttled(request):
            calls.append(request.url)
            return httpx.Response(429, headers={"Retry-After": "90"})
        async with httpx.AsyncClient(transport=httpx.MockTransport(throttled)) as client:
            for _ in range(2):
                service = ImageService()
                service.steam_store = service.wikipedia_images = service.unsplash = empty
                service.pexels = service.commons = empty
                await service._choose(client, "Basketball", "Basketball finals", ImageIndex())
        self.assertEqual(len(calls), 1)

    def publish(self, image):
        with self.session() as db:
            article = PublisherService(db).save_and_publish_article(
                {"name": "Basketball", "category": "Team", "origin_region": "Global"},
                {"title": "A story", "content": "Body"}, {"slug": "story"}, image, {"passed": False})
            return article.primary_image_url

    def test_public_cards_remove_wrong_artwork_and_repeated_images(self):
        from app.services.publisher_service import public_cards, serialize_article
        self.publish(self.first)
        self.publish(self.second)
        with self.session() as db:
            a, b = db.query(GameArticle).order_by(GameArticle.id).all()
            a.title = "India launches PUBG PC League"
            a.image_license = "Steam Storefront Press"
            a.image_caption = "100 India Cats official artwork"
            self.assertIsNone(serialize_article(a)["primary_image_url"])
            self.assertTrue(serialize_article(a, public=False)["primary_image_url"])
            a.image_caption = "PUBG Battlegrounds official artwork"
            b.image_hash = a.image_hash
            cards = public_cards([a, b])
            self.assertTrue(cards[0]["primary_image_url"])
            self.assertIsNone(cards[1]["primary_image_url"])
            self.assertTrue(b.primary_image_url)

    def test_canonical(self):
        root = "https://upload.wikimedia.org/wikipedia/commons/"
        self.assertEqual(image_key(root+"thumb/a/b/One%20Photo.jpg/1200px-One.jpg"),
                         image_key(root+"a/b/One_Photo.jpg"))
        self.assertNotEqual(image_key("https://x/i?id=1"), image_key("https://x/i?id=2"))

    def test_publish_rechecks_stale_candidates(self):
        self.assertTrue(self.publish(self.first))
        self.assertIsNone(self.publish({"image_url": "https://images.unsplash.com/photo-1?w=400"}))
        self.assertIsNone(self.publish({"image_url": "https://other/new", "image_hash": "a"*31+"b"}))
        self.assertTrue(self.publish(self.second))

    @patch("app.services.image_service.get_settings")
    async def test_select_next(self, settings):
        settings.return_value.UNSPLASH_ACCESS_KEY = ""
        service = ImageService()
        index = ImageIndex()
        index.add(self.first["image_url"], self.first["image_hash"])

        async def candidates(*args):
            for title, url in [("Dell Curry", "wrong"), ("Stephen Curry", self.first["image_url"]),
                               ("Stephen Curry", "copy"), ("Stephen Curry", "new")]:
                yield {**self.second, "title": title, "image_url": url}

        with patch.object(service, "commons", candidates), patch(
            "app.services.image_service.photo_hash", side_effect=["a"*32, "b"*32]
        ) as fetch:
            result = await service._choose(None, "Basketball", "Stephen Curry returns", index)
            self.assertEqual(result["image_url"], "new")
            self.assertEqual(fetch.await_count, 2)

    @patch("app.services.image_service.get_settings")
    async def test_unsplash_selection(self, settings):
        settings.return_value.UNSPLASH_ACCESS_KEY = "test"
        index = ImageIndex()
        index.add(self.first["image_url"], self.first["image_hash"])
        calls = []

        def respond(request):
            calls.append(request.url.path)
            self.assertEqual(request.headers["Authorization"], "Client-ID test")
            if request.url.path == "/search/photos":
                self.assertEqual(request.url.params["query"], "Basketball")
                return httpx.Response(200, json={"results": [
                    {"urls": {"regular": f"https://images.unsplash.com/photo-{n}?ixid=abc"},
                     "user": {"username": "sam", "name": "Sam"},
                     "alt_description": "Basketball court",
                     "links": {"download_location": f"https://api.unsplash.com/photos/{n}/download?ixid=abc"}}
                    for n in (1, 2)
                ]})
            return httpx.Response(200, json={})

        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            with patch("app.services.image_service.photo_hash", return_value="b"*32) as fingerprint:
                image = await ImageService()._choose(client, "Basketball", None, index)
        self.assertEqual(calls, ["/search/photos", "/photos/2/download"])
        self.assertEqual(fingerprint.await_count, 1)
        self.assertEqual(image["image_url"], "https://images.unsplash.com/photo-2?ixid=abc")
        self.assertEqual(image["attribution"], "Photo by Sam (@sam) on Unsplash")

    @patch("app.services.image_service.get_settings")
    async def test_unsplash_pages_past_reused_photos(self, settings):
        settings.return_value.UNSPLASH_ACCESS_KEY = "test"
        index = ImageIndex()
        index.add(self.first["image_url"], self.first["image_hash"])
        pages = []

        def respond(request):
            if request.url.path != "/search/photos":
                self.assertEqual(request.url.path, "/photos/2/download")
                return httpx.Response(200, json={})
            page = int(request.url.params["page"])
            pages.append(page)
            return httpx.Response(200, json={"total_pages": 5, "results": [{
                "alt_description": "Basketball arena",
                "urls": {"regular": f"https://images.unsplash.com/photo-{page}"},
                "user": {"username": "sam"},
                "links": {"download_location": f"https://api.unsplash.com/photos/{page}/download"},
            }]})

        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            with patch("app.services.image_service.photo_hash", return_value="b"*32):
                image = await ImageService()._choose(client, "Basketball", None, index)
        self.assertEqual(pages, [1, 2])
        self.assertEqual(image["image_url"], self.second["image_url"])

    @patch("app.services.image_service.get_settings")
    async def test_unsplash_fallback(self, settings):
        settings.return_value.UNSPLASH_ACCESS_KEY = "test"
        service = ImageService()

        async def commons(*args):
            yield dict(self.second, title="Basketball")

        transport = httpx.MockTransport(lambda request: httpx.Response(429))
        async with httpx.AsyncClient(transport=transport) as client:
            with patch.object(service, "commons", commons), patch(
                    "app.services.image_service.photo_hash", return_value="b"*32):
                image = await service._choose(client, "Basketball", None, ImageIndex())
        self.assertEqual(image["attribution"], "artist")

    async def test_no_reuse_and_content_generation(self):
        service = ImageService()
        used = ImageIndex()
        used.add(self.first["image_url"], self.first["image_hash"])
        headline = "India launches inaugural PUBG PC League in 2027"
        content = "Indian teams compete for two qualification spots."
        async def photos(*args):
            yield dict(self.second, title="100 Dogs in India")
            yield dict(self.second, title="100 India Cats")
            yield dict(self.second, title="PUBG match", image_url=self.first["image_url"])
            yield dict(self.second, title="PUBG tournament")
        async def empty(*args):
            for item in ():
                yield item

        service.steam_store = photos
        service.rawg = service.igdb = empty
        service.wikipedia_images = service.unsplash = service.commons = empty
        service.wordpress = service.openverse = service.pexels = empty
        with patch("app.services.image_service.photo_hash", return_value="a"*32) as fetch, patch.object(
                service, "generate_ai_image", return_value={}) as generate:
            result = await service.get_permitted_image("Indian Gaming", "Indian Gaming", used, headline,
                                                       article_content=content)
            self.assertEqual(fetch.await_count, 1)
            self.assertEqual(result, {})
            self.assertEqual(generate.await_args.kwargs["article_content"], content)
        self.publish(self.first)
        self.assertIsNone(self.publish(dict(self.first, allow_reuse=True)))

    @patch("app.services.image_service.get_settings")
    async def test_generated_image_and_duplicate_guard(self, settings):
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from io import BytesIO
        from PIL import Image
        import base64
        import json
        cfg = settings.return_value
        cfg.CLOUDFLARE_ACCOUNT_ID = "account"
        cfg.CLOUDFLARE_API_TOKEN = "test"
        cfg.CLOUDFLARE_IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell"
        cfg.AWS_L4_IMAGE_ENDPOINT = ""
        out = BytesIO()
        Image.new("RGB", (512, 512), "blue").save(out, "PNG")

        def respond(request):
            body = json.loads(request.content)
            self.assertTrue(request.url.path.endswith("/ai/run/" + cfg.CLOUDFLARE_IMAGE_MODEL))
            if cfg.CLOUDFLARE_IMAGE_MODEL.endswith("/flux-1-schnell"):
                self.assertEqual(body["steps"], 4)
            else:
                self.assertNotIn("steps", body)
            self.assertEqual(request.headers["Authorization"], "Bearer test")
            self.assertIn("PUBG", body["prompt"])
            self.assertIn("qualification spots", body["prompt"])
            return httpx.Response(200, json={"result": {"image": base64.b64encode(out.getvalue()).decode()}})

        service = ImageService()
        used = ImageIndex()
        with TemporaryDirectory() as folder, patch("app.services.image_service._GENERATED_IMAGES_DIR", folder):
            async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
                async def generate():
                    return await service.generate_ai_image(client, "Indian Gaming", "Indian Gaming",
                        "PUBG PC League", "Two qualification spots", used=used)
                result = await generate()
                used.add(result["image_url"], result["image_hash"])
                cfg.CLOUDFLARE_IMAGE_MODEL = "@cf/example/alternate-model"
                self.assertFalse(await generate())
                self.assertEqual(len(list(Path(folder).glob("*.webp"))), 1)

    @patch.object(ImageService, "_twitch_token", None)
    async def test_live_image_health_statuses(self):
        from app.services.provider_health import check_image_providers
        from types import SimpleNamespace
        cfg = SimpleNamespace(RAWG_API_KEY="secret", IGDB_CLIENT_ID="client", IGDB_CLIENT_SECRET="secret",
                              CLOUDFLARE_ACCOUNT_ID="account", CLOUDFLARE_API_TOKEN="secret",
                              CLOUDFLARE_IMAGE_MODEL="@cf/example/alternate-model")
        def respond(request):
            if request.url.host == "api.rawg.io":
                return httpx.Response(429, json={"error": "secret"})
            if request.url.host == "id.twitch.tv":
                return httpx.Response(200, json={"access_token": "temporary", "expires_in": 3600})
            if request.url.host == "api.igdb.com":
                self.assertEqual(request.headers["Authorization"], "Bearer temporary")
                return httpx.Response(200, json=[{"id": 1}])
            self.assertEqual(request.method, "GET")
            self.assertEqual(request.url.params["name"], cfg.CLOUDFLARE_IMAGE_MODEL)
            return httpx.Response(200, json={"success": True, "result": [{"name": cfg.CLOUDFLARE_IMAGE_MODEL}]})
        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            rows = await check_image_providers(client, cfg)
            self.assertEqual([row["status"] for row in rows], ["Rate limited", "Healthy", "Healthy"])
            self.assertNotIn("secret", str(rows))
            cfg.RAWG_API_KEY = cfg.CLOUDFLARE_API_TOKEN = cfg.IGDB_CLIENT_SECRET = ""
            rows = await check_image_providers(client, cfg)
            self.assertEqual([row["status"] for row in rows], ["Not set"] * 3)

    async def test_review_and_repair_unrelated_legacy_caption(self):
        self.publish(self.first)
        with self.session() as db:
            article = db.get(GameArticle, 1)
            article.status = "PUBLISHED"
            article.title = "India launches PUBG PC League"
            article.image_caption = "100 Dogs in India official artwork"
            db.commit()
            self.assertEqual(image_report(db, review=True)["mismatches"][0]["id"], 1)
            used = ImageIndex.load(db)
        with patch.object(repair, "SessionLocal", self.session), patch.object(
                ImageService, "get_permitted_image", return_value=dict(self.second, caption="PUBG PC")) as gen:
            self.assertTrue(await repair.repair_one(1, used, review_mismatches=True))
            self.assertEqual(gen.await_args.kwargs["article_content"], "Body")
        with self.session() as db:
            self.assertFalse(image_report(db, review=True)["mismatches"])

    async def test_ai_after_timeout(self):
        service = ImageService()
        with patch.object(service, "_choose", side_effect=TimeoutError), patch.object(
                service, "generate_ai_image", return_value=self.second):
            result = await service.get_permitted_image("Basketball", "Team", ImageIndex())
        self.assertEqual(result, self.second)

    @patch("app.services.image_service.get_settings")
    async def test_wordpress_directory(self, settings):
        settings.return_value.UNSPLASH_ACCESS_KEY = ""
        service = ImageService()
        item = {"url": "https://pd.w.org/2025/01/court.jpg", "source": "wordpress",
                "license": "cc0", "creator": "Sam", "title": "Basketball court",
                "foreign_landing_url": "https://wordpress.org/photos/photo/court/"}

        def respond(request):
            if request.url.host == "commons.wikimedia.org":
                return httpx.Response(503)
            self.assertEqual(request.url.params["source"], "wordpress")
            self.assertNotIn("category", request.url.params)
            return httpx.Response(200, json={"results": [
                dict(item, license="by-nc"), dict(item, url="https://example.org/a.jpg"),
                dict(item, title="Ski slope", url="https://pd.w.org/slope.jpg"), item]})

        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            with patch("app.services.image_service.photo_hash", return_value="c"*32) as fetch:
                image = await service._choose(client, "Basketball", None, ImageIndex())
        fetch.assert_awaited_once_with(client, item["url"])
        self.assertEqual(image["license"], "CC0")
        self.assertIn("Sam via WordPress Photo Directory", image["attribution"])

    async def test_repair(self):
        self.publish(self.first)
        self.publish(self.second)
        with self.session() as db:
            db.query(GameArticle).update({"status": "PUBLISHED", "primary_image_url": self.first["image_url"],
                                         "image_hash": self.first["image_hash"]})
            db.commit()
            self.assertEqual(image_report(db)["duplicates"], 1)
            used = ImageIndex.load(db)
        with patch.object(repair, "SessionLocal", self.session), patch.object(
            ImageService, "get_permitted_image", side_effect=[{}, self.second]
        ):
            self.assertFalse(await repair.repair_one(2, used))
            self.assertTrue(await repair.repair_one(2, used))
        with self.session() as db:
            self.assertEqual(image_report(db)["duplicates"], 0)
            self.assertEqual(db.get(GameArticle, 1).primary_image_url, self.first["image_url"])
            self.assertEqual(db.get(GameArticle, 2).image_attribution, "artist")
            self.assertEqual(db.get(GameArticle, 2).content, "Body")
