"""Server-only GA4 reporting using read-only service account credentials."""
from datetime import date
import re

from fastapi import HTTPException
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

from app.config import get_settings


def report(days: int, start: str = "", end: str = ""):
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

    def fetch(session, method, metrics, **options):
        response = session.post(base + method, timeout=12, json={
            "metrics": [{"name": metric} for metric in metrics], **options
        })
        if response.status_code in (401, 403):
            raise HTTPException(403, "Check GA4 Viewer access and enable the Google Analytics Data API.")
        if response.status_code == 429:
            raise HTTPException(429, "Google Analytics quota reached. Try again later.")
        response.raise_for_status()
        rows = response.json().get("rows", [])
        values = rows[0]["metricValues"] if rows else []
        return {key: int(values[i]["value"]) if rows else 0 for i, key in enumerate(metrics)}

    try:
        credentials = service_account.Credentials.from_service_account_file(
            path, scopes=["https://www.googleapis.com/auth/analytics.readonly"])
        with AuthorizedSession(credentials) as session:
            totals = fetch(session, "runReport", ["activeUsers", "sessions", "screenPageViews"],
                           dateRanges=[{"startDate": start, "endDate": end}])
            live = fetch(session, "runRealtimeReport", ["activeUsers"])
            return {**totals, "liveUsers": live["activeUsers"]}
    except HTTPException:
        raise
    except (OSError, ValueError, KeyError):
        raise HTTPException(503, "Check the server credential file and GA4 property configuration.")
    except Exception:
        raise HTTPException(502, "GA4 could not be reached. Check server credentials and retry.")
