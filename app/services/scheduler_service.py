"""
WorldGames AI - Autonomous Scheduler Service.
Drives continuous automated generation of world games guides (up to 200/day),
tracking daily quotas, 24-hour reset windows, and interval triggers.
"""

import asyncio
import time
from datetime import datetime, timedelta
from typing import Optional
from app.database.session import SessionLocal
from app.database.models import AutomationState
from app.services.cache_service import cache_service
from app.utils.logging import logger


_scheduler_task: Optional[asyncio.Task] = None
_stop_event = asyncio.Event()
_dispatched_news_angles: set[str] = set()


class SchedulerService:
    @staticmethod
    def is_running() -> bool:
        global _scheduler_task
        return _scheduler_task is not None and not _scheduler_task.done()

    @staticmethod
    def reconcile_stale_state() -> None:
        """
        Ensures DB AutomationState matches the actual in-memory scheduler task
        on startup or after a server restart.
        """
        if SchedulerService.is_running():
            return
        db = SessionLocal()
        try:
            state = db.query(AutomationState).first()
            if state and (state.is_running or state.next_run_at is not None):
                state.is_running = False
                state.next_run_at = None
                db.commit()
                cache_service.invalidate("stats:")
                logger.info("[*] Reconciled stale AutomationState -> STOPPED after restart.")
        finally:
            db.close()

    @staticmethod
    async def start_automation(interval_seconds: int | None = None) -> bool:
        """Starts background automation worker loop on exactly one leader worker."""
        global _scheduler_task, _stop_event

        if SchedulerService.is_running():
            logger.info("Scheduler already running.")
            return True

        import os
        lock_path = "/tmp/worldgames_scheduler.lock" if os.name != "nt" else os.path.join(os.getenv("TEMP", "."), "worldgames_scheduler.lock")
        my_pid = os.getpid()
        other_alive = False
        try:
            if os.path.exists(lock_path):
                with open(lock_path, "r") as f:
                    old_pid = int((f.read() or "0").strip() or 0)
                if old_pid and old_pid != my_pid:
                    try:
                        os.kill(old_pid, 0)
                        other_alive = True
                    except OSError:
                        pass
        except Exception:
            pass

        _stop_event.clear()

        db = SessionLocal()
        try:
            state = db.query(AutomationState).first()
            if interval_seconds is None:
                interval_seconds = (state.interval_seconds if state else None) or 300
            if not state:
                state = AutomationState(
                    is_running=True,
                    interval_seconds=interval_seconds,
                    next_run_at=datetime.utcnow() + timedelta(seconds=interval_seconds),
                )
                db.add(state)
            else:
                state.is_running = True
                state.interval_seconds = interval_seconds
                state.next_run_at = datetime.utcnow() + timedelta(seconds=interval_seconds)
            db.commit()
        finally:
            db.close()

        if other_alive:
            logger.info("Scheduler DB marked running; leader worker will continue.")
            cache_service.invalidate("stats:")
            return True

        try:
            with open(lock_path, "w") as f:
                f.write(str(my_pid))
        except Exception:
            pass

        _scheduler_task = asyncio.create_task(SchedulerService._worker_loop(interval_seconds))
        cache_service.invalidate("stats:")
        logger.info(f"[+] Autonomous generation loop started (Interval: {interval_seconds}s)")
        return True

    @staticmethod
    async def stop_automation() -> bool:
        """Stops background automation worker loop and clears next_run_at."""
        global _scheduler_task, _stop_event

        _stop_event.set()
        if _scheduler_task:
            _scheduler_task.cancel()
            try:
                await _scheduler_task
            except asyncio.CancelledError:
                pass
            _scheduler_task = None

        db = SessionLocal()
        try:
            state = db.query(AutomationState).first()
            if state:
                state.is_running = False
                state.next_run_at = None
                db.commit()
        finally:
            db.close()

        cache_service.invalidate("stats:")
        logger.info("[-] Autonomous generation loop stopped.")
        return True

    @staticmethod
    async def _pick_auto_news_candidate(db, topic_category: str = "Game News", subcategory=None) -> Optional[dict]:
        import json
        from app.database.models import GameArticle, SystemSetting
        from app.services.gaming_news_service import GamingNewsService

        recent_news = (
            db.query(GameArticle.title)
            .filter(GameArticle.article_type == "NEWS")
            .order_by(GameArticle.created_at.desc())
            .limit(150)
            .all()
        )
        seen_row = db.query(SystemSetting).filter(SystemSetting.key == "seen_news_angles").first()
        persisted_angles = set()
        if seen_row and seen_row.value:
            try:
                persisted_angles = {str(x).lower().strip() for x in json.loads(seen_row.value) if x}
            except Exception:
                persisted_angles = set()

        existing_titles = {row[0] for row in recent_news if row[0]} | _dispatched_news_angles | persisted_angles

        candidate = await GamingNewsService().pick_fresh_gaming_story(
            topic_category=topic_category, subcategory=subcategory,
            existing_titles=existing_titles,
        )
        if candidate and candidate.get("news_angle"):
            angle_norm = candidate["news_angle"].lower().strip()
            _dispatched_news_angles.add(angle_norm)
            updated_angles = ([angle_norm] + [a for a in persisted_angles if a != angle_norm])[:300]
            if seen_row:
                seen_row.value = json.dumps(updated_angles)
            else:
                db.add(SystemSetting(key="seen_news_angles", value=json.dumps(updated_angles)))
            db.commit()
        return candidate

    @staticmethod
    async def _sleep_checking_db(seconds: int) -> bool:
        """Sleeps in 3s increments, returning False immediately if stopped in DB across workers."""
        elapsed = 0
        while elapsed < seconds and not _stop_event.is_set():
            step = min(3, seconds - elapsed)
            try:
                await asyncio.wait_for(_stop_event.wait(), timeout=step)
                return False
            except asyncio.TimeoutError:
                pass
            elapsed += step
            db_chk = SessionLocal()
            try:
                st = db_chk.query(AutomationState.is_running).first()
                if st is not None and not st[0]:
                    return False
            finally:
                db_chk.close()
        return not _stop_event.is_set()

    @staticmethod
    async def _worker_loop(interval_seconds: int):
        from app.graph.workflow import run_single_game_workflow

        if not await SchedulerService._sleep_checking_db(12):
            return

        # Cooldown topics that temporarily have no fresh news stories so other topics aren't blocked.
        topic_cooldowns: dict[str, float] = {}

        while not _stop_event.is_set():
            try:
                now_mono = time.monotonic()
                skip_topics = {name for name, until in topic_cooldowns.items() if until > now_mono}
                with SessionLocal() as db:
                    from app.services.topic_cycles import pick_next_round_robin_topic
                    state = db.query(AutomationState).first()
                    if not state or not state.is_running:
                        break
                    topic = pick_next_round_robin_topic(db, state.daily_limit, skip_topics=skip_topics)
                    if not topic:
                        state.next_run_at = None
                        db.commit()
                if not topic:
                    if not await SchedulerService._sleep_checking_db(60):
                        break
                    continue

                logger.info(f"Scheduling {topic['name']} ({topic['written_today']+1}/{topic['target_today']})")
                candidate = {}
                if topic["article_type"] == "NEWS":
                    with SessionLocal() as db:
                        candidate = await SchedulerService._pick_auto_news_candidate(
                            db, topic_category=topic["name"], subcategory=topic.get("subcategory"))
                if candidate is None:
                    topic_cooldowns[topic["name"]] = time.monotonic() + 900
                    logger.warning(f"No fresh story for {topic['name']}. Cooling down 15m and moving to next topic.")
                    with SessionLocal() as db_upd:
                        st = db_upd.query(AutomationState).first()
                        if st and st.is_running:
                            st.next_run_at = datetime.utcnow() + timedelta(seconds=5)
                            db_upd.commit()
                    if not await SchedulerService._sleep_checking_db(5):
                        break
                    continue
                elif not _stop_event.is_set():
                    await run_single_game_workflow(
                        topic_name=candidate.get("topic_name"),
                        category=topic["category"],
                        subcategory=topic.get("subcategory"),
                        region=topic["region"] if candidate else None,
                        country=topic["country"] if candidate else None,
                        article_type=topic["article_type"],
                        news_angle=candidate.get("news_angle"),
                        news_source_url=candidate.get("url"),
                    )

                # Re-query fresh state and update next run time only if still active
                if not _stop_event.is_set():
                    db_upd = SessionLocal()
                    try:
                        state = db_upd.query(AutomationState).first()
                        if state and state.is_running:
                            interval_seconds = state.interval_seconds or interval_seconds
                            state.last_run_at = datetime.utcnow()
                            state.next_run_at = datetime.utcnow() + timedelta(seconds=interval_seconds)
                            db_upd.commit()
                            cache_service.invalidate("stats:")
                    finally:
                        db_upd.close()

            except asyncio.CancelledError:
                break
            except asyncio.TimeoutError:
                pass
            except Exception as e:
                logger.error(f"Error in scheduler execution cycle: {e}")

            if _stop_event.is_set():
                break

            try:
                with SessionLocal() as db_upd:
                    st = db_upd.query(AutomationState).first()
                    if st and st.is_running:
                        interval_seconds = st.interval_seconds or interval_seconds
                        st.next_run_at = datetime.utcnow() + timedelta(seconds=interval_seconds)
                        db_upd.commit()
            except Exception:
                pass

            if not await SchedulerService._sleep_checking_db(interval_seconds):
                break
