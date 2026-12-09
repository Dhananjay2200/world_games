"""
Admin Authentication Route using JWT + 3-attempt / 2-minute brute-force lockout.
"""

import json
import secrets
import threading
import time
from datetime import datetime, timedelta
from typing import Dict, Optional, Tuple
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
import jwt
from pydantic import BaseModel
from app.config import Settings, get_settings
from app.database.session import SessionLocal
from app.database.models import SystemSetting
from app.utils.logging import logger

router = APIRouter(prefix="/auth", tags=["Authentication"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

AUTH_LOCKOUTS_KEY = "admin_auth_lockouts"
MAX_FAILED_LOGIN_ATTEMPTS = 3
LOCKOUT_DURATION_SECONDS = 120

_lockout_guard = threading.Lock()
_mem_lockouts: Dict[str, Dict[str, float]] = {}


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for") or request.headers.get("x-real-ip")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _read_lockouts() -> Dict[str, Dict[str, float]]:
    db = SessionLocal()
    try:
        row = db.query(SystemSetting).filter(SystemSetting.key == AUTH_LOCKOUTS_KEY).first()
        if row and row.value:
            data = json.loads(row.value)
            if isinstance(data, dict):
                return data
    except Exception:
        pass
    finally:
        db.close()
    return dict(_mem_lockouts)


def _write_lockouts(data: Dict[str, Dict[str, float]]) -> None:
    global _mem_lockouts
    now = time.time()
    cleaned = {
        k: v
        for k, v in data.items()
        if isinstance(v, dict) and (v.get("locked_until", 0) > now or v.get("attempts", 0) > 0)
    }
    _mem_lockouts = cleaned
    serialized = json.dumps(cleaned)
    db = SessionLocal()
    try:
        row = db.query(SystemSetting).filter(SystemSetting.key == AUTH_LOCKOUTS_KEY).first()
        if row:
            row.value = serialized
        else:
            db.add(SystemSetting(key=AUTH_LOCKOUTS_KEY, value=serialized))
        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()


def _check_ip_lockout(ip: str) -> int:
    with _lockout_guard:
        data = _read_lockouts()
        entry = data.get(ip)
        if not entry:
            return 0
        remaining = int(entry.get("locked_until", 0) - time.time())
        return max(0, remaining)


def _record_failed_attempt(ip: str) -> Tuple[int, int]:
    with _lockout_guard:
        data = _read_lockouts()
        now = time.time()
        entry = data.get(ip) or {"attempts": 0, "locked_until": 0}
        if entry.get("locked_until", 0) > now:
            return 0, max(1, int(entry["locked_until"] - now))
        attempts = int(entry.get("attempts", 0)) + 1
        if attempts >= MAX_FAILED_LOGIN_ATTEMPTS:
            data[ip] = {"attempts": 0, "locked_until": now + LOCKOUT_DURATION_SECONDS}
            _write_lockouts(data)
            return 0, LOCKOUT_DURATION_SECONDS
        data[ip] = {"attempts": attempts, "locked_until": 0}
        _write_lockouts(data)
        return MAX_FAILED_LOGIN_ATTEMPTS - attempts, 0


def _clear_failed_attempts(ip: str) -> None:
    with _lockout_guard:
        data = _read_lockouts()
        if ip in data:
            del data[ip]
            _write_lockouts(data)


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token: Optional[str] = None
    token_type: str = "bearer"
    username: Optional[str] = None
    status: Optional[str] = "success"


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    settings = get_settings()
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def require_admin(token: str = Depends(oauth2_scheme)):
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        return payload
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Administrative authentication required or expired.",
            headers={"WWW-Authenticate": "Bearer"},
        )


@router.get("/lockout-status")
def get_lockout_status(request: Request):
    """Returns remaining lockout seconds for the requesting client IP."""
    client_ip = _get_client_ip(request)
    remaining = _check_ip_lockout(client_ip)
    return {
        "locked": remaining > 0,
        "retry_after": remaining,
        "max_attempts": MAX_FAILED_LOGIN_ATTEMPTS,
    }


@router.post("/login", response_model=TokenResponse)
def login(req: LoginRequest, request: Request):
    settings = Settings()
    client_ip = _get_client_ip(request)

    locked_remaining = _check_ip_lockout(client_ip)
    if locked_remaining > 0:
        mins, secs = divmod(locked_remaining, 60)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed login attempts. Please wait {mins}m {secs:02d}s before trying again.",
            headers={"Retry-After": str(locked_remaining)},
        )

    username = (req.username or "").strip()
    password = (req.password or "").strip()

    expected_user = (settings.ADMIN_USERNAME or "").strip()
    expected_pwd = (settings.ADMIN_PASSWORD or "").strip()

    if not expected_user or not expected_pwd:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Admin credentials (ADMIN_USERNAME and ADMIN_PASSWORD) must be configured in .env.",
        )

    logger.info(f"Login attempt for user: '{username}'")

    user_ok = secrets.compare_digest(username.lower(), expected_user.lower())
    pwd_ok = secrets.compare_digest(password, expected_pwd)

    if user_ok and pwd_ok:
        _clear_failed_attempts(client_ip)
        token = create_access_token({"sub": username, "role": "admin"})
        return {
            "access_token": token,
            "token": token,
            "token_type": "bearer",
            "username": username,
            "status": "success",
        }

    logger.warning(f"Failed login attempt for user: '{username}' (IP: {client_ip})")
    attempts_left, lockout_sec = _record_failed_attempt(client_ip)
    if lockout_sec > 0:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts (3/3). Login locked for 2 minutes.",
            headers={"Retry-After": str(lockout_sec)},
        )
    attempt_word = "attempt" if attempts_left == 1 else "attempts"
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=f"Invalid administrator credentials. ({attempts_left} {attempt_word} remaining)",
        headers={"WWW-Authenticate": "Bearer"},
    )


@router.get("/verify")
def verify_token(payload: dict = Depends(require_admin)):
    return {"status": "authenticated", "user": payload.get("sub"), "role": payload.get("role")}
