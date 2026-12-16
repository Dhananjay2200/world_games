"""
Admin Authentication Route using JWT + 3-attempt / 2-minute brute-force lockout.
"""

import hashlib
import hmac
import re
import json
import secrets
import threading
import time
from datetime import datetime, timedelta
from typing import Dict, Optional, Tuple
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.security import OAuth2PasswordBearer
import jwt
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from app.config import Settings, get_settings
from app.database.session import SessionLocal, get_db
from app.database.models import ReaderUser, SystemSetting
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
    code: str = ""


class OtpStep(BaseModel):
    status: str = "otp_required"
    masked_email: str = ""


class TokenResponse(BaseModel):
    access_role: str = "Owner"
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


def _mask_email(email: str) -> str:
    """Mask email showing starting and ending characters (e.g. dh***na@gmail.com)."""
    clean = (email or "").strip()
    if "@" not in clean:
        return "***"
    local, domain = clean.split("@", 1)
    if len(local) <= 2:
        masked_local = (local[:1] or "*") + "***"
    elif len(local) <= 4:
        masked_local = local[:1] + "***" + local[-1:]
    else:
        masked_local = local[:2] + "***" + local[-2:]
    return f"{masked_local}@{domain}"


def _ensure_admin_host(request: Request) -> None:
    if request.headers.get("host", "").lower() not in ("admin.worldgame.in", "admin.worldgame.in:443"):
        raise HTTPException(404, "Not found")
    origin = request.headers.get("origin")
    if origin and origin != "https://admin.worldgame.in":
        raise HTTPException(403, "Invalid admin origin.")


def _ensure_otp_table(db) -> None:
    db.execute(text("""
        CREATE TABLE IF NOT EXISTS admin_login_otps (
            identity_key VARCHAR(64) PRIMARY KEY,
            code_hash VARCHAR(64) NOT NULL,
            expires_at INTEGER NOT NULL,
            attempts INTEGER NOT NULL DEFAULT 0
        )
    """))


def _send_otp_email(to_email: str, otp: str, username: str) -> None:
    from email.message import EmailMessage
    from app.services.newsletter_service import _open_smtp

    msg = EmailMessage()
    server, from_addr = _open_smtp()
    try:
        msg["Subject"] = "World Game Admin Login OTP"
        msg["From"] = from_addr
        msg["To"] = to_email
        msg.set_content(
            f"Hello {username},\n\n"
            f"Your 6-digit World Game Admin verification code is: {otp}\n\n"
            "This code expires in 10 minutes. If you did not request this login, please ignore this email.\n"
        )
        if server.send_message(msg):
            raise RuntimeError("OTP delivery refused")
    finally:
        server.close()


def _otp_digest(identity_key, code):
    return hmac.new(get_settings().JWT_SECRET_KEY.encode(),
                    f"login:{identity_key}:{code}".encode(), hashlib.sha256).hexdigest()


def _create_and_send_otp(db, identity_key: str, to_email: str, username: str) -> None:
    _ensure_otp_table(db)
    otp = f"{secrets.randbelow(1_000_000):06d}"
    now = int(time.time())
    digest = _otp_digest(identity_key, otp)
    saved = db.execute(text("""
        INSERT INTO admin_login_otps (identity_key, code_hash, expires_at, attempts)
        VALUES (:k, :h, :exp, 0)
        ON CONFLICT (identity_key) DO UPDATE
        SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0
        WHERE admin_login_otps.expires_at <= :cutoff
    """), {"k": identity_key, "h": digest, "exp": now+600, "cutoff": now+540})
    if saved.rowcount != 1:
        raise HTTPException(429, "Wait a minute before requesting another code.", headers={"Retry-After": "60"})
    db.commit()
    try:
        _send_otp_email(to_email, otp, username)
    except Exception:
        db.execute(text("DELETE FROM admin_login_otps WHERE identity_key=:k AND code_hash=:h"),
                   {"k": identity_key, "h": digest})
        db.commit()
        raise


