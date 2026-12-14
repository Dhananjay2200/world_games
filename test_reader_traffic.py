import unittest
from datetime import datetime
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from app.api.routes.analytics import get_traffic_analytics, TrafficEvent


class ReaderTrafficTest(unittest.TestCase):
    def test_crawler_exclusion_and_reset(self):
        engine = create_engine("sqlite://")
        TrafficEvent.__table__.create(engine)
        with Session(engine) as db:
            for source in ("ai_crawler", "search_crawler", "ai_search", "search_engine"):
                db.add(TrafficEvent(source_name=source, source_type=source, path="/", session_id=source,
                                    last_seen_at=datetime.utcnow(), duration_seconds=100 if "crawler" in source else 10))
            db.commit()

            def report():
                return get_traffic_analytics(30, None, None, 200, db, {})

            data = report()
            self.assertEqual(data["total_visits"], 2)
            self.assertEqual(data["active_sessions"], 2)
            self.assertEqual(data["summary"]["avg_duration_seconds"], 10)
            self.assertEqual(data["ai_visits"], 1)
            self.assertEqual(data["search_visits"], 1)
            self.assertEqual(sum(row["visits"] for row in data["daily_visits"]), 2)
            self.assertEqual(len(data["recent_events"]), 2)
            db.query(TrafficEvent).filter(TrafficEvent.source_type.in_(["ai_search", "search_engine"])).delete()
            empty = report()
            self.assertEqual(empty["total_visits_all_time"], 0)
            self.assertEqual(empty["sources"], [])
            self.assertEqual(empty["recent_events"], [])
