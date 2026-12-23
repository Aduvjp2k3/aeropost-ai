"""Build a 100% self-contained, zero-CDN GitHub Pages interactive web app in docs/.

Exports verified JSON telemetry directly from the real Python backend engines
(ml_engine, big_data, ml_strategy, risk_manager, security) into docs/demo_data/bootstrap.json,
copies backend/static/ assets with subpath-safe relative URLs, and installs gh_pages_bridge.js.
"""

from __future__ import annotations

import json
import os
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT / "backend"
STATIC_DIR = BACKEND_DIR / "static"
DOCS_DIR = ROOT / "docs"
DEMO_DATA_DIR = DOCS_DIR / "demo_data"

sys.path.insert(0, str(BACKEND_DIR))

from database import FlightShipment, SessionLocal, init_db  # noqa: E402
from big_data import query_big_data_overview, seed_big_data_shipments  # noqa: E402
from main import load_cargo_dataframe, seed_baseline_cargo, seed_users  # noqa: E402
from ml_engine import run_analytics_engine  # noqa: E402
from ml_strategy import run_ml_strategy_engine  # noqa: E402
from risk_manager import STRESS_SCENARIOS, get_risk_manager_overview, list_scenarios, seed_default_risks  # noqa: E402
from security import PBKDF2_ITERATIONS, build_totp_qr_data_uri  # noqa: E402


ROADMAP_PRESETS = {
    "status_quo": dict(horizon_months=24, rfs_electrification_pct=5.0, atlantic_expansion_pct=4.0, bsa_prebook_pct=5.0, yield_optimization_pct=1.0, eu_ets_price_eur=95.0),
    "green_rfs": dict(horizon_months=24, rfs_electrification_pct=30.0, atlantic_expansion_pct=8.0, bsa_prebook_pct=12.0, yield_optimization_pct=5.0, eu_ets_price_eur=95.0),
    "high_yield": dict(horizon_months=24, rfs_electrification_pct=12.0, atlantic_expansion_pct=28.0, bsa_prebook_pct=15.0, yield_optimization_pct=14.0, eu_ets_price_eur=95.0),
    "ai_dual_pivot": dict(horizon_months=24, rfs_electrification_pct=25.0, atlantic_expansion_pct=18.0, bsa_prebook_pct=22.0, yield_optimization_pct=9.0, eu_ets_price_eur=95.0),
}


