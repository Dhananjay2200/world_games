"""Run the real request routes with a disposable DB and fake SMTP."""
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.routes import admin_ops as ops
from app.api.routes.auth import create_access_token
from app.database.session import Base
from app.main import app
from app.services.publisher_service import PublisherService

ROOT = "/api/v1/admin-ops/"
INBOX = ROOT + "source-requests"


def auth(role):
    token = create_access_token({"sub": "desk", "role": role, "mfa": True, "method": "email_otp"})
    return {"Authorization": "Bearer " + token}


class InboxTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
        Base.metadata.create_all(engine)
        session = sessionmaker(engine)
        patches = patch.multiple(ops, engine=engine, SessionLocal=session, _TABLES_READY=False, _PUBLIC_SR_BUCKETS={})
        patches.start()
        self.addCleanup(patches.stop)
        self.client = TestClient(app, base_url="https://admin.worldgame.in")
        self.admin = auth("admin")
        with session() as db:
            PublisherService(db).save_and_publish_article(
                {"name": "Basketball", "category": "Team", "origin_region": "Global"},
                {"title": "A story", "content": "Body"}, {"slug": "story"}, {}, {"passed": False},
                citations=["https://example.org/report", "tavily_answer", "https://example.org/report"])

    def inbox(self):
        return self.client.get(INBOX, headers=self.admin).json()["requests"]

    def test_access(self):
        self.assertEqual(self.client.get(INBOX).status_code, 401)
        self.assertEqual(self.client.get(INBOX, headers=auth("READER")).status_code, 403)
        self.assertEqual(self.inbox(), [])

    def test_public_request(self):
        for code in ("WG-1", "https://worldgame.in/article/story?ref=news#section"):
            res = self.client.post(ROOT + "public/source-request", json={
                "article_code_or_url": code, "requester_name": "Reader", "requester_email": "test@example.org"})
            self.assertEqual(res.status_code, 200)
            item = self.inbox()[0]
            self.assertEqual(item["article_id"], 1)
            self.assertEqual(item["stored_sources"], [{"label":"Research link 1", "value":"https://example.org/report"}])

    def test_reject(self):
        self.assertEqual(self.client.post(INBOX, headers=self.admin, json={}).status_code, 400)
        self.client.post(INBOX, headers=self.admin, json={"url": "WG-1"})
        for code in [200, 409]:
            res = self.client.post(INBOX + "/1/reject", headers=self.admin, json={"reason":"Duplicate"})
            self.assertEqual(res.status_code, code)
        self.assertEqual(self.inbox()[0]["handled_by"], "desk")
        self.assertEqual(self.inbox()[0]["status"], "rejected")

    @patch.object(ops, "_send_smtp_mail")
    def test_rejection_email(self, mail):
        self.client.post(INBOX, headers=self.admin, json={"article_id": 1, "requester_email":"reader@example.org"})
        mail.side_effect = [OSError(), {"emailed": False}, {"emailed": True}]
        for code in (502, 503, 200, 409):
            response = self.client.post(INBOX + "/1/reject", headers=self.admin, json={"reason": "Duplicate"})
            self.assertEqual(response.status_code, code)
            if code >= 500:
                self.assertEqual(self.inbox()[0]["status"], "pending")
        self.assertEqual(mail.call_count, 3)
        recipient, subject, body = mail.call_args.args
        self.assertEqual(recipient, "reader@example.org")
        self.assertIn("Duplicate", body)
        self.assertIn("A story", body)
        self.assertEqual(self.inbox()[0]["sent_email_body"], body)
        self.assertEqual(self.inbox()[0]["status"], "rejected")

    @patch.object(ops, "_send_smtp_mail", return_value={"emailed": True})
    def test_legacy_notification(self, mail):
        self.client.post(INBOX, headers=self.admin, json={"url":"WG-1", "requester_email":"reader@example.org"})
        with ops.engine.begin() as conn:
            conn.execute(ops.text("UPDATE admin_source_requests SET status='rejected', rejection_reason='Internal'"))
        for expected in (200, 409):
            response = self.client.post(INBOX + "/1/reject", headers=self.admin,
                                        json={"reason":"Reviewed reason", "notify_existing":True})
            self.assertEqual(response.status_code, expected)
        mail.assert_called_once()
        self.assertNotIn("Internal", mail.call_args.args[2])

    @patch.object(ops.smtplib, "SMTP")
    @patch.object(ops, "get_settings")
    def test_mail(self, config, smtp):
        config.return_value.SMTP_HOST = "smtp.example.org"
        config.return_value.SMTP_PORT = 587
        config.return_value.SMTP_USERNAME = "test@example.org"
        config.return_value.SMTP_FROM_EMAIL = "test@example.org"
        config.return_value.SMTP_PASSWORD = "dummy"
        config.return_value.SMTP_USE_TLS = True
        server = smtp.return_value.__enter__.return_value
        self.client.post(INBOX, headers=self.admin, json={"article_id": 1, "requester_email":"reader@example.org"})
        server.send_message.side_effect = [OSError(), {}]
        def send():
            return self.client.post(INBOX + "/1/send-email", headers=self.admin, json={"body":"Reviewed sources"})
        self.assertEqual(send().status_code, 502)
        self.assertEqual(self.inbox()[0]["status"], "pending")
        self.assertEqual(send().status_code, 200)
        self.assertEqual(self.inbox()[0]["status"], "sent")
        self.assertEqual(send().status_code, 409)
        self.assertEqual(server.send_message.call_count, 2)
