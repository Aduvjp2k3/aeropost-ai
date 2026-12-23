"""
AeroPost AI v2.7 — OWASP ASVS 5.0 Hardened FastAPI REST API

Exposes 22 enterprise endpoints plus automatic frontend static serving (zero-CDN Nordic Operations UI):
1.  GET  /api/health
2.  POST /api/auth/login
3.  POST /api/auth/verify-2fa
4.  POST /api/auth/guest-demo
5.  GET  /api/auth/me
6.  POST /api/auth/logout
7.  GET  /api/analytics
8.  POST /api/copilot
9.  POST /api/upload-csv
10. POST /api/reset-data
11. GET  /api/audit-logs
12. GET  /api/big-data/overview
13. GET  /api/big-data/shipments
14. GET  /api/big-data/export-csv
15. GET  /api/ml-strategy/forecast
16. POST /api/ml-strategy/predict-shipment
17. GET  /api/risk-manager/overview
18. GET  /api/scenarios
19. POST /api/risk-manager/risks
20. PATCH /api/risk-manager/risks/{risk_id}
21. DELETE /api/risk-manager/risks/{risk_id}
22. GET  /api/risk-manager/export-csv
"""

from __future__ import annotations

import io
import os
import re
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict, List, Optional

import pandas as pd
from fastapi import Depends, FastAPI, File, HTTPException, Query, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from big_data import (
    export_filtered_shipments_csv,
    query_big_data_overview,
    query_shipments_page,
    seed_big_data_shipments,
)
from copilot_service import query_strategy_copilot
from database import AiAuditLog, CargoRecord, SecurityAuditLog, SessionLocal, UserAccount, get_db, init_db
from ml_engine import (
    EF_LONG_HAUL_AIR_T_PER_T,
    EF_RFS_ROAD_T_PER_T,
    EF_SHORT_HAUL_EU_AIR_T_PER_T,
    generate_baseline_dataset,
    run_analytics_engine,
)
from ml_strategy import predict_single_shipment_ml, run_ml_strategy_engine
from risk_manager import (
    create_risk_item,
    delete_risk_item,
    export_risk_register_csv,
    get_risk_manager_overview,
    list_scenarios,
    seed_default_risks,
    update_risk_item,
)
from security import (
    ACCESS_EXPIRE_MINUTES,
    COOKIE_SECURE,
    GUEST_EXPIRE_MINUTES,
    PBKDF2_ITERATIONS,
    build_totp_qr_data_uri,
    clear_auth_cookies,
    client_ip,
    create_access_token,
    create_pre_mfa_token,
    decode_token,
    get_current_user,
    hash_password,
    log_security_event,
    rate_limiter,
    require_roles,
    revoke_token_jti,
    set_auth_cookies,
    verify_csrf_header,
    verify_password,
    verify_totp_code,
)

# --- Environment Settings ---
ALLOW_DEMO_GUEST = os.getenv("ALLOW_DEMO_GUEST", "true").strip().lower() == "true"
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000",
    ).split(",")
    if o.strip()
]

MAX_CSV_BYTES = 5 * 1024 * 1024  # 5 MB upload ceiling (ASVS V5.2)

# GDPR Article 25 PII Gatekeeper: English + Finnish headers AND cell-level regex patterns
PII_HEADER_KEYWORDS = {
    "email",
    "e-mail",
    "sahkoposti",
    "sähköposti",
    "phone",
    "puhelin",
    "mobile",
    "ssn",
    "hetu",
    "henkilotunnus",
    "henkilötunnus",
    "customer_name",
    "full_name",
    "asiakas",
    "address",
    "osoite",
    "iban",
    "passport",
}
EMAIL_CELL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
FINNISH_HETU_RE = re.compile(r"\b\d{6}[-+A-FYXWVU]\d{3}[0-9A-FHJ-NPR-Y]\b", re.IGNORECASE)
FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")

REQUIRED_CSV_COLUMNS = {
    "date",
    "asia_tons",
    "europe_tons",
    "north_atlantic_tons",
    "total_cargo_tons",
    "belly_cargo_tons",
    "rfs_truck_tons",
    "posti_intl_parcels_k",
    "posti_ebit_margin_pct",
}

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIST_DIR = BASE_DIR.parent / "frontend" / "dist"
EMBEDDED_STATIC_DIR = BASE_DIR / "static"


# --- Seed Helpers ---
def seed_users(db: Session) -> None:
    demo_accounts = [
        ("admin@posti.demo", "Posti Logistics Admin (Demo)", "admin", "Admin2026!", "NBSWY3DPEB3W64TMMQ2GC3TBNR2XG2LP"),
        ("analyst@posti.demo", "Posti Supply Chain Analyst (Demo)", "analyst", "Analyst2026!", "KRSXG5CTMVRXEZLUNFXGO43FNR2GS3DF"),
    ]
    for username, full_name, role, raw_pw, totp_secret in demo_accounts:
        existing = db.query(UserAccount).filter(UserAccount.username == username).first()
        if not existing:
            db.add(
                UserAccount(
                    username=username,
                    full_name=full_name,
                    role=role,
                    password_hash=hash_password(raw_pw),
                    totp_secret=totp_secret,
                    mfa_enabled=True,
                )
            )
    db.commit()


