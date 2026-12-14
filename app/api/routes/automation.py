"""
Autonomous Generation Scheduler API Route.
"""

from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from app.api.routes.auth import require_admin
from app.database.session import SessionLocal
from app.database.models import AutomationState, GameArticle
from app.services.scheduler_service import SchedulerService

IST = ZoneInfo("Asia/Kolkata")
router = APIRouter(prefix="/automation", tags=["Automation"])


class StartAutomationRequest(BaseModel):
    interval_seconds: int | None = Field(None, ge=1, le=86400)


@router.post("/start")
async def start_automation(req: StartAutomationRequest, _admin: str = Depends(require_admin)):
    """Starts the continuous background article generator (target up to 200/day)."""
    await SchedulerService.start_automation(interval_seconds=req.interval_seconds)
    status_payload = get_automation_status()
    return {
        "status": "success",
        "message": f"Autonomous generation daemon active (Interval: {status_payload['interval_seconds']}s).",
        **status_payload,
    }


@router.post("/stop")
async def stop_automation(_admin: str = Depends(require_admin)):
    """Stops the continuous background article generator."""
    await SchedulerService.stop_automation()
    status_payload = get_automation_status()
    return {
        "status": "success",
        "message": "Autonomous generation daemon paused.",
        **status_payload,
    }


@router.get("/status")
def get_automation_status():
    """Returns live status of the continuous generator including daily quota and next run."""
    db = SessionLocal()
    try:
        state = db.query(AutomationState).first()
        running = bool(state.is_running) if state else SchedulerService.is_running()
        daily_limit = int(state.daily_limit if state and state.daily_limit else 200)
        now_ist = datetime.now(IST)
        today_start_utc = datetime(now_ist.year, now_ist.month, now_ist.day, tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)
        published_today = (
            db.query(GameArticle)
            .filter(GameArticle.status == "PUBLISHED", GameArticle.published_at >= today_start_utc)
            .count()
        )
        today_ist_str = now_ist.strftime("%Y-%m-%d")
        today_count = published_today
        if state and (state.last_reset_date != today_ist_str or int(state.daily_count or 0) != published_today):
            state.daily_count = published_today
            state.last_reset_date = today_ist_str
            db.commit()
        quota_reached = daily_limit > 0 and today_count >= daily_limit

        next_run_at = None
        seconds_until = 0
        if running and not quota_reached and state and state.next_run_at:
            next_dt = state.next_run_at
            if next_dt.tzinfo is None:
                next_dt = next_dt.replace(tzinfo=timezone.utc)
            seconds_until = max(0, int((next_dt - datetime.now(timezone.utc)).total_seconds()))
            next_run_at = next_dt.isoformat()

        return {
            "is_running": running,
            "daily_limit": daily_limit,
            "daily_target": daily_limit,
            "interval_seconds": state.interval_seconds if state else 300,
            "articles_generated_today": today_count,
            "quota_reached": quota_reached,
            "next_run_at": next_run_at,
            "seconds_until_next_run": seconds_until,
        }
    finally:
        db.close()


@router.get("/topic-cycles")
def get_topic_cycles():
    """Returns round-robin topic cycle progress and per-topic today/total counts."""
    db = SessionLocal()
    try:
        state = db.query(AutomationState).first()
        daily_limit = int(state.daily_limit if state and state.daily_limit else 200)
        from app.services.topic_cycles import get_topic_cycle_stats
        return get_topic_cycle_stats(db, daily_limit=daily_limit)
    finally:
        db.close()
