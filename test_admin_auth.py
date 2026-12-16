"""Admin hostname and email challenge checks. No external SMTP or production database."""
import unittest
from unittest.mock import patch
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session
from app.main import app
from app.api.routes import auth


class AdminEmailTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        self.db = self.enterContext(Session(engine))
        self.mail = self.enterContext(patch.object(auth, "_send_otp_email"))

    def issue(self):
        auth._create_and_send_otp(self.db, "identity", "recipient@example.org", "editor")
        return self.mail.call_args.args[1]

    def test_hosts(self):
        for host in ("worldgame.in","www.worldgame.in","admin.example.org"):
            client = TestClient(app, base_url="https://" + host)
            for path in ("/admin","/admin/","/admin/users"):
                self.assertEqual(client.get(path,follow_redirects=False).status_code,404)
            response = client.post("/api/v1/auth/login",json={"username":"test","password":"unused"})
            self.assertEqual(response.status_code,404)
            self.assertEqual(client.get("/api/v1/auth/lockout-status").status_code,404)
        self.mail.assert_not_called()

    def test_mask(self):
        self.assertEqual(auth._mask_email("alexander@example.org"),"al***er@example.org")
        self.assertNotIn("ab@",auth._mask_email("ab@example.org"))

    def test_expiry_and_throttle(self):
        code = self.issue()
        with self.assertRaises(HTTPException) as rejected:
            self.issue()
        self.assertEqual(rejected.exception.status_code,429)
        self.assertEqual(self.mail.call_count,1)
        self.db.execute(text("UPDATE admin_login_otps SET expires_at=0"))
        self.assertFalse(auth._verify_email_otp(self.db, "identity", code))

    def test_delivery_failure_and_retry(self):
        self.mail.side_effect = OSError()
        with self.assertRaises(OSError):
            self.issue()
        self.assertEqual(self.db.scalar(text("SELECT count(*) FROM admin_login_otps")),0)
        self.mail.side_effect = None
        code = self.issue()
        for _ in range(5):
            self.assertFalse(auth._verify_email_otp(self.db,"identity","000000" if code!="000000" else "111111"))
        self.assertFalse(auth._verify_email_otp(self.db,"identity",code))

    def owner_client(self):
        from app.api.routes import admin_ops
        from sqlalchemy.pool import StaticPool
        from sqlalchemy.orm import sessionmaker
        engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
        self.addCleanup(engine.dispose)
        self.enterContext(patch.object(admin_ops, "engine", engine))
        self.enterContext(patch.object(admin_ops, "_TABLES_READY", False))
        self.enterContext(patch.object(auth, "SessionLocal", sessionmaker(bind=engine)))
        for key, value in dict(ADMIN_USERNAME="owner", ADMIN_PASSWORD="test-only",
                               ADMIN_EMAIL="alexander@example.org").items():
            self.enterContext(patch.object(auth.get_settings(), key, value))
        admin_ops._ensure_tables()
        with engine.begin() as conn:
            conn.execute(text("INSERT INTO admin_team_users(name,email,role) VALUES ('owner','owner@worldgame.in','Owner')"))
        return TestClient(app, base_url="https://admin.worldgame.in"), engine

    def test_owner_login(self):
        client, _ = self.owner_client()
        body = {"username":"owner","password":"test-only"}
        response = client.post("/api/v1/auth/login", json=body)
        self.assertEqual(response.json(), {"status":"otp_required","masked_email":"al***er@example.org"})
        body["code"] = self.mail.call_args.args[1]
        self.assertIn("access_token", client.post("/api/v1/auth/login", json=body).json())

    def test_owner_email_conflict(self):
        client, engine = self.owner_client()
        with engine.begin() as conn:
            conn.execute(text("INSERT INTO admin_team_users(name,email,role) VALUES ('editor','alexander@example.org','Editor')"))
        response = client.post("/api/v1/auth/login", json={"username":"owner","password":"test-only"})
        self.assertEqual(response.status_code, 409)
        self.mail.assert_not_called()
