"""
WorldGames AI - Engagement Router (Likes, Shares, Reader Comments & Admin Moderation).
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.routes.auth import require_admin
from app.database.session import get_db
from app.database.models import GameArticle, GameComment
from app.services.cache_service import cache_service

router = APIRouter(prefix="/engagement", tags=["Reader Engagement"])


class CommentCreateRequest(BaseModel):
    author_name: str = Field(..., min_length=1, max_length=120)
    content: str = Field(..., min_length=2, max_length=2000)


class CommentResponse(BaseModel):
    id: int
    article_id: int
    author_name: str
    content: str
    is_hidden: bool
    created_at: str


@router.post("/articles/{article_id}/like")
def like_article(article_id: int, db: Session = Depends(get_db)):
    art = db.query(GameArticle).filter(GameArticle.id == article_id).first()
    if not art:
        raise HTTPException(status_code=404, detail="Article not found.")
    art.likes_count = (art.likes_count or 0) + 1
    db.commit()
    db.refresh(art)
    cache_service.invalidate()
    return {"article_id": art.id, "likes_count": art.likes_count}


@router.post("/articles/{article_id}/unlike")
def unlike_article(article_id: int, db: Session = Depends(get_db)):
    art = db.query(GameArticle).filter(GameArticle.id == article_id).first()
    if not art:
        raise HTTPException(status_code=404, detail="Article not found.")
    art.likes_count = max(0, (art.likes_count or 0) - 1)
    db.commit()
    db.refresh(art)
    cache_service.invalidate()
    return {"article_id": art.id, "likes_count": art.likes_count}


@router.post("/articles/{article_id}/share")
def share_article(article_id: int, db: Session = Depends(get_db)):
    art = db.query(GameArticle).filter(GameArticle.id == article_id).first()
    if not art:
        raise HTTPException(status_code=404, detail="Article not found.")
    art.shares_count = (art.shares_count or 0) + 1
    db.commit()
    db.refresh(art)
    cache_service.invalidate()
    return {"article_id": art.id, "shares_count": art.shares_count}


@router.get("/articles/{article_id}/comments", response_model=List[CommentResponse])
def list_article_comments(article_id: int, db: Session = Depends(get_db)):
    rows = (
        db.query(GameComment)
        .filter(GameComment.article_id == article_id, GameComment.is_hidden.is_(False))
        .order_by(GameComment.created_at.desc())
        .limit(200)
        .all()
    )
    return [
        CommentResponse(
            id=c.id,
            article_id=c.article_id,
            author_name=c.author_name,
            content=c.content,
            is_hidden=c.is_hidden,
            created_at=c.created_at.isoformat(),
        )
        for c in rows
    ]


@router.post("/articles/{article_id}/comments", response_model=CommentResponse)
def create_article_comment(
    article_id: int,
    payload: CommentCreateRequest,
    db: Session = Depends(get_db),
):
    art = db.query(GameArticle).filter(GameArticle.id == article_id).first()
    if not art:
        raise HTTPException(status_code=404, detail="Article not found.")
    cmt = GameComment(
        article_id=article_id,
        author_name=payload.author_name.strip()[:120],
        content=payload.content.strip()[:2000],
        is_hidden=False,
    )
    db.add(cmt)
    db.commit()
    db.refresh(cmt)
    return CommentResponse(
        id=cmt.id,
        article_id=cmt.article_id,
        author_name=cmt.author_name,
        content=cmt.content,
        is_hidden=cmt.is_hidden,
        created_at=cmt.created_at.isoformat(),
    )


@router.get("/admin/comments")
def list_admin_comments(
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    rows = (
        db.query(GameComment, GameArticle.title, GameArticle.slug)
        .join(GameArticle, GameArticle.id == GameComment.article_id)
        .order_by(GameComment.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": c.id,
            "article_id": c.article_id,
            "article_title": title,
            "article_slug": slug,
            "author_name": c.author_name,
            "content": c.content,
            "is_hidden": c.is_hidden,
            "created_at": c.created_at.isoformat(),
        }
        for c, title, slug in rows
    ]


@router.post("/admin/comments/{comment_id}/visibility")
def set_comment_visibility(
    comment_id: int,
    hidden: Optional[bool] = Query(None),
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    cmt = db.query(GameComment).filter(GameComment.id == comment_id).first()
    if not cmt:
        raise HTTPException(status_code=404, detail="Comment not found.")
    cmt.is_hidden = (not cmt.is_hidden) if hidden is None else bool(hidden)
    db.commit()
    db.refresh(cmt)
    return {"id": cmt.id, "is_hidden": cmt.is_hidden}


@router.delete("/admin/comments/{comment_id}")
def delete_admin_comment(
    comment_id: int,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    cmt = db.query(GameComment).filter(GameComment.id == comment_id).first()
    if not cmt:
        raise HTTPException(status_code=404, detail="Comment not found.")
    db.delete(cmt)
    db.commit()
    return {"deleted": True, "id": comment_id}