def _verify_email_otp(db, identity_key: str, code: str) -> bool:
    if not re.fullmatch("[0-9]{6}", code):
        return False
    _ensure_otp_table(db)
    params = {"k": identity_key, "now": int(time.time()), "h": _otp_digest(identity_key, code)}
    # Consume in the same transaction as the login audit. Concurrent attempts cannot both succeed.
    consumed = db.execute(text("""
        DELETE FROM admin_login_otps WHERE identity_key=:k AND code_hash=:h
        AND expires_at > :now AND attempts < 5
    """), params)
    if consumed.rowcount == 1:
        return True
    db.execute(text("""UPDATE admin_login_otps SET attempts=attempts+1
        WHERE identity_key=:k AND expires_at > :now AND attempts < 5"""), params)
    db.commit()
    return False


def _member(db, username):
    return db.execute(text("""
        SELECT u.id, u.email, u.role, l.revision
        FROM admin_team_logins l JOIN admin_team_users u ON u.id=l.user_id
        WHERE l.username=:username AND u.status='active' AND u.role IN ('Editor','Viewer')
    """), {"username": username}).mappings().first()


TEAM_READ = {"inventory", "preview", "list_admin_comments", "image_usage", "ga4_report", "dedup_report"}
TEAM_EDIT = {"change_articles", "replace_image", "save_categories", "trigger_workflow", "start_generation", "generation_status",
             "publish_single_article", "delete_article", "set_comment_visibility", "delete_admin_comment",
             "list_source_requests", "create_source_request", "send_sources_by_email", "reject_source_request"}


def require_admin(request: Request, token: str = Depends(oauth2_scheme)):
    _ensure_admin_host(request)
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        if payload.get("role") not in ("admin", "team"):
            raise HTTPException(403, "Admin access required.")
        if payload.get("mfa") is not True or payload.get("method") != "email_otp":
            raise HTTPException(401, "Sign in with your email OTP.")
        if payload.get("role") == "team" and payload.get("sub"):
            from app.api.routes.admin_ops import _ensure_tables
            _ensure_tables()
            with SessionLocal() as db:
                member = _member(db, payload["sub"])
                if (not member or member["revision"] != payload.get("revision")
                        or member["role"] != payload.get("access_role")):
                    raise HTTPException(401, "Team access changed. Sign in again.")
                endpoint = request.scope["endpoint"].__name__
                if endpoint in TEAM_READ or (member["role"] == "Editor" and endpoint in TEAM_EDIT):
                    return payload
                raise HTTPException(403, "Your role does not allow this operation.")
        if payload.get("role") != "admin" or not payload.get("sub"):
            raise HTTPException(status_code=403, detail="Admin access required.")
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
    _ensure_admin_host(request)
    remaining = _check_ip_lockout(client_ip)
    return {
        "locked": remaining > 0,
        "retry_after": remaining,
        "max_attempts": MAX_FAILED_LOGIN_ATTEMPTS,
    }


@router.post("/login", response_model=TokenResponse | OtpStep)
def login(req: LoginRequest, request: Request):
    _ensure_admin_host(request)
    settings = get_settings()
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

    claims = None
    if username and secrets.compare_digest(password.encode(), expected_pwd.encode()):
        from app.api.routes.admin_ops import _ensure_tables, _seed_initial_users
        owner = username.lower() == expected_user.lower()
        with SessionLocal() as db:
            try:
                _ensure_tables()
                _seed_initial_users(db)
            except IntegrityError as exc:
                logger.error("Admin account setup conflict: %s", type(exc.orig).__name__)
                raise HTTPException(409, "Check the owner username and email for conflicts with team accounts.") from None
            except SQLAlchemyError as exc:
                logger.error("Admin account setup failed: %s", type(getattr(exc, "orig", exc)).__name__)
                raise HTTPException(503, "Admin account database unavailable. Check the server logs.") from None
            member = None if owner else _member(db, username.lower())
            if owner or member:
                login_email = (
                    member["email"]
                    if member
                    else (
                        db.execute(text("SELECT email FROM admin_team_users WHERE role='Owner' ORDER BY id LIMIT 1")).scalar()
                        or ""
                    )
                ).strip()
                if owner and not settings.ADMIN_EMAIL.strip() and login_email.lower() == expected_user.lower() + "@worldgame.in":
                    raise HTTPException(503, "Confirm the owner mailbox with ADMIN_EMAIL on the server.")
                if not re.fullmatch(r"[^@\s,;<>]+@[^@\s,;<>]+[.][^@\s,;<>]+", login_email):
                    raise HTTPException(403, "Account email is not configured. Contact the owner.")
                identity = "owner:" + expected_user.lower() if owner else f"member:{member['id']}:{member['revision']}"
                identity_key = hashlib.sha256(f"{identity}:{login_email.lower()}".encode()).hexdigest()
                if not req.code:
                    try:
                        _create_and_send_otp(db, identity_key, login_email, expected_user if owner else username.lower())
                    except HTTPException:
                        raise
                    except Exception:
                        logger.error("Admin OTP delivery failed")
                        raise HTTPException(
                            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                            detail="Could not send verification OTP email. Check SMTP settings.",
                        )
                    return OtpStep(masked_email=_mask_email(login_email))
                if _verify_email_otp(db, identity_key, req.code.strip()):
                    claims = {"sub": expected_user if owner else username.lower(), "mfa": True, "method": "email_otp",
                              "role": "admin" if owner else "team",
                              "access_role": "Owner" if owner else member["role"]}
                    if member:
                        claims["revision"] = member["revision"]
                        db.execute(text("UPDATE admin_team_users SET last_active_at=CURRENT_TIMESTAMP WHERE id=:id"),
                                   {"id": member["id"]})
                    db.execute(text("""
                        INSERT INTO admin_login_history (user_email, role, ip_address, method, success)
                        VALUES (:email, :role, :ip, 'password + Email OTP', TRUE)
                    """), {"email": login_email,
                           "role": claims["access_role"], "ip": client_ip[:128]})
                    db.commit()
    if claims:
        _clear_failed_attempts(client_ip)
        token = create_access_token(claims)
        return {"access_token": token, "token": token, "token_type": "bearer",
                "username": claims["sub"], "access_role": claims["access_role"], "status": "success"}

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


