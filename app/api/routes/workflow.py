"""
Workflow Execution API Route.
"""

import asyncio
import hashlib
import json
import uuid
from datetime import datetime, timedelta

from fastapi import BackgroundTasks, Response
from sqlalchemy.exc import IntegrityError
from app.database.models import GenerationJob
from app.database.session import SessionLocal
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.api.routes.auth import require_admin
from app.graph.workflow import run_single_game_workflow
from app.utils.logging import logger

router = APIRouter(prefix="/workflow", tags=["Workflow"])


class RunWorkflowRequest(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    subcategory: Optional[str] = None
    region: Optional[str] = None
    country: Optional[str] = None
    article_type: Optional[str] = "PLAYBOOK"  # "PLAYBOOK" or "NEWS"
    mode: Literal["publish", "buffer", "draft"] = "publish"
    news_angle: Optional[str] = None


@router.post("/run")
async def trigger_workflow(req: RunWorkflowRequest, _admin: str = Depends(require_admin)):
    """Executes a complete LangGraph cycle for a Playbook or Sports News story."""
    try:
        result = await run_single_game_workflow(
            topic_name=req.name,
            category=req.category,
            subcategory=req.subcategory,
            region=req.region,
            country=req.country,
            article_type=req.article_type or "PLAYBOOK",
            news_angle=req.news_angle,
            publish_mode=req.mode,
        )
        return {
            "status": "success",
            "workflow_result": {
                "topic": result.get("topic"),
                "status": result.get("status"),
                "article_title": result.get("article", {}).get("title"),
                "article_type": result.get("article_type", "PLAYBOOK"),
                "score": result.get("evaluation", {}).get("overall_score"),
                "passed": result.get("evaluation", {}).get("passed"),
                "published_article_id": result.get("published_article_id"),
            }
        }
    except Exception as e:
        logger.error(f"Workflow execution failure: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Manual generation can outlast a reverse proxy request. Store only status and
# the result summary so any API worker can answer subsequent status requests.
_JOB_TIMEOUT = 30 * 60


async def _generate(job_id, req, admin):
    try:
        result = await asyncio.wait_for(trigger_workflow(req, admin), timeout=_JOB_TIMEOUT)
        result["workflow_result"].pop("topic", None)
    except asyncio.TimeoutError:
        result = {"status": "failed", "message": "Generation timed out. Check Articles before retrying."}
    except Exception:
        logger.exception("Generation job %s failed", job_id)
        result = {"status": "failed", "message": "Generation failed. Check Articles and the server log for job " + job_id}
    with SessionLocal() as db:
        job = db.get(GenerationJob, job_id)
        if job:
            job.result = json.dumps(result, default=str)
            job.active_key = None
            db.commit()


@router.post("/jobs", status_code=202)
async def start_generation(req: RunWorkflowRequest, tasks: BackgroundTasks, admin=Depends(require_admin)):
    if req.subcategory:
        from app.services.topic_cycles import publishing_categories
        with SessionLocal() as db:
            if not any(row["name"] == req.category and any(
                    c["enabled"] and c["name"] == req.subcategory for c in row["children"])
                    for row in publishing_categories(db)):
                raise HTTPException(400, "Select an enabled subcategory of this category.")
    owner = admin["sub"]
    key = hashlib.sha256(json.dumps([owner, req.model_dump()], sort_keys=True).encode()).hexdigest()
    job_id = uuid.uuid4().hex
    with SessionLocal() as db:
        db.query(GenerationJob).filter(
            GenerationJob.created_at < datetime.utcnow() - timedelta(days=1)
        ).delete(synchronize_session=False)
        db.query(GenerationJob).filter(
            GenerationJob.active_key == key,
            GenerationJob.created_at < datetime.utcnow() - timedelta(seconds=_JOB_TIMEOUT + 60)
        ).update({"active_key": None}, synchronize_session=False)
        db.add(GenerationJob(id=job_id, owner=owner, active_key=key))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            existing = db.query(GenerationJob).filter_by(active_key=key, owner=owner).first()
            if not existing:
                raise HTTPException(409, "Check Articles before retrying this brief.")
            return {"job_id": existing.id}
    tasks.add_task(_generate, job_id, req, admin)
    return {"job_id": job_id}


@router.get("/jobs/{job_id}")
def generation_status(job_id: str, response: Response, admin=Depends(require_admin)):
    response.headers["Cache-Control"] = "no-store"
    with SessionLocal() as db:
        job = db.get(GenerationJob, job_id)
        if not job or job.owner != admin["sub"]:
            raise HTTPException(404, "Generation job unavailable. Check Articles before retrying.")
        if job.result:
            return json.loads(job.result)
        if datetime.utcnow() - job.created_at > timedelta(seconds=_JOB_TIMEOUT + 60):
            return {"status": "failed", "message": "Job interrupted. Check Articles before retrying."}
        return {"status": "running"}
