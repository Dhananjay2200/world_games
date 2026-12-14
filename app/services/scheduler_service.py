"""
WorldGames AI - Autonomous Scheduler Service.
Drives continuous automated generation of world games guides (up to 200/day),
tracking daily quotas, 24-hour reset windows, and interval triggers.
"""

import asyncio
from datetime import datetime, date, timedelta, timezone
from typing import Optional
from app.database.session import SessionLocal
from app.database.models import AutomationState
from app.services.cache_service import cache_service
from app.utils.logging import logger

IST = timezone(timedelta(hours=5, minutes=30))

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
    async def _pick_auto_news_candidate(db, prefer_source: str = "espn", topic_category: str = "Game News") -> Optional[dict]:
        """Selects a fresh gaming/esports/console headline using free zero-key APIs (Steam, PS5, Xbox, Google News RSS, GDELT), with ESPN/APITube fallback."""
        import json
        from app.config import get_settings
        from app.database.models import GameArticle, SystemSetting
        from app.services.apitube_service import APITubeNewsService
        from app.services.espn_news_service import ESPNNewsService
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
            topic_category=topic_category,
            existing_titles=existing_titles,
        )
        if not candidate:
            if prefer_source == "espn":
                candidate = await ESPNNewsService().pick_fresh_sports_story(existing_titles=existing_titles)
                if not candidate and (get_settings().API_TUBE_KEY or "").strip():
                    candidate = await APITubeNewsService().pick_fresh_sports_story(existing_titles=existing_titles)
            else:
                if (get_settings().API_TUBE_KEY or "").strip():
                    candidate = await APITubeNewsService().pick_fresh_sports_story(existing_titles=existing_titles)
                if not candidate:
                    candidate = await ESPNNewsService().pick_fresh_sports_story(existing_titles=existing_titles)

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

        cycle_idx = 0
        while not _stop_event.is_set():
            db = SessionLocal()
            try:
                state = db.query(AutomationState).first()
                from app.database.models import GameArticle
                now_ist = datetime.now(IST)
                today_str = now_ist.date().isoformat()
                today_start_utc = datetime(now_ist.year, now_ist.month, now_ist.day, tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)
                published_today = (
                    db.query(GameArticle)
                    .filter(GameArticle.status == "PUBLISHED", GameArticle.published_at >= today_start_utc)
                    .count()
                )

                # Sync daily_count with actual PUBLISHED articles today (IST)
                if state and (state.last_reset_date != today_str or int(state.daily_count or 0) != published_today):
                    state.daily_count = published_today
                    state.last_reset_date = today_str
                    db.commit()

                daily_count = published_today
                daily_limit = state.daily_limit if state else 200

                if daily_count >= daily_limit:
                    logger.info(f"Daily quota reached ({daily_count}/{daily_limit}). Sleeping until next window.")
                    if state and not _stop_event.is_set():
                        state.next_run_at = None
                        db.commit()
                        cache_service.invalidate("stats:")
                    db.close()
                    await asyncio.wait_for(_stop_event.wait(), timeout=600)
                    continue

                from app.services.topic_cycles import pick_next_round_robin_topic
                rr_topic = pick_next_round_robin_topic(db, daily_limit=daily_limit)
                rr_name = rr_topic["name"]
                rr_type = rr_topic["article_type"]
                rr_region = rr_topic["region"]
                rr_country = rr_topic["country"]
                run_news_next = (rr_type == "NEWS")
                news_source = "espn" if (cycle_idx % 2 == 0) else "apitube"
                candidate = (
                    await SchedulerService._pick_auto_news_candidate(db, prefer_source=news_source, topic_category=rr_name)
                    if run_news_next
                    else None
                )
            finally:
                db.close()

            try:
                if run_news_next:
                    if candidate:
                        logger.info(
                            f"[Scheduler] Round-Robin Topic '{rr_name}' ({rr_topic['written_today'] + 1}/{rr_topic['target_today']}) "
                            f"-> LIVE NEWS ({news_source.upper()}) [{daily_count + 1}/{daily_limit}]: '{candidate['news_angle'][:60]}...'"
                        )
                        await run_single_game_workflow(
                            topic_name=candidate["topic_name"],
                            category=rr_name,
                            region=rr_region or candidate["region"],
                            country=rr_country or candidate["country"],
                            article_type="NEWS",
                            news_angle=candidate["news_angle"],
                        )
                    else:
                        logger.info(
                            f"[Scheduler] Round-Robin Topic '{rr_name}' ({rr_topic['written_today'] + 1}/{rr_topic['target_today']}) "
                            f"-> generating fresh {rr_name} article [{daily_count + 1}/{daily_limit}]..."
                        )
                        await run_single_game_workflow(
                            category=rr_name,
                            region=rr_region,
                            country=rr_country,
                            article_type="PLAYBOOK",
                        )
                else:
                    logger.info(
                        f"[Scheduler] Round-Robin Topic '{rr_name}' ({rr_topic['written_today'] + 1}/{rr_topic['target_today']}) "
                        f"-> running PLAYBOOK [{daily_count + 1}/{daily_limit}]..."
                    )
                    pb_result = await run_single_game_workflow(
                        category=rr_name,
                        region=rr_region,
                        country=rr_country,
                        article_type="PLAYBOOK",
                    )
                    pb_status = pb_result.get("status") if pb_result else None
                    pb_topic = (pb_result.get("topic") or {}).get("name", "Unknown") if pb_result else "Unknown"

                    if pb_status == "PLAYBOOK_EXISTS_SWITCHED_TO_NEWS":
                        logger.info(
                            f"[Scheduler] Playbook for '{pb_topic}' already exists -> moved to latest NEWS: "
                            f"'{(pb_result.get('article') or {}).get('title', pb_result.get('news_angle', ''))[:70]}'"
                        )
                    elif pb_status == "DUPLICATE_REJECTED":
                        fallback_source = "espn" if (cycle_idx % 2 == 0) else "apitube"
                        db_cand = SessionLocal()
                        try:
                            candidate = await SchedulerService._pick_auto_news_candidate(db_cand, prefer_source=fallback_source, topic_category=rr_name)
                        finally:
                            db_cand.close()
                        if candidate:
                            logger.info(
                                f"[Scheduler] Playbook for '{pb_topic}' already exists -> moving to NEWS under '{rr_name}': '{candidate['news_angle'][:60]}...'"
                            )
                            await run_single_game_workflow(
                                topic_name=candidate["topic_name"],
                                category=rr_name,
                                region=rr_region or candidate["region"],
                                country=rr_country or candidate["country"],
                                article_type="NEWS",
                                news_angle=candidate["news_angle"],
                            )

                cycle_idx += 1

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

            if not await SchedulerService._sleep_checking_db(interval_seconds):
                break