# ==============================================================================
# PUBLIC READER GOOGLE SIGN-IN
# ==============================================================================

READER_COOKIE_NAME = "worldgames_reader_session"


class GoogleLoginRequest(BaseModel):
    credential: str


def _verify_google_id_token(credential: str, client_id: str) -> dict:
    try:
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token

        return id_token.verify_oauth2_token(
            credential, google_requests.Request(), client_id
        )
    except ImportError:
        import requests as http_requests

        resp = http_requests.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": credential},
            timeout=10,
        )
        if resp.status_code != 200:
            raise ValueError("Invalid Google token")
        claims = resp.json()
        if claims.get("aud") != client_id:
            raise ValueError("Token audience mismatch")
        if str(claims.get("email_verified")).lower() != "true":
            raise ValueError("Email not verified")
        claims["email_verified"] = True
        return claims


def _set_reader_session(response: Response, user: ReaderUser, cfg: Settings) -> Dict[str, str]:
    expire = datetime.utcnow() + timedelta(minutes=cfg.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    token = jwt.encode(
        {"sub": user.email, "role": "READER", "user_id": user.id, "exp": expire},
        cfg.JWT_SECRET_KEY,
        algorithm=cfg.JWT_ALGORITHM,
    )
    cookie_domain = cfg.COOKIE_DOMAIN if cfg.APP_ENV == "production" and cfg.COOKIE_DOMAIN else None
    response.set_cookie(
        key=READER_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=cfg.cookie_secure_flag,
        samesite=cfg.COOKIE_SAMESITE,
        domain=cookie_domain,
        max_age=cfg.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )
    return {"email": user.email, "name": user.name or ""}


@router.get("/google/config")
def google_auth_config():
    cfg = Settings()
    return {"client_id": cfg.GOOGLE_CLIENT_ID or ""}


@router.post("/google")
def google_login(req: GoogleLoginRequest, response: Response, db: Session = Depends(get_db)):
    cfg = Settings()
    if not cfg.GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=503, detail="Google sign-in is not configured yet (set GOOGLE_CLIENT_ID in .env).")
    try:
        claims = _verify_google_id_token(req.credential, cfg.GOOGLE_CLIENT_ID)
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Google sign-in could not be verified.") from exc

    email = (claims.get("email") or "").strip().lower()
    if not email or not claims.get("email_verified") or not claims.get("sub"):
        raise HTTPException(status_code=401, detail="Google account email is not verified.")

    user = db.query(ReaderUser).filter(ReaderUser.email == email).first()
    if not user:
        user = ReaderUser(email=email, name=claims.get("name"), google_sub=claims["sub"])
        db.add(user)
    elif user.google_sub and user.google_sub != claims["sub"]:
        raise HTTPException(status_code=409, detail="This email is linked to a different Google account.")
    else:
        user.google_sub = claims["sub"]
        user.name = user.name or claims.get("name")
    db.commit()
    db.refresh(user)
    return {"user": _set_reader_session(response, user, cfg)}


