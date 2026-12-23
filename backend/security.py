"""
AeroPost AI v2.4 — OWASP ASVS 5.0 Hardened Security Module

Implements:
- ASVS V11.4.2: Salted PBKDF2-HMAC-SHA256 (600,000 iterations — current OWASP Password Storage Cheat Sheet baseline)
                with constant-time hmac.compare_digest verification.
- ASVS V6.5/V6.6: RFC 6238 TOTP Two-Factor Authentication (pyotp + PNG QR data URI for Google/Microsoft Authenticator).
- ASVS V2.4/V6.3: Sliding-window in-memory rate limiter for auth, 2FA, guest demo, and Copilot endpoints (HTTP 429).
- ASVS V3.3/V9:   HS256 JWT sessions stored strictly inside HttpOnly, SameSite=Lax cookies (zero localStorage).
- ASVS V7.4.1:    Server-side JWT jti revocation + per-user token_revoked_at check on logout.
- ASVS V3.5.1:    Double-Submit CSRF validation (X-CSRF-Token header vs aeropost_csrf cookie) on state-changing POSTs.
- ASVS V8.2:      Server-side Role-Based Access Control (Admin / Analyst / Guest).
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import io
import os
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Deque, Dict, Iterable, Optional

import jwt
import pyotp
import qrcode
from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from database import RevokedToken, SecurityAuditLog, UserAccount, get_db, utc_now

# --- Security Configuration ---
PBKDF2_ITERATIONS = 600_000  # OWASP Password Storage Cheat Sheet (PBKDF2-HMAC-SHA256 minimum)
JWT_ALGORITHM = "HS256"
PRE_MFA_EXPIRE_MINUTES = 5
ACCESS_EXPIRE_MINUTES = 120
GUEST_EXPIRE_MINUTES = 60

SESSION_COOKIE_NAME = "aeropost_session"
CSRF_COOKIE_NAME = "aeropost_csrf"

COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").strip().lower() == "true"
_DEFAULT_DEV_SECRET = secrets.token_urlsafe(48)
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY") or _DEFAULT_DEV_SECRET
if JWT_SECRET_KEY == "replace-with-at-least-32-byte-random-secret-in-production":
    JWT_SECRET_KEY = _DEFAULT_DEV_SECRET


# --- Sliding-Window Rate Limiter (ASVS V2.4 / V6.3) ---
class SlidingWindowRateLimiter:
    """Thread-safe-enough single-process sliding-window rate limiter (use Redis in multi-worker production)."""

    def __init__(self) -> None:
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)

    def check_and_record(self, key: str, max_attempts: int = 5, window_seconds: int = 300) -> None:
        now = time.monotonic()
        bucket = self._buckets[key]
        cutoff = now - window_seconds
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= max_attempts:
            retry_after = max(1, int(window_seconds - (now - bucket[0])))
            raise HTTPException(
                status_code=429,
                detail=f"Rate limit exceeded. Too many requests; please retry in {retry_after} seconds.",
                headers={"Retry-After": str(retry_after)},
            )
        bucket.append(now)

    def record_failure(self, key: str, max_attempts: int = 5, window_seconds: int = 300) -> None:
        self.check_and_record(key, max_attempts=max_attempts, window_seconds=window_seconds)

    def assert_not_limited(self, key: str, max_attempts: int = 5, window_seconds: int = 300) -> None:
        now = time.monotonic()
        bucket = self._buckets[key]
        cutoff = now - window_seconds
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= max_attempts:
            retry_after = max(1, int(window_seconds - (now - bucket[0])))
            raise HTTPException(
                status_code=429,
                detail=f"Too many failed authentication attempts. Locked for {retry_after} seconds.",
                headers={"Retry-After": str(retry_after)},
            )

    def reset_key(self, key: str) -> None:
        self._buckets.pop(key, None)

    def clear_all(self) -> None:
        self._buckets.clear()


rate_limiter = SlidingWindowRateLimiter()


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


# --- Audit Logging Helper (ASVS V16.2) ---
def log_security_event(db: Session, username: str, event_type: str, detail: str) -> None:
    db.add(
        SecurityAuditLog(
            timestamp=utc_now(),
            username=username,
            event_type=event_type,
            detail=detail[:500],
        )
    )
    db.commit()


# --- Password Hashing (ASVS V11.4.2) ---
def hash_password(password: str, salt: Optional[str] = None, iterations: int = PBKDF2_ITERATIONS) -> str:
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), iterations)
    return f"pbkdf2_sha256${iterations}${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        parts = stored_hash.split("$")
        if len(parts) == 4 and parts[0] == "pbkdf2_sha256":
            iterations = int(parts[1])
            salt = parts[2]
            expected_hex = parts[3]
            dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), iterations)
            return hmac.compare_digest(dk.hex(), expected_hex)
        # Backward compatibility for legacy salt$hex format
        if len(parts) == 2:
            salt, expected_hex = parts
            dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), PBKDF2_ITERATIONS)
            return hmac.compare_digest(dk.hex(), expected_hex)
        return False
    except Exception:
        return False


# --- RFC 6238 TOTP Two-Factor Authentication (ASVS V6.5 / V6.6) ---
def build_totp_qr_data_uri(username: str, totp_secret: str, issuer: str = "AeroPost AI") -> tuple[str, str]:
    totp = pyotp.TOTP(totp_secret)
    otpauth_uri = totp.provisioning_uri(name=username, issuer_name=issuer)
    qr = qrcode.QRCode(version=1, box_size=5, border=2)
    qr.add_data(otpauth_uri)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#0B1560", back_color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return otpauth_uri, f"data:image/png;base64,{b64}"


def verify_totp_code(totp_secret: str, code: str) -> bool:
    cleaned = "".join(ch for ch in (code or "") if ch.isdigit())
    if len(cleaned) != 6:
        return False
    totp = pyotp.TOTP(totp_secret)
    return bool(totp.verify(cleaned, valid_window=1))


# --- JWT Creation, Validation & Server-Side Revocation (ASVS V7.4.1 / V9) ---
def create_pre_mfa_token(username: str, role: str) -> str:
    now = utc_now()
    payload = {
        "sub": username,
        "role": role,
        "mfa": False,
        "type": "pre_mfa",
        "jti": secrets.token_hex(16),
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=PRE_MFA_EXPIRE_MINUTES)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def create_access_token(username: str, full_name: str, role: str, expire_minutes: int = ACCESS_EXPIRE_MINUTES) -> str:
    now = utc_now()
    payload = {
        "sub": username,
        "full_name": full_name,
        "role": role,
        "mfa": True,
        "type": "session",
        "jti": secrets.token_hex(16),
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=expire_minutes)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> Dict[str, Any]:
    try:
        return jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(status_code=401, detail="Session token expired. Please sign in again.") from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=401, detail="Invalid authentication token.") from exc


def revoke_token_jti(db: Session, payload: Dict[str, Any]) -> None:
    jti = payload.get("jti")
    exp_ts = payload.get("exp")
    if not jti or not exp_ts:
        return
    # Opportunistic cleanup of expired revocation rows
    db.query(RevokedToken).filter(RevokedToken.expires_at < utc_now()).delete()
    existing = db.query(RevokedToken).filter(RevokedToken.jti == jti).first()
    if not existing:
        db.add(
            RevokedToken(
                jti=jti,
                revoked_at=utc_now(),
                expires_at=datetime.fromtimestamp(int(exp_ts), tz=timezone.utc),
            )
        )
        db.commit()


def is_token_revoked(db: Session, payload: Dict[str, Any]) -> bool:
    jti = payload.get("jti")
    if jti and db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        return True
    username = payload.get("sub")
    iat = payload.get("iat")
    if username and iat is not None:
        acct = db.query(UserAccount).filter(UserAccount.username == username).first()
        if acct and acct.token_revoked_at:
            revoked_ts = int(acct.token_revoked_at.replace(tzinfo=timezone.utc).timestamp())
            if int(iat) <= revoked_ts:
                return True
    return False


# --- HttpOnly Session & Double-Submit CSRF Cookies (ASVS V3.3 / V3.5.1) ---
def set_auth_cookies(response: Response, access_token: str, max_age_seconds: int = ACCESS_EXPIRE_MINUTES * 60) -> str:
    csrf_token = secrets.token_urlsafe(32)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=access_token,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        max_age=max_age_seconds,
        path="/",
    )
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        samesite="lax",
        secure=COOKIE_SECURE,
        max_age=max_age_seconds,
        path="/",
    )
    return csrf_token


def clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/", samesite="lax")
    response.delete_cookie(key=CSRF_COOKIE_NAME, path="/", samesite="lax")


def verify_csrf_header(request: Request, db: Optional[Session] = None, username: str = "anonymous") -> None:
    cookie_csrf = request.cookies.get(CSRF_COOKIE_NAME)
    header_csrf = request.headers.get("X-CSRF-Token")
    if not cookie_csrf or not header_csrf or not hmac.compare_digest(cookie_csrf, header_csrf):
        if db is not None:
            log_security_event(db, username, "CSRF_BLOCKED", f"Missing or invalid X-CSRF-Token on {request.url.path}")
        raise HTTPException(
            status_code=403,
            detail="CSRF Validation Failed: Valid X-CSRF-Token header matching session CSRF cookie is required.",
        )


# --- FastAPI Dependencies (ASVS V7 / V8.2) ---
def get_current_user(request: Request, db: Session = Depends(get_db)) -> Dict[str, Any]:
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required (HttpOnly session cookie missing).")
    payload = decode_token(token)
    if not payload.get("mfa") or payload.get("type") != "session":
        raise HTTPException(status_code=401, detail="Two-factor authentication step incomplete.")
    if is_token_revoked(db, payload):
        raise HTTPException(status_code=401, detail="Session has been revoked server-side. Please sign in again.")
    return {
        "username": payload["sub"],
        "full_name": payload.get("full_name", payload["sub"]),
        "role": payload["role"],
        "jti": payload.get("jti"),
        "exp": payload.get("exp"),
        "iat": payload.get("iat"),
        "csrf_token": request.cookies.get(CSRF_COOKIE_NAME, ""),
    }


def require_roles(allowed_roles: Iterable[str]) -> Callable[[Dict[str, Any], Request, Session], Dict[str, Any]]:
    allowed = set(allowed_roles)

    def _checker(
        request: Request,
        user: Dict[str, Any] = Depends(get_current_user),
        db: Session = Depends(get_db),
    ) -> Dict[str, Any]:
        if user["role"] not in allowed:
            log_security_event(
                db,
                user["username"],
                "RBAC_DENIED",
                f"Role '{user['role']}' denied access to {request.method} {request.url.path} (required: {sorted(allowed)})",
            )
            raise HTTPException(
                status_code=403,
                detail=f"RBAC Access Denied: Role '{user['role']}' is not permitted for {request.url.path}.",
            )
        return user

    return _checker
