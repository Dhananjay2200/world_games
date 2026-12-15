"""Server-only GA4 reporting using read-only service account credentials."""
from datetime import date
import json
import re

from fastapi import HTTPException
import google.auth
from google.auth.transport.requests import AuthorizedSession

from app.config import get_settings


def report(days: int, start: str = "", end: str = "", *, detailed: bool = False):
    settings = get_settings()
    property_id = settings.GA4_PROPERTY_ID.strip()
    path = settings.GOOGLE_APPLICATION_CREDENTIALS.strip()
    if not re.fullmatch(r"[0-9]+", property_id) or not path:
        raise HTTPException(503, "Set GA4_PROPERTY_ID and GOOGLE_APPLICATION_CREDENTIALS on the server.")
    if start or end:
        try:
            if date.fromisoformat(start) > date.fromisoformat(end):
                raise ValueError()
        except ValueError:
            raise HTTPException(400, "Choose a valid start and end date.")
    else:
        start, end = f"{days - 1}daysAgo", "today"

    base = f"https://analyticsdata.googleapis.com/v1beta/properties/{property_id}:"

    def request(session, method, payload):
        response = session.post(base + method, timeout=12, json=payload)
        if response.status_code in (401, 403):
            raise HTTPException(403, "Check GA4 Viewer access and enable the Google Analytics Data API.")
        if response.status_code == 429:
            raise HTTPException(429, "Google Analytics quota reached. Try again later.")
        response.raise_for_status()
        return response.json()

    def fetch(session, method, metrics, **options):
        data = request(session, method, {"metrics": [{"name": m} for m in metrics], **options})
        rows = data.get("rows", [])
        values = rows[0]["metricValues"] if rows else []
        return {key: (float if key == "averageSessionDuration" else int)(values[i]["value"])
                if rows else 0 for i, key in enumerate(metrics)}

    try:
        with open(path, "r", encoding="utf-8") as f:
            cred_info = json.load(f)
        if isinstance(cred_info, dict) and not cred_info.get("type") and cred_info.get("refresh_token") and cred_info.get("client_id"):
            cred_info["type"] = "authorized_user"
        credentials, _ = google.auth.load_credentials_from_dict(
            cred_info, scopes=["https://www.googleapis.com/auth/analytics.readonly"])
        with AuthorizedSession(credentials) as session:
            summary = ["activeUsers", "sessions", "screenPageViews"]
            if detailed:
                summary.append("averageSessionDuration")
            totals = fetch(session, "runReport", summary,
                           dateRanges=[{"startDate": start, "endDate": end}])
            live = fetch(session, "runRealtimeReport", ["activeUsers"])
            result = {**totals, "liveUsers": live["activeUsers"]}
            if detailed:
                specs = [
                    ("date", "screenPageViews"),
                    ("sessionSourceMedium", "sessions"),
                    ("pagePath", "screenPageViews"),
                    ("country", "activeUsers"),
                    ("deviceCategory", "activeUsers"),
                ]
                requests = []
                for dimension, metric in specs:
                    timeline = dimension == "date"
                    requests.append({
                        "dateRanges": [{"startDate": start, "endDate": end}],
                        "dimensions": [{"name": dimension}],
                        "metrics": [{"name": metric}],
                        "orderBys": [{"dimension": {"dimensionName": dimension}}] if timeline
                                    else [{"metric": {"metricName": metric}, "desc": True}],
                        "limit": "100000" if timeline else "10",
                    })
                reports = request(session, "batchRunReports", {"requests": requests})["reports"]
                for (dimension, _), data in zip(specs, reports, strict=True):
                    result[dimension] = [
                        {"name": row["dimensionValues"][0]["value"],
                         "value": int(row["metricValues"][0]["value"])}
                        for row in data.get("rows", [])
                    ]
                dimensions = ["dateHourMinute", "city", "region", "country", "deviceCategory",
                              "mobileDeviceBranding", "mobileDeviceModel", "operatingSystem", "browser"]
                try:
                    activity = request(session, "runReport", {
                        "dateRanges": [{"startDate": start, "endDate": end}],
                        "dimensions": [{"name": name} for name in dimensions],
                        "metrics": [{"name": "screenPageViews"}],
                        "metricFilter": {"filter": {"fieldName": "screenPageViews", "numericFilter": {
                            "operation": "GREATER_THAN", "value": {"int64Value": "0"}}}},
                        "orderBys": [{"dimension": {"dimensionName": "dateHourMinute"}, "desc": True}],
                        "limit": "100",
                    })
                    result["activity"] = [
                        {**dict(zip(dimensions, (v["value"] for v in row["dimensionValues"]), strict=True)),
                         "views": int(row["metricValues"][0]["value"])}
                        for row in activity.get("rows", [])
                    ]
                    result["timeZone"] = activity.get("metadata", {}).get("timeZone", "")
                except HTTPException as exc:
                    result["activityError"] = exc.detail
                except Exception:
                    result["activityError"] = "GA4 activity details unavailable. Try refreshing."
            return result
    except HTTPException:
        raise
    except (OSError, ValueError, KeyError):
        raise HTTPException(503, "Check the server credential file and GA4 property configuration.")
    except Exception:
        raise HTTPException(502, "GA4 could not be reached. Check server credentials and retry.")
