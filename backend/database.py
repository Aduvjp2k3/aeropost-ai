"""
AeroPost AI v2.4 — Relational Persistence Layer (SQLite + SQLAlchemy 2.0 ORM)

Defines 5 tables (4 core thesis tables + RevokedToken for ASVS 5.0 V7.4.1 stateless JWT logout revocation):
1. UserAccount       — PBKDF2-SHA256 (600,000 iter) accounts + RFC 6238 TOTP secrets + RBAC roles + token_revoked_at
2. CargoRecord       — 11 canonical monthly aviation & postal logistics columns + data_source provenance tag
3. AiAuditLog        — EU AI Act Art. 50 / governance log with user attribution and full grounded JSON snapshot
4. SecurityAuditLog  — OWASP ASVS 5.0 V16.2 immutable security event ledger (login, 2FA, RBAC, CSRF, GDPR, logout)
5. RevokedToken      — JWT jti denylist ensuring immediate server-side logout invalidation (including guest tokens)
"""

from __future__ import annotations

import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Generator

from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, Text, create_engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{(DATA_DIR / 'aeropost.db').as_posix()}")

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, future=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class UserAccount(Base):
    __tablename__ = "user_accounts"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(120), unique=True, index=True, nullable=False)
    full_name = Column(String(160), nullable=False)
    role = Column(String(32), nullable=False)  # "admin" | "analyst"
    password_hash = Column(String(256), nullable=False)
    totp_secret = Column(String(64), nullable=False)
    mfa_enabled = Column(Boolean, default=True, nullable=False)
    token_revoked_at = Column(DateTime(timezone=True), nullable=True)


class CargoRecord(Base):
    __tablename__ = "cargo_records"

    id = Column(Integer, primary_key=True, index=True)
    date = Column(String(10), unique=True, index=True, nullable=False)  # YYYY-MM-DD
    finnair_flights = Column(Integer, nullable=False)
    asia_tons = Column(Float, nullable=False)
    europe_tons = Column(Float, nullable=False)
    north_atlantic_tons = Column(Float, nullable=False)
    total_cargo_tons = Column(Float, nullable=False)
    belly_cargo_tons = Column(Float, nullable=False)
    rfs_truck_tons = Column(Float, nullable=False)
    posti_intl_parcels_k = Column(Float, nullable=False)
    posti_ebit_margin_pct = Column(Float, nullable=False)
    co2_emissions_tons = Column(Float, nullable=False)
    data_source = Column(String(64), default="schema_aligned_proxy_template", nullable=False)


class AiAuditLog(Base):
    __tablename__ = "ai_audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)
    username = Column(String(120), nullable=False, index=True)
    role = Column(String(32), nullable=False, default="guest")
    model_used = Column(String(80), nullable=False)
    question = Column(Text, nullable=False)
    grounded_context_json = Column(Text, nullable=False)
    response_preview = Column(Text, nullable=False)
    is_offline_fallback = Column(Boolean, default=False, nullable=False)


class SecurityAuditLog(Base):
    __tablename__ = "security_audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)
    username = Column(String(120), nullable=False, index=True)
    event_type = Column(String(64), nullable=False, index=True)
    detail = Column(Text, nullable=False)


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    id = Column(Integer, primary_key=True, index=True)
    jti = Column(String(64), unique=True, index=True, nullable=False)
    revoked_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)


class FlightShipment(Base):
    """50,000-row granular Helsinki-Vantaa & Posti cargo/parcel shipment ledger (zero PII, GDPR Art. 25 compliant)."""

    __tablename__ = "flight_shipments"

    id = Column(Integer, primary_key=True, index=True)
    awb_id = Column(String(24), unique=True, index=True, nullable=False)
    date = Column(String(10), index=True, nullable=False)  # YYYY-MM-DD
    year = Column(Integer, index=True, nullable=False)
    month = Column(Integer, index=True, nullable=False)
    corridor = Column(String(24), index=True, nullable=False)  # Europe | North Atlantic | Asia
    route_code = Column(String(16), index=True, nullable=False)  # e.g., HEL-NRT
    dest_city = Column(String(32), nullable=False)
    mode = Column(String(24), index=True, nullable=False)  # Belly Air | RFS Truck
    aircraft_type = Column(String(28), index=True, nullable=False)
    commodity = Column(String(36), index=True, nullable=False)
    posti_hub = Column(String(28), index=True, nullable=False)
    weight_tons = Column(Float, nullable=False)
    parcels_count = Column(Integer, nullable=False)
    load_factor_pct = Column(Float, nullable=False)
    revenue_eur = Column(Float, nullable=False)
    co2_kg = Column(Float, nullable=False)
    delay_minutes = Column(Integer, nullable=False)
    sla_status = Column(String(24), index=True, nullable=False)  # On-Time | Delayed | Weather Reroute | Customs Hold


class RiskRegisterItem(Base):
    """ISO 31000 Enterprise Supply Chain Risk Register with inherent vs. residual tracking."""

    __tablename__ = "risk_register_items"

    id = Column(Integer, primary_key=True, index=True)
    risk_code = Column(String(16), unique=True, index=True, nullable=False)
    title = Column(String(180), nullable=False)
    category = Column(String(48), index=True, nullable=False)
    corridor_scope = Column(String(32), default="All Hubs", nullable=False)
    owner = Column(String(80), nullable=False)
    inherent_likelihood = Column(Integer, nullable=False)  # 1..5
    inherent_impact = Column(Integer, nullable=False)  # 1..5
    residual_likelihood = Column(Integer, nullable=False)  # 1..5
    residual_impact = Column(Integer, nullable=False)  # 1..5
    financial_exposure_eur = Column(Float, nullable=False)
    mitigation_plan = Column(Text, nullable=False)
    mitigation_progress_pct = Column(Integer, default=50, nullable=False)  # 0..100
    status = Column(String(24), default="Mitigating", nullable=False)  # Open | Mitigating | Escalated | Contained
    updated_by = Column(String(120), default="system", nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)


def init_db() -> None:
    Base.metadata.create_all(bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
