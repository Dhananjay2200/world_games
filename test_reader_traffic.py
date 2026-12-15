import unittest
from unittest.mock import mock_open, patch
from fastapi import HTTPException
from app.main import app
from app.services import ga4


class GoogleTrafficTests(unittest.TestCase):
    def test_custom_routes_removed(self):
        paths = app.openapi()["paths"]
        self.assertNotIn("/api/v1/analytics/track", paths)
        self.assertNotIn("/api/v1/analytics/traffic", paths)

    @patch.object(ga4, "get_settings")
    @patch.object(ga4, "open", mock_open(read_data='{"type":"service_account"}'), create=True)
    @patch.object(ga4.google.auth, "load_credentials_from_dict", return_value=(object(), None))
    @patch.object(ga4, "AuthorizedSession")
    def test_google_breakdowns_and_access_error(self, session, credentials, settings):
        settings.return_value.GA4_PROPERTY_ID = "123"
        settings.return_value.GOOGLE_APPLICATION_CREDENTIALS = "file.json"
        post = session.return_value.__enter__.return_value.post
        post.return_value.status_code = 200
        row = {"dimensionValues": [{"value": "/story"}], "metricValues": [{"value": "5"}]}
        details = ["202612151230", "Surat", "Gujarat", "India", "mobile", "Google", "Pixel", "Android", "Chrome"]
        post.return_value.json.side_effect = [
            {"rows": [{"metricValues": [{"value": x} for x in ("1", "1", "5", "71.5")]}]},
            {}, {"reports": [{}, {}, {"rows": [row]}, {}, {}]},
            {"metadata": {"timeZone": "Asia/Kolkata"}, "rows": [
                {"dimensionValues": [{"value": x} for x in details], "metricValues": [{"value": "5"}]}]},
        ]
        result = ga4.report(30, detailed=True)
        self.assertEqual(result["pagePath"], [{"name": "/story", "value": 5}])
        self.assertEqual(result["country"], [])
        self.assertTrue(post.call_args_list[-2].args[0].endswith(":batchRunReports"))
        self.assertEqual(len(post.call_args_list[-2].kwargs["json"]["requests"]), 5)
        self.assertEqual(result["activity"][0]["mobileDeviceModel"], "Pixel")
        self.assertEqual(result["activity"][0]["city"], "Surat")
        self.assertEqual(result["activity"][0]["dateHourMinute"], "202612151230")
        self.assertEqual(result["averageSessionDuration"], 71.5)
        self.assertEqual(result["timeZone"], "Asia/Kolkata")
        post.return_value.status_code = 403
        with self.assertRaises(HTTPException) as exc:
            ga4.report(30)
        self.assertEqual(exc.exception.status_code, 403)