def seed_baseline_cargo(db: Session, force_reset: bool = False) -> int:
    existing_count = db.query(CargoRecord).count()
    if existing_count > 0 and not force_reset:
        return existing_count
    if force_reset:
        db.query(CargoRecord).delete()
        db.commit()
    df = generate_baseline_dataset()
    rows = [
        CargoRecord(
            date=str(r["date"]),
            finnair_flights=int(r["finnair_flights"]),
            asia_tons=float(r["asia_tons"]),
            europe_tons=float(r["europe_tons"]),
            north_atlantic_tons=float(r["north_atlantic_tons"]),
            total_cargo_tons=float(r["total_cargo_tons"]),
            belly_cargo_tons=float(r["belly_cargo_tons"]),
            rfs_truck_tons=float(r["rfs_truck_tons"]),
            posti_intl_parcels_k=float(r["posti_intl_parcels_k"]),
            posti_ebit_margin_pct=float(r["posti_ebit_margin_pct"]),
            co2_emissions_tons=float(r["co2_emissions_tons"]),
            data_source="schema_aligned_proxy_template",
        )
        for _, r in df.iterrows()
    ]
    db.bulk_save_objects(rows)
    db.commit()
    return len(rows)


def load_cargo_dataframe(db: Session) -> tuple[pd.DataFrame, str]:
    rows = db.query(CargoRecord).order_by(CargoRecord.date.asc()).all()
    if not rows:
        seed_baseline_cargo(db, force_reset=False)
        rows = db.query(CargoRecord).order_by(CargoRecord.date.asc()).all()
    source_label = rows[0].data_source if rows else "schema_aligned_proxy_template"
    df = pd.DataFrame(
        [
            {
                "date": r.date,
                "finnair_flights": r.finnair_flights,
                "asia_tons": r.asia_tons,
                "europe_tons": r.europe_tons,
                "north_atlantic_tons": r.north_atlantic_tons,
                "total_cargo_tons": r.total_cargo_tons,
                "belly_cargo_tons": r.belly_cargo_tons,
                "rfs_truck_tons": r.rfs_truck_tons,
                "posti_intl_parcels_k": r.posti_intl_parcels_k,
                "posti_ebit_margin_pct": r.posti_ebit_margin_pct,
                "co2_emissions_tons": r.co2_emissions_tons,
            }
            for r in rows
        ]
    )
    return df, source_label


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    with SessionLocal() as db:
        seed_users(db)
        seed_baseline_cargo(db, force_reset=False)
        seed_big_data_shipments(db, force_reset=False)
        seed_default_risks(db, force_reset=False)
    yield


app = FastAPI(
    title="AeroPost AI v2.7 — OWASP ASVS 5.0 Hardened Logistics DSS API",
    version="2.7.0",
    description=(
        "Secure multi-stack Decision Support System evaluating Finnair Cargo operations at Helsinki-Vantaa "
        "and downstream impacts on Posti Group with benchmarked ML forecasting, GLEC v3.2 / EU ETS carbon "
        "modeling, RFC 6238 TOTP 2FA, HttpOnly JWT sessions with server-side revocation, RBAC, and GDPR controls."
    ),
    lifespan=lifespan,
)

# Strict CORS allowlist — never wildcard with credentials (ASVS 5.0 V3.4.2)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token"],
)


# Defense-in-Depth HTTP Security Headers Middleware (ASVS 5.0 V3.4)
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    # Keep Swagger /docs usable while enforcing strict zero-CDN CSP everywhere else
    if request.url.path.startswith(("/docs", "/redoc")):
        response.headers["Content-Security-Policy"] = (
            "default-src 'self' https://cdn.jsdelivr.net; img-src 'self' data: https://fastapi.tiangolo.com; "
            "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
            "frame-ancestors 'none'; object-src 'none'; base-uri 'self';"
        )
    else:
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; "
            "connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self';"
        )
    return response


# --- Pydantic Schemas ---
class LoginRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=120)
    password: str = Field(..., min_length=1, max_length=128)


class Verify2FARequest(BaseModel):
    pre_mfa_token: str = Field(..., min_length=20)
    totp_code: str = Field(..., min_length=6, max_length=10)


class CopilotRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=1000)
    horizon_months: int = Field(default=12, ge=6, le=36)
    capacity_shock_pct: float = Field(default=0.0, ge=-40.0, le=40.0)
    rfs_shift_pct: float = Field(default=5.0, ge=0.0, le=30.0)
    eu_ets_price_eur: float = Field(default=85.0, ge=30.0, le=200.0)
    posti_hub_share_pct: float = Field(default=15.0, ge=5.0, le=50.0)
    api_key: Optional[str] = Field(default=None, max_length=256)


