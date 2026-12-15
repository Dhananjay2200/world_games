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

    def publish(self, image):
        with self.session() as db:
            article = PublisherService(db).save_and_publish_article(
                {"name": "Basketball", "category": "Team", "origin_region": "Global"},
                {"title": "A story", "content": "Body"}, {"slug": "story"}, image, {"passed": False})
            return article.primary_image_url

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

    async def test_automatic_reuse_only_after_relevant_unique_search(self):
        service = ImageService()
        used = ImageIndex()
        used.add(self.first["image_url"], self.first["image_hash"])
        self.publish(self.first)
        candidates = [dict(self.second, title="Mountain hiking"),
                      dict(self.second, **self.first, title="Basketball court")]

        async def photos(*args):
            for item in candidates:
                yield item

        async def empty(*args):
            for item in ():
                yield item

        service.unsplash = photos
        service.commons = service.wordpress = service.openverse = service.pexels = empty
        with patch("app.services.image_service.photo_hash", return_value="a"*32):
            self.assertFalse(await service.get_permitted_image("Basketball", "Team", used))
            result = await service.get_permitted_image("Basketball", "Team", used, allow_reuse=True)
            self.assertEqual(self.publish(result), self.first["image_url"])
            self.assertEqual(result["attribution"], "artist")
        candidates.append(dict(self.second, title="Basketball game"))
        with patch("app.services.image_service.photo_hash", return_value="b"*32):
            result = await service.get_permitted_image("Basketball", "Team", used, allow_reuse=True)
            self.assertEqual(result["image_url"], self.second["image_url"])

    async def test_archive_after_timeout(self):
        service = ImageService()
        archive = [dict(self.second, caption="Baseball field"), dict(self.second, caption="Basketball court")]
        with patch.object(service, "_choose", side_effect=TimeoutError), patch(
                "app.services.image_service.photo_hash", return_value="b"*32):
            result = await service.get_permitted_image("Basketball", "Team", allow_reuse=True, archive=archive)
        self.assertEqual(result["caption"], "Basketball court")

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