@router.get("/reader/me")
def reader_me(request: Request, db: Session = Depends(get_db)):
    cfg = Settings()
    token = request.cookies.get(READER_COOKIE_NAME)
    if not token:
        raise HTTPException(status_code=401, detail="Not signed in.")
    try:
        claims = jwt.decode(token, cfg.JWT_SECRET_KEY, algorithms=[cfg.JWT_ALGORITHM])
        if claims.get("role") != "READER":
            raise jwt.InvalidTokenError()
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=401, detail="Session expired.") from exc
    user = db.query(ReaderUser).filter(ReaderUser.id == claims.get("user_id")).first()
    if not user:
        raise HTTPException(status_code=401, detail="Session expired.")
    return {"email": user.email, "name": user.name or ""}


@router.post("/reader/logout")
def reader_logout(response: Response):
    cfg = Settings()
    cookie_domain = cfg.COOKIE_DOMAIN if cfg.APP_ENV == "production" and cfg.COOKIE_DOMAIN else None
    response.delete_cookie(key=READER_COOKIE_NAME, domain=cookie_domain, path="/")
    return {"status": "logged_out"}


class ContactMailRequest(BaseModel):
    email: str
    message: str = ""


@router.post("/contact")
def send_footer_contact_mail(req: ContactMailRequest):
    import smtplib
    from email.message import EmailMessage

    sender_email = (req.email or "").strip()
    if len(sender_email) > 320 or "@" not in sender_email:
        raise HTTPException(status_code=422, detail="Please enter a valid email address.")

    if not (req.message or "").strip():
        from app.services.newsletter_service import subscribe_user
        try:
            return subscribe_user(sender_email)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))

    cfg = Settings()

    host = (cfg.SMTP_HOST or "").strip()
    smtp_user = (cfg.SMTP_USERNAME or "").strip()
    smtp_pass = (cfg.SMTP_PASSWORD or "").strip()
    from_addr = (cfg.SMTP_FROM_EMAIL or smtp_user).strip()
    to_addr = (cfg.CONTACT_TO_EMAIL or from_addr or smtp_user).strip()

    if not host or not from_addr or not to_addr:
        raise HTTPException(
            status_code=503,
            detail="Mail service is not configured yet (set SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD, CONTACT_TO_EMAIL in .env).",
        )

    msg = EmailMessage()
    msg["Subject"] = f"[World Games] Reader message from {sender_email}"
    msg["From"] = from_addr
    msg["To"] = to_addr
    msg["Reply-To"] = sender_email
    body_text = (req.message or "").strip() or "(No message text provided — reader submitted their email in the footer.)"
    msg.set_content(
        f"Site: World Games ({cfg.SITE_URL})\n"
        f"From Email: {sender_email}\n"
        f"Sent At (UTC): {datetime.utcnow().isoformat()}Z\n\n"
        f"Message:\n{body_text}\n"
    )

    try:
        with smtplib.SMTP(host, cfg.SMTP_PORT, timeout=15) as server:
            if cfg.SMTP_USE_TLS:
                server.starttls()
            if smtp_user and smtp_pass:
                server.login(smtp_user, smtp_pass)
            server.send_message(msg)
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Could not send email right now. Please try again.") from exc

    return {"status": "sent", "to": to_addr}


class SubscribeRequest(BaseModel):
    email: str


@router.post("/subscribe")
def subscribe_newsletter(req: SubscribeRequest):
    from app.services.newsletter_service import subscribe_user
    try:
        return subscribe_user(req.email)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/unsubscribe")
def unsubscribe_newsletter(token: str = ""):
    from fastapi.responses import HTMLResponse
    from app.services.newsletter_service import unsubscribe_by_token
    ok = unsubscribe_by_token(token)
    msg = "You have been unsubscribed from World Game updates." if ok else "Unsubscribe link is invalid or already used."
    return HTMLResponse(f"<html><body style='font-family:sans-serif;padding:40px;text-align:center'><h2>{msg}</h2></body></html>")


@router.post("/newsletter/send-digest")
def trigger_newsletter_digest(_admin: str = Depends(require_admin)):
    from app.services.newsletter_service import send_digest_to_all
    return send_digest_to_all()
