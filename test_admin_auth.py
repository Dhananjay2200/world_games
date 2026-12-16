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