class ShipmentPredictRequest(BaseModel):
    route_code: str = Field(default="HEL-NRT", min_length=5, max_length=12)
    month: int = Field(default=11, ge=1, le=12)
    mode: str = Field(default="Belly Air", max_length=24)
    aircraft_type: str = Field(default="A350-900", max_length=28)
    commodity: str = Field(default="Pharma Cold-Chain", max_length=40)
    posti_hub: str = Field(default="Vantaa-Hub", max_length=28)
    weight_tons: float = Field(default=18.5, ge=0.5, le=80.0)
    load_factor_pct: float = Field(default=84.0, ge=30.0, le=100.0)


class RiskCreateRequest(BaseModel):
    title: str = Field(..., min_length=4, max_length=180)
    category: str = Field(default="Operational", min_length=3, max_length=48)
    corridor_scope: str = Field(default="All Hubs", max_length=32)
    owner: str = Field(default="Operations Risk Lead", min_length=2, max_length=80)
    inherent_likelihood: int = Field(default=4, ge=1, le=5)
    inherent_impact: int = Field(default=4, ge=1, le=5)
    residual_likelihood: int = Field(default=3, ge=1, le=5)
    residual_impact: int = Field(default=3, ge=1, le=5)
    financial_exposure_eur: float = Field(default=5_000_000.0, ge=10_000.0, le=500_000_000.0)
    mitigation_plan: str = Field(..., min_length=5, max_length=800)
    mitigation_progress_pct: int = Field(default=35, ge=0, le=100)
    status: str = Field(default="Open", max_length=24)


class RiskUpdateRequest(BaseModel):
    residual_likelihood: Optional[int] = Field(default=None, ge=1, le=5)
    residual_impact: Optional[int] = Field(default=None, ge=1, le=5)
    mitigation_progress_pct: Optional[int] = Field(default=None, ge=0, le=100)
    status: Optional[str] = Field(default=None, max_length=24)
    owner: Optional[str] = Field(default=None, max_length=80)
    mitigation_plan: Optional[str] = Field(default=None, max_length=800)


# --- Endpoint 1: Health ---
@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": "AeroPost AI Enterprise Backend",
        "version": "2.7.0",
        "security_profile": "OWASP ASVS 5.0 Level 2 Principles",
        "pbkdf2_iterations": PBKDF2_ITERATIONS,
        "cookie_secure": COOKIE_SECURE,
        "demo_guest_enabled": ALLOW_DEMO_GUEST,
    }


