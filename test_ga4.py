import unittest
from unittest.mock import mock_open, patch
from fastapi.testclient import TestClient
from app.main import app
from app.api.routes import admin_ops
from app.services import ga4


class AnalyticsTests(unittest.TestCase):
    client = TestClient(app)

    def test_tracking_config(self):
        with patch.object(admin_ops, "get_settings") as settings:
            settings.return_value.GA4_MEASUREMENT_ID = "G-V7FQSL5REQ"
            self.assertEqual(admin_ops._measurement_id({"ga4Id": ""}), "G-V7FQSL5REQ")
            self.assertEqual(admin_ops._measurement_id({"ga4Id": "", "ga4Disabled": True}), "")
            self.assertEqual(admin_ops._measurement_id({"ga4Id": "G-TEST1234"}), "G-TEST1234")

    def test_crawlers(self):
        for allow in (True, False):
            with patch.object(admin_ops, "search_bots_allowed", return_value=allow):
                def visit(agent, path="/openapi.json"):
                    return self.client.get(path, headers={"User-Agent": agent})
                self.assertEqual(visit("Mozilla/5.0").status_code, 200)
                self.assertEqual(visit("GPTBot").status_code, 403)
                self.assertEqual(visit("Googlebot/2.1").status_code, 200 if allow else 403)
                rules = visit("GPTBot", "/robots.txt").text
                self.assertIn("Disallow: /", rules)
                self.assertEqual("User-agent: Googlebot" in rules, allow)

    def test_report_requires_login(self):
        self.assertEqual(self.client.get("/api/v1/admin-ops/ga4").status_code, 401)

    @patch.object(ga4, "get_settings")
    @patch.object(ga4, "open", mock_open(read_data='{"type":"service_account"}'), create=True)
    @patch.object(ga4.google.auth, "load_credentials_from_dict", return_value=(object(), None))
    @patch.object(ga4, "AuthorizedSession")
    def test_report(self, session, credentials, settings):
        settings.return_value.GA4_PROPERTY_ID = "123"
        settings.return_value.GOOGLE_APPLICATION_CREDENTIALS = "test.json"
        post = session.return_value.__enter__.return_value.post
        post.return_value.status_code = 200
        post.return_value.json.return_value = {"rows": [{"metricValues": [
            {"value": "3"}, {"value": "4"}, {"value": "9"}]}]}
        self.assertEqual(ga4.report(7), {"activeUsers": 3, "sessions": 4, "screenPageViews": 9, "liveUsers": 3})
        self.assertEqual(post.call_args_list[0].kwargs["json"]["dateRanges"][0]["startDate"], "6daysAgo")
        self.assertTrue(post.call_args.args[0].endswith(":runRealtimeReport"))
