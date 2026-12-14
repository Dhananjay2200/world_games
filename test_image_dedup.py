import unittest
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

    async def test_select_next(self):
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