# --- Endpoint 2: Step 1 Login (PBKDF2 + Rate Limit + TOTP QR) ---
@app.post("/api/auth/login")
def auth_login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)) -> Dict[str, Any]:
    ip = client_ip(request)
    limit_key = f"login:{ip}:{payload.username.strip().lower()}"
    rate_limiter.assert_not_limited(limit_key, max_attempts=5, window_seconds=300)

    user = db.query(UserAccount).filter(UserAccount.username == payload.username.strip().lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        rate_limiter.record_failure(limit_key, max_attempts=5, window_seconds=300)
        log_security_event(db, payload.username.strip().lower(), "LOGIN_FAILED", f"Invalid credentials from {ip}")
        # Uniform error message prevents account enumeration (ASVS V6.3)
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    rate_limiter.reset_key(limit_key)
    pre_mfa_token = create_pre_mfa_token(user.username, user.role)
    otpauth_uri, qr_data_uri = build_totp_qr_data_uri(user.username, user.totp_secret)
    log_security_event(db, user.username, "LOGIN_STEP1_OK", f"Password verified from {ip}; awaiting RFC 6238 TOTP 2FA")

    return {
        "status": "mfa_required",
        "username": user.username,
        "role": user.role,
        "pre_mfa_token": pre_mfa_token,
        "qr_code_data_uri": qr_data_uri,
        "otpauth_uri": otpauth_uri,
        "message": "Scan QR with Google Authenticator or Microsoft Authenticator and submit the 6-digit TOTP code.",
    }


# --- Endpoint 3: Step 2 Verify TOTP 2FA -> HttpOnly JWT + CSRF Cookies ---
@app.post("/api/auth/verify-2fa")
def auth_verify_2fa(
    payload: Verify2FARequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    ip = client_ip(request)
    claims = decode_token(payload.pre_mfa_token)
    if claims.get("type") != "pre_mfa" or claims.get("mfa") is not False:
        raise HTTPException(status_code=401, detail="Invalid pre-MFA token.")

    username = claims["sub"]
    limit_key = f"mfa:{ip}:{username}"
    rate_limiter.assert_not_limited(limit_key, max_attempts=5, window_seconds=300)

    user = db.query(UserAccount).filter(UserAccount.username == username).first()
    if not user or not verify_totp_code(user.totp_secret, payload.totp_code):
        rate_limiter.record_failure(limit_key, max_attempts=5, window_seconds=300)
        log_security_event(db, username, "MFA_FAILED", f"Invalid 6-digit TOTP code submitted from {ip}")
        raise HTTPException(status_code=401, detail="Invalid or expired 6-digit TOTP code.")

    rate_limiter.reset_key(limit_key)
    access_token = create_access_token(user.username, user.full_name, user.role, expire_minutes=ACCESS_EXPIRE_MINUTES)
    csrf_token = set_auth_cookies(response, access_token, max_age_seconds=ACCESS_EXPIRE_MINUTES * 60)
    log_security_event(db, user.username, "MFA_SUCCESS", f"RFC 6238 TOTP verified; HttpOnly JWT issued ({user.role})")

    return {
        "authenticated": True,
        "user": {
            "username": user.username,
            "full_name": user.full_name,
            "role": user.role,
        },
        "csrf_token": csrf_token,
    }


# --- Endpoint 4: Advisor 1-Click Read-Only Guest Demo ---
@app.post("/api/auth/guest-demo")
def auth_guest_demo(request: Request, response: Response, db: Session = Depends(get_db)) -> Dict[str, Any]:
    if not ALLOW_DEMO_GUEST:
        raise HTTPException(status_code=403, detail="Guest demo shortcut is disabled in this environment.")
    ip = client_ip(request)
    rate_limiter.check_and_record(f"guest:{ip}", max_attempts=10, window_seconds=300)

    guest_user = "advisor@haaga-helia.guest"
    guest_name = "Thesis Advisor Preview (Read-Only Guest)"
    access_token = create_access_token(guest_user, guest_name, "guest", expire_minutes=GUEST_EXPIRE_MINUTES)
    csrf_token = set_auth_cookies(response, access_token, max_age_seconds=GUEST_EXPIRE_MINUTES * 60)
    log_security_event(db, guest_user, "GUEST_LOGIN", f"Read-only advisor preview session issued from {ip} (60 min)")

    return {
        "authenticated": True,
        "user": {
            "username": guest_user,
            "full_name": guest_name,
            "role": "guest",
        },
        "csrf_token": csrf_token,
    }


# --- Endpoint 5: Restore Active Session ---
@app.get("/api/auth/me")
def auth_me(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    return {
        "authenticated": True,
        "user": {
            "username": user["username"],
            "full_name": user["full_name"],
            "role": user["role"],
        },
        "csrf_token": user["csrf_token"],
    }


# --- Endpoint 6: Logout with CSRF Check & Server-Side JWT Revocation (ASVS V7.4.1) ---
@app.post("/api/auth/logout")
def auth_logout(
    request: Request,
    response: Response,
    user: Dict[str, Any] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    verify_csrf_header(request, db=db, username=user["username"])
    revoke_token_jti(db, user)
    clear_auth_cookies(response)
    log_security_event(db, user["username"], "LOGOUT", "Session cookie cleared and JWT jti revoked server-side")
    return {"status": "logged_out", "server_side_revoked": True}


# --- Endpoint 7: Full Quantitative Analytics, ML & GLEC/EU ETS Engine ---
@app.get("/api/analytics")
def get_analytics(
    horizon_months: int = Query(default=12, ge=6, le=36),
    capacity_shock_pct: float = Query(default=0.0, ge=-40.0, le=40.0),
    rfs_shift_pct: float = Query(default=5.0, ge=0.0, le=30.0),
    eu_ets_price_eur: float = Query(default=85.0, ge=30.0, le=200.0),
    posti_hub_share_pct: float = Query(default=15.0, ge=5.0, le=50.0),
    _user: Dict[str, Any] = Depends(require_roles(["admin", "analyst", "guest"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    df, source_label = load_cargo_dataframe(db)
    return run_analytics_engine(
        records_df=df,
        horizon_months=horizon_months,
        capacity_shock_pct=capacity_shock_pct,
        rfs_shift_pct=rfs_shift_pct,
        eu_ets_price_eur=eu_ets_price_eur,
        posti_hub_share_pct=posti_hub_share_pct,
        data_source_label=source_label,
    )


# --- Endpoint 8: Grounded Generative AI Strategy Copilot ---
@app.post("/api/copilot")
def post_copilot(
    payload: CopilotRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_roles(["admin", "analyst", "guest"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    verify_csrf_header(request, db=db, username=user["username"])
    rate_limiter.check_and_record(f"copilot:{user['username']}", max_attempts=20, window_seconds=300)

    df, source_label = load_cargo_dataframe(db)
    analytics = run_analytics_engine(
        records_df=df,
        horizon_months=payload.horizon_months,
        capacity_shock_pct=payload.capacity_shock_pct,
        rfs_shift_pct=payload.rfs_shift_pct,
        eu_ets_price_eur=payload.eu_ets_price_eur,
        posti_hub_share_pct=payload.posti_hub_share_pct,
        data_source_label=source_label,
    )
    return query_strategy_copilot(
        db=db,
        username=user["username"],
        role=user["role"],
        question=payload.question,
        analytics=analytics,
        client_api_key=payload.api_key,
    )


# --- Endpoint 9: Admin CSV Ingestion with Upgraded GDPR Header + Cell Scanner ---
@app.post("/api/upload-csv")
async def upload_csv(
    request: Request,
    file: UploadFile = File(...),
    user: Dict[str, Any] = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    verify_csrf_header(request, db=db, username=user["username"])

    filename = (file.filename or "").strip()
    if not filename.lower().endswith(".csv"):
        log_security_event(db, user["username"], "UPLOAD_REJECTED", f"Disallowed file extension: {filename}")
        raise HTTPException(status_code=400, detail="Only .csv files are permitted.")

    raw = await file.read()
    if len(raw) > MAX_CSV_BYTES:
        log_security_event(db, user["username"], "UPLOAD_REJECTED", f"CSV exceeded 5 MB cap ({len(raw)} bytes)")
        raise HTTPException(status_code=413, detail="File exceeds 5 MB maximum upload size.")

    try:
        df = pd.read_csv(io.BytesIO(raw))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"CSV parsing failed: {exc}") from exc

    # Layer 1 GDPR Gatekeeper: English + Finnish PII Header Scanner
    flagged_headers = [
        str(col) for col in df.columns if any(kw in str(col).strip().lower() for kw in PII_HEADER_KEYWORDS)
    ]
    if flagged_headers:
        log_security_event(
            db,
            user["username"],
            "GDPR_REJECTED",
            f"Blocked CSV '{filename}' containing PII column header(s): {flagged_headers}",
        )
        raise HTTPException(
            status_code=422,
            detail=f"GDPR Compliance Rejection (Art. 25): Potential personal data columns detected ({', '.join(flagged_headers)}).",
        )

    # Layer 2 GDPR Gatekeeper: Cell-level scan for emails & Finnish henkilotunnus (hetu) in string columns
    str_cols = [c for c in df.columns if pd.api.types.is_string_dtype(df[c]) or df[c].dtype == object]
    cell_pii_hits: List[str] = []
    for col in str_cols:
        sample_vals = df[col].dropna().astype(str).head(500)
        for val in sample_vals:
            if EMAIL_CELL_RE.search(val):
                cell_pii_hits.append(f"{col}:email_pattern")
                break
            if FINNISH_HETU_RE.search(val):
                cell_pii_hits.append(f"{col}:finnish_hetu_pattern")
                break
    if cell_pii_hits:
        log_security_event(
            db,
            user["username"],
            "GDPR_REJECTED",
            f"Blocked CSV '{filename}' containing cell-level PII patterns: {cell_pii_hits}",
        )
        raise HTTPException(
            status_code=422,
            detail=f"GDPR Compliance Rejection (Art. 25): Cell-level personal data detected ({', '.join(cell_pii_hits)}).",
        )

    # Layer 3 CSV Formula Injection check (ASVS V5.2)
    for col in str_cols:
        if any(str(v).startswith(FORMULA_PREFIXES) for v in df[col].dropna().astype(str)):
            log_security_event(db, user["username"], "UPLOAD_REJECTED", f"CSV formula injection prefix detected in '{col}'")
            raise HTTPException(status_code=422, detail=f"CSV Security Rejection: Formula prefix detected in column '{col}'.")

    # Validate required canonical schema
    missing_cols = sorted(REQUIRED_CSV_COLUMNS - set(df.columns))
    if missing_cols:
        raise HTTPException(status_code=400, detail=f"Missing required canonical columns: {', '.join(missing_cols)}")

    if len(df) < 24:
        raise HTTPException(status_code=400, detail="Dataset must include at least 24 monthly rows for 12-month backtesting.")

    try:
        df["date"] = pd.to_datetime(df["date"]).dt.strftime("%Y-%m-%d")
        if "finnair_flights" not in df.columns:
            df["finnair_flights"] = (df["total_cargo_tons"].astype(float) / 1.85).round().astype(int)
        if "co2_emissions_tons" not in df.columns:
            eu_belly = (df["europe_tons"].astype(float) - df["rfs_truck_tons"].astype(float)).clip(lower=0.0)
            long_haul = df["asia_tons"].astype(float) + df["north_atlantic_tons"].astype(float)
            df["co2_emissions_tons"] = (
                long_haul * EF_LONG_HAUL_AIR_T_PER_T
                + eu_belly * EF_SHORT_HAUL_EU_AIR_T_PER_T
                + df["rfs_truck_tons"].astype(float) * EF_RFS_ROAD_T_PER_T
            ).round(1)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Data type normalization error: {exc}") from exc

    db.query(CargoRecord).delete()
    safe_source = f"uploaded_csv:{re.sub(r'[^A-Za-z0-9._-]', '_', filename)[:48]}"
    records = [
        CargoRecord(
            date=str(r["date"]),
            finnair_flights=int(r["finnair_flights"]),
            asia_tons=float(r["asia_tons"]),
            europe_tons=float(r["europe_tons"]),
            north_atlantic_tons=float(r["north_atlantic_tons"]),
            total_cargo_tons=float(r["total_cargo_tons"]),
            belly_cargo_tons=float(r["belly_cargo_tons"]),
            rfs_truck_tons=float(r["rfs_truck_tons"]),
            posti_intl_parcels_k=float(r["posti_intl_parcels_k"]),
            posti_ebit_margin_pct=float(r["posti_ebit_margin_pct"]),
            co2_emissions_tons=float(r["co2_emissions_tons"]),
            data_source=safe_source,
        )
        for _, r in df.iterrows()
    ]
    db.bulk_save_objects(records)
    db.commit()
    log_security_event(db, user["username"], "CSV_IMPORTED", f"Imported {len(records)} clean rows from '{filename}'")

    return {
        "status": "imported",
        "rows_imported": len(records),
        "data_source": safe_source,
    }


# --- Endpoint 10: Admin Reset SQLite Baseline ---
@app.post("/api/reset-data")
def reset_data(
    request: Request,
    user: Dict[str, Any] = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    verify_csrf_header(request, db=db, username=user["username"])
    count = seed_baseline_cargo(db, force_reset=True)
    log_security_event(db, user["username"], "DB_RESET", f"Restored baseline 70-month proxy dataset ({count} rows)")
    return {"status": "reset", "rows_restored": count}


# --- Endpoint 11: Dual SQL Audit Logs & Live OWASP ASVS 5.0 Matrix ---
@app.get("/api/audit-logs")
def get_audit_logs(
    user: Dict[str, Any] = Depends(require_roles(["admin", "analyst", "guest"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    # ASVS V8.2 / V16.2 confidentiality: Admin views all logs; Analyst/Guest see own-session logs only
    is_admin = user["role"] == "admin"

    sec_q = db.query(SecurityAuditLog)
    ai_q = db.query(AiAuditLog)
    if not is_admin:
        sec_q = sec_q.filter(SecurityAuditLog.username == user["username"])
        ai_q = ai_q.filter(AiAuditLog.username == user["username"])

    sec_logs = sec_q.order_by(SecurityAuditLog.id.desc()).limit(20).all()
    ai_logs = ai_q.order_by(AiAuditLog.id.desc()).limit(20).all()

    asvs_matrix = [
        {"domain": "V2.2 / V2.4", "area": "Validation & Anti-Automation", "control": "Pydantic v2 bounds (6–36M, ±40%, 0–30% RFS) + sliding-window rate limiter (429)", "status": "PASS"},
        {"domain": "V3.3", "area": "Cookie Setup", "control": "HttpOnly + SameSite=Lax JWT session cookie (zero localStorage); configurable Secure flag", "status": "PASS"},
        {"domain": "V3.4", "area": "Browser Security Headers & CORS", "control": "Zero-CDN strict CSP, X-Frame-Options: DENY, nosniff, Referrer-Policy, Permissions-Policy, strict CORS", "status": "PASS"},
        {"domain": "V3.5", "area": "Origin Separation & CSRF", "control": "Double-Submit X-CSRF-Token enforced on every state-changing POST (including /logout)", "status": "PASS"},
        {"domain": "V5.2", "area": "File Handling", "control": ".csv allowlist, 5 MB cap, formula-injection check, header + cell-level GDPR PII scanner (422)", "status": "PASS"},
        {"domain": "V6.2 / V6.5 / V6.6", "area": "Authentication & TOTP MFA", "control": "Uniform login errors + RFC 6238 TOTP 2FA QR (Google/Microsoft Authenticator)", "status": "PASS"},
        {"domain": "V7.4 / V9", "area": "Session Termination & JWT", "control": "HS256 signed JWT + immediate server-side jti revocation table on logout", "status": "PASS"},
        {"domain": "V8.2", "area": "Server-Side Authorization (RBAC)", "control": "Admin-only CSV/reset (403); scoped audit-log privacy; Guest offline-only Copilot", "status": "PASS"},
        {"domain": "V11.4.2", "area": "Password Hashing Cryptography", "control": f"Salted PBKDF2-HMAC-SHA256 ({PBKDF2_ITERATIONS:,} iterations, OWASP baseline) + constant-time verify", "status": "PASS"},
        {"domain": "V12.1", "area": "TLS Transport", "control": "COOKIE_SECURE=true flag ready for HTTPS/TLS 1.3 cloud termination (Vercel/Render)", "status": "PARTIAL (Prod TLS)"},
        {"domain": "V13.3 / V14.2", "area": "Secrets & Data Protection", "control": "Backend .env secrets (no client bundle keys) + GDPR Art. 25 header & cell PII rejection", "status": "PASS"},
        {"domain": "V16.2", "area": "Security Logging & Error Handling", "control": "Dual SQLite SecurityAuditLog & user-attributed AiAuditLog with RBAC visibility scoping", "status": "PASS"},
    ]

    return {
        "scope": "global_admin_view" if is_admin else "own_session_scoped_view",
        "asvs_5_0_matrix": asvs_matrix,
        "security_logs": [
            {
                "id": s.id,
                "timestamp": s.timestamp.isoformat() if s.timestamp else "",
                "username": s.username,
                "event_type": s.event_type,
                "detail": s.detail,
            }
            for s in sec_logs
        ],
        "ai_logs": [
            {
                "id": a.id,
                "timestamp": a.timestamp.isoformat() if a.timestamp else "",
                "username": a.username,
                "role": a.role,
                "model_used": a.model_used,
                "question": a.question,
                "response_preview": a.response_preview,
                "is_offline_fallback": a.is_offline_fallback,
            }
            for a in ai_logs
        ],
    }


# --- Endpoint 12: 50,000-Row Big Data Command Center Aggregations ---
@app.get("/api/big-data/overview")
def get_big_data_overview(
    year: Optional[int] = Query(default=None, ge=2021, le=2026),
    corridor: Optional[str] = Query(default=None, max_length=32),
    mode: Optional[str] = Query(default=None, max_length=32),
    commodity: Optional[str] = Query(default=None, max_length=48),
    posti_hub: Optional[str] = Query(default=None, max_length=32),
    route_code: Optional[str] = Query(default=None, max_length=16),
    sla_status: Optional[str] = Query(default=None, max_length=32),
    _user: Dict[str, Any] = Depends(require_roles(["admin", "analyst", "guest"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    seed_big_data_shipments(db, force_reset=False)
    return query_big_data_overview(
        db=db,
        year=year,
        corridor=corridor,
        mode=mode,
        commodity=commodity,
        posti_hub=posti_hub,
        route_code=route_code,
        sla_status=sla_status,
    )


# --- Endpoint 13: Paginated & Searchable 50,000-Row Shipment Explorer ---
@app.get("/api/big-data/shipments")
def get_big_data_shipments(
    page: int = Query(default=1, ge=1, le=5000),
    page_size: int = Query(default=15, ge=5, le=100),
    sort_by: str = Query(default="date", max_length=24),
    sort_dir: str = Query(default="desc", max_length=8),
    year: Optional[int] = Query(default=None, ge=2021, le=2026),
    corridor: Optional[str] = Query(default=None, max_length=32),
    mode: Optional[str] = Query(default=None, max_length=32),
    commodity: Optional[str] = Query(default=None, max_length=48),
    posti_hub: Optional[str] = Query(default=None, max_length=32),
    route_code: Optional[str] = Query(default=None, max_length=16),
    sla_status: Optional[str] = Query(default=None, max_length=32),
    search: Optional[str] = Query(default=None, max_length=64),
    _user: Dict[str, Any] = Depends(require_roles(["admin", "analyst", "guest"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    seed_big_data_shipments(db, force_reset=False)
    return query_shipments_page(
        db=db,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_dir=sort_dir,
        year=year,
        corridor=corridor,
        mode=mode,
        commodity=commodity,
        posti_hub=posti_hub,
        route_code=route_code,
        sla_status=sla_status,
        search=search,
    )


# --- Endpoint 14: Export Filtered 50K Dataset CSV ---
@app.get("/api/big-data/export-csv")
def get_big_data_export_csv(
    year: Optional[int] = Query(default=None, ge=2021, le=2026),
    corridor: Optional[str] = Query(default=None, max_length=32),
    mode: Optional[str] = Query(default=None, max_length=32),
    commodity: Optional[str] = Query(default=None, max_length=48),
    posti_hub: Optional[str] = Query(default=None, max_length=32),
    route_code: Optional[str] = Query(default=None, max_length=16),
    sla_status: Optional[str] = Query(default=None, max_length=32),
    search: Optional[str] = Query(default=None, max_length=64),
    _user: Dict[str, Any] = Depends(require_roles(["admin", "analyst", "guest"])),
    db: Session = Depends(get_db),
) -> PlainTextResponse:
    seed_big_data_shipments(db, force_reset=False)
    csv_body = export_filtered_shipments_csv(
        db=db,
        year=year,
        corridor=corridor,
        mode=mode,
        commodity=commodity,
        posti_hub=posti_hub,
        route_code=route_code,
        sla_status=sla_status,
        search=search,
    )
    return PlainTextResponse(
        content=csv_body,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="aeropost_50k_filtered_shipments.csv"'},
    )


# --- Endpoint 15: Real AI/ML Company Direction & Multi-Model Strategy Forecast ---
@app.get("/api/ml-strategy/forecast")
def get_ml_strategy_forecast(
    horizon_months: int = Query(default=24, ge=6, le=36),
    rfs_electrification_pct: float = Query(default=25.0, ge=0.0, le=40.0),
    atlantic_expansion_pct: float = Query(default=18.0, ge=0.0, le=35.0),
    bsa_prebook_pct: float = Query(default=22.0, ge=0.0, le=35.0),
    yield_optimization_pct: float = Query(default=9.0, ge=0.0, le=20.0),
    eu_ets_price_eur: float = Query(default=95.0, ge=30.0, le=200.0),
    _user: Dict[str, Any] = Depends(require_roles(["admin", "analyst", "guest"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    df, _src = load_cargo_dataframe(db)
    return run_ml_strategy_engine(
        db=db,
        macro_df=df,
        horizon_months=horizon_months,
        rfs_electrification_pct=rfs_electrification_pct,
        atlantic_expansion_pct=atlantic_expansion_pct,
        bsa_prebook_pct=bsa_prebook_pct,
        yield_optimization_pct=yield_optimization_pct,
        eu_ets_price_eur=eu_ets_price_eur,
    )


# --- Endpoint 16: Live 50K Trained Classifier Single-Shipment Risk & Yield Predictor ---
@app.post("/api/ml-strategy/predict-shipment")
def post_ml_predict_shipment(
    payload: ShipmentPredictRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_roles(["admin", "analyst", "guest"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    verify_csrf_header(request, db=db, username=user["username"])
    return predict_single_shipment_ml(
        db=db,
        route_code=payload.route_code,
        month=payload.month,
        mode=payload.mode,
        aircraft_type=payload.aircraft_type,
        commodity=payload.commodity,
        posti_hub=payload.posti_hub,
        weight_tons=payload.weight_tons,
        load_factor_pct=payload.load_factor_pct,
    )


# --- Endpoint 17: ISO 31000 Risk Manager Overview & 12-Scenario Stress-Test Engine ---
@app.get("/api/risk-manager/overview")
def get_risk_overview(
    scenario: str = Query(default="baseline", max_length=32),
    _user: Dict[str, Any] = Depends(require_roles(["admin", "analyst", "guest"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    return get_risk_manager_overview(db=db, scenario=scenario)


# --- Endpoint 17b: Canonical 12-Scenario Referenced Library ---
@app.get("/api/scenarios")
def get_scenarios_catalog(
    _user: Dict[str, Any] = Depends(require_roles(["admin", "analyst", "guest"])),
) -> Dict[str, Any]:
    items = list_scenarios()
    return {"count": len(items), "scenarios": items}


# --- Endpoint 18: Create Custom Risk Register Entry (Admin/Analyst RBAC + CSRF) ---
@app.post("/api/risk-manager/risks")
def post_create_risk(
    payload: RiskCreateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_roles(["admin", "analyst"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    verify_csrf_header(request, db=db, username=user["username"])
    created = create_risk_item(db, payload.model_dump(), username=user["username"])
    log_security_event(db, user["username"], "RISK_CREATED", f"Created {created['risk_code']}: {created['title']}")
    return created


# --- Endpoint 19: Update Mitigation Progress / Status (Admin/Analyst RBAC + CSRF) ---
@app.patch("/api/risk-manager/risks/{risk_id}")
def patch_update_risk(
    risk_id: int,
    payload: RiskUpdateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_roles(["admin", "analyst"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    verify_csrf_header(request, db=db, username=user["username"])
    updated = update_risk_item(db, risk_id, payload.model_dump(exclude_none=True), username=user["username"])
    if not updated:
        raise HTTPException(status_code=404, detail="Risk register entry not found.")
    log_security_event(
        db,
        user["username"],
        "RISK_UPDATED",
        f"Updated {updated['risk_code']} -> status={updated['status']}, progress={updated['mitigation_progress_pct']}%, residual={updated['residual_score']}/25",
    )
    return updated


# --- Endpoint 20: Delete Risk Register Entry (Admin-only RBAC + CSRF) ---
@app.delete("/api/risk-manager/risks/{risk_id}")
def delete_risk_entry(
    risk_id: int,
    request: Request,
    user: Dict[str, Any] = Depends(require_roles(["admin"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    verify_csrf_header(request, db=db, username=user["username"])
    code = delete_risk_item(db, risk_id)
    if not code:
        raise HTTPException(status_code=404, detail="Risk register entry not found.")
    log_security_event(db, user["username"], "RISK_DELETED", f"Removed risk entry {code}")
    return {"status": "deleted", "risk_code": code}


# --- Endpoint 21: Export ISO 31000 Risk Register CSV ---
@app.get("/api/risk-manager/export-csv")
def get_risk_export_csv(
    scenario: str = Query(default="baseline", max_length=32),
    _user: Dict[str, Any] = Depends(require_roles(["admin", "analyst", "guest"])),
    db: Session = Depends(get_db),
) -> PlainTextResponse:
    csv_body = export_risk_register_csv(db=db, scenario=scenario)
    return PlainTextResponse(
        content=csv_body,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="aeropost_iso31000_risk_register.csv"'},
    )


# --- Static Frontend Mounting (Compiled React dist/ if built, else zero-CDN built-in UI) ---
ACTIVE_STATIC_DIR: Optional[Path] = None
if (FRONTEND_DIST_DIR / "index.html").exists():
    ACTIVE_STATIC_DIR = FRONTEND_DIST_DIR
elif (EMBEDDED_STATIC_DIR / "index.html").exists():
    ACTIVE_STATIC_DIR = EMBEDDED_STATIC_DIR

if ACTIVE_STATIC_DIR is not None:
    assets_dir = ACTIVE_STATIC_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")
    app.mount("/static", StaticFiles(directory=str(ACTIVE_STATIC_DIR)), name="static")

    @app.get("/", include_in_schema=False)
    def serve_frontend_root():
        return FileResponse(str(ACTIVE_STATIC_DIR / "index.html"))