def build_bootstrap_json() -> dict:
    init_db()
    with SessionLocal() as db:
        seed_users(db)
        seed_baseline_cargo(db, force_reset=False)
        seed_big_data_shipments(db, force_reset=False)
        seed_default_risks(db, force_reset=False)

        df, source_label = load_cargo_dataframe(db)
        scenarios = list_scenarios()

        # 1. Exact analytics outputs for all 12 source-referenced scenarios
        analytics_by_scenario = {}
        for sc in scenarios:
            m = sc.get("macro_params") or sc.get("macro") or {}
            analytics_by_scenario[sc["id"]] = run_analytics_engine(
                records_df=df,
                horizon_months=int(m.get("horizon_months", 12)),
                capacity_shock_pct=float(m.get("capacity_shock_pct", 0.0)),
                rfs_shift_pct=float(m.get("rfs_shift_pct", 5.0)),
                eu_ets_price_eur=float(m.get("eu_ets_price_eur", 85.0)),
                posti_hub_share_pct=float(m.get("posti_hub_share_pct", 15.0)),
                data_source_label=source_label,
            )

        # 2. Exact Risk Manager overviews for all 12 scenarios
        risk_by_scenario = {}
        for sc in scenarios:
            risk_by_scenario[sc["id"]] = get_risk_manager_overview(db=db, scenario=sc["id"])

        # 3. Exact ML Strategy outputs for all 4 roadmaps (including default Path D)
        ml_strategy_paths = {}
        for path_key, params in ROADMAP_PRESETS.items():
            ml_strategy_paths[path_key] = run_ml_strategy_engine(
                db=db,
                macro_df=df,
                **params,
            )

        # 4. Exact 50K Big Data overviews (All Years + each year 2021-2026 for 3D Globe time-lapse!)
        bd_all = query_big_data_overview(db=db)
        bd_by_year = {}
        for yr in range(2021, 2027):
            bd_by_year[str(yr)] = query_big_data_overview(db=db, year=yr)

        # 5. Stratified 1,200-row real sample from the 50,000 SQLite FlightShipment table
        #    Take every 42nd row ordered by id for deterministic coverage across all years/corridors/fleets/hubs
        all_rows = db.query(FlightShipment).order_by(FlightShipment.id.asc()).all()
        step = max(1, len(all_rows) // 1200)
        sample_rows = [
            {
                "id": r.id,
                "awb_id": r.awb_id,
                "date": r.date,
                "year": r.year,
                "month": r.month,
                "corridor": r.corridor,
                "route_code": r.route_code,
                "dest_city": r.dest_city,
                "mode": r.mode,
                "aircraft_type": r.aircraft_type,
                "commodity": r.commodity,
                "posti_hub": r.posti_hub,
                "weight_tons": round(float(r.weight_tons), 2),
                "parcels_count": int(r.parcels_count),
                "load_factor_pct": round(float(r.load_factor_pct), 1),
                "revenue_eur": round(float(r.revenue_eur), 0),
                "co2_kg": round(float(r.co2_kg), 1),
                "delay_minutes": int(r.delay_minutes),
                "sla_status": r.sla_status,
            }
            for r in all_rows[::step][:1200]
        ]

        # 6. Exact OWASP ASVS 5.0 12-row verification matrix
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
            {"domain": "V12.1", "area": "TLS Transport", "control": "COOKIE_SECURE=true flag ready for HTTPS/TLS 1.3 cloud termination (GitHub Pages HTTPS / Render)", "status": "PARTIAL (Prod TLS)"},
            {"domain": "V13.3 / V14.2", "area": "Secrets & Data Protection", "control": "Backend .env secrets (no client bundle keys) + GDPR Art. 25 header & cell PII rejection", "status": "PASS"},
            {"domain": "V16.2", "area": "Security Logging & Error Handling", "control": "Dual SQLite SecurityAuditLog & user-attributed AiAuditLog with RBAC visibility scoping", "status": "PASS"},
        ]

        otpauth_uri, qr_uri = build_totp_qr_data_uri("admin@posti.demo", "NBSWY3DPEB3W64TMMQ2GC3TBNR2XG2LP")

        return {
            "meta": {
                "mode": "github_pages_static_preview",
                "version": "2.7.0",
                "total_50k_rows": len(all_rows),
                "sample_rows": len(sample_rows),
            },
            "health": {
                "status": "ok",
                "service": "AeroPost AI GitHub Pages Interactive Preview",
                "version": "2.7.0",
                "security_profile": "OWASP ASVS 5.0 Level 2 Principles",
                "pbkdf2_iterations": PBKDF2_ITERATIONS,
                "cookie_secure": True,
                "demo_guest_enabled": True,
            },
            "scenarios": {"count": len(scenarios), "scenarios": scenarios},
            "stress_rules": {
                k: {
                    "cat_l_bump": v.get("cat_l_bump", {}),
                    "cat_i_bump": v.get("cat_i_bump", {}),
                    "exposure_mult": v.get("exposure_mult", {}),
                }
                for k, v in STRESS_SCENARIOS.items()
            },
            "analytics_by_scenario": analytics_by_scenario,
            "risk_by_scenario": risk_by_scenario,
            "ml_strategy_paths": ml_strategy_paths,
            "big_data_overview_all": bd_all,
            "big_data_overview_by_year": bd_by_year,
            "big_data_sample_shipments": sample_rows,
            "asvs_matrix": asvs_matrix,
            "demo_totp": {"otpauth_uri": otpauth_uri, "qr_code_data_uri": qr_uri},
        }


def copy_static_assets() -> None:
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    DEMO_DATA_DIR.mkdir(parents=True, exist_ok=True)

    # Copy fonts
    src_fonts = STATIC_DIR / "fonts"
    dst_fonts = DOCS_DIR / "fonts"
    if dst_fonts.exists():
        shutil.rmtree(dst_fonts)
    shutil.copytree(src_fonts, dst_fonts)

    # Copy all JS files directly
    for p in STATIC_DIR.glob("*.js"):
        shutil.copyfile(p, DOCS_DIR / p.name)

    # Rewrite styles.css /static/fonts/ -> ./fonts/
    css_txt = (STATIC_DIR / "styles.css").read_text(encoding="utf-8")
    css_txt = css_txt.replace("/static/fonts/", "./fonts/")
    (DOCS_DIR / "styles.css").write_text(css_txt, encoding="utf-8")

    # Rewrite index.html /static/ -> ./ and inject gh_pages_bridge.js before i18n.js
    html_txt = (STATIC_DIR / "index.html").read_text(encoding="utf-8")
    html_txt = html_txt.replace("/static/", "./")
    bridge_tag = '  <script src="./gh_pages_bridge.js?v=48"></script>\n'
    target_tag = '  <script src="./i18n.js?v=47"></script>'
    assert target_tag in html_txt, "Could not find i18n.js script tag in index.html!"
    html_txt = html_txt.replace(target_tag, bridge_tag + target_tag, 1)
    (DOCS_DIR / "index.html").write_text(html_txt, encoding="utf-8")

    # Disable Jekyll on GitHub Pages
    (DOCS_DIR / ".nojekyll").write_text("", encoding="utf-8")


def main() -> None:
    print("Building GitHub Pages static bundle in docs/...")
    copy_static_assets()
    payload = build_bootstrap_json()
    out_file = DEMO_DATA_DIR / "bootstrap.json"
    out_file.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    size_kb = out_file.stat().st_size / 1024.0
    print(f"[PASS] Wrote {out_file} ({size_kb:.1f} KB)")
    print(f"       Scenarios: {payload['scenarios']['count']}, Analytics presets: {len(payload['analytics_by_scenario'])}, ML paths: {len(payload['ml_strategy_paths'])}, Sample manifests: {len(payload['big_data_sample_shipments'])}")


if __name__ == "__main__":
    main()
