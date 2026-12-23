"""
AeroPost AI v2.4 — Publication-Grade Haaga-Helia Arial Figure Generator (300 DPI)

Generates Figures 1–6 in thesis_figures/ directly from the live ml_engine.py outputs using Arial font
and Nordic corporate palette (Finnair Navy #0B1560, Posti Orange #FF6B00, Nordic Teal #0F766E).
"""

from __future__ import annotations

from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.patches as patches
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from ml_engine import generate_baseline_dataset, run_analytics_engine

plt.rcParams["font.family"] = "sans-serif"
plt.rcParams["font.sans-serif"] = ["Arial", "DejaVu Sans"]
plt.rcParams["axes.edgecolor"] = "#CBD5E1"
plt.rcParams["axes.linewidth"] = 0.9

NAVY = "#0B1560"
NAVY_LIGHT = "#1E3A8A"
ORANGE = "#FF6B00"
TEAL = "#0F766E"
GREEN = "#059669"
RED = "#DC2626"
SLATE = "#334155"
MUTED = "#64748B"
BG_LIGHT = "#F8FAFC"

OUT_DIR = Path(__file__).resolve().parent.parent / "thesis_figures"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def _draw_box(ax, x, y, w, h, title, body, fc="#FFFFFF", ec=NAVY, title_color=NAVY, lw=1.4, fontsize_t=9.5, fontsize_b=8, body_offset=-0.012):
    box = patches.FancyBboxPatch(
        (x, y), w, h,
        boxstyle="round,pad=0.012,rounding_size=0.015",
        facecolor=fc, edgecolor=ec, linewidth=lw,
    )
    ax.add_patch(box)
    ax.text(x + w / 2, y + h - 0.022, title, ha="center", va="top", fontsize=fontsize_t, fontweight="bold", color=title_color)
    if body:
        ax.text(x + w / 2, y + h / 2 + body_offset, body, ha="center", va="center", fontsize=fontsize_b, color=SLATE, linespacing=1.35)


def make_fig1_architecture() -> None:
    fig, ax = plt.subplots(figsize=(10.5, 5.8), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    ax.text(0.5, 0.96, "AeroPost AI v2.7 — OWASP ASVS 5.0 Hardened Multi-Stack Architecture", ha="center", va="top", fontsize=13, fontweight="bold", color=NAVY)
    ax.text(0.5, 0.915, "Zero-CDN Bilingual EN/FI & Dark UI · FastAPI Security Perimeter · 50K SQL + Stacked ML · ISO 31000 Risk Manager · Grounded AI", ha="center", va="top", fontsize=8.4, color=MUTED)

    # Outer OWASP perimeter
    perim = patches.FancyBboxPatch((0.02, 0.04), 0.96, 0.84, boxstyle="round,pad=0.01,rounding_size=0.02", facecolor="#F1F5F9", edgecolor=NAVY, linewidth=1.6, linestyle="--")
    ax.add_patch(perim)
    ax.text(0.035, 0.855, "OWASP ASVS 5.0 Security Perimeter (Strict Zero-CDN CSP · X-Frame-Options: DENY · CORS Allowlist · Rate Limiter)", fontsize=8.2, fontweight="bold", color=NAVY)

    # Layer 1: Presentation
    _draw_box(ax, 0.04, 0.65, 0.92, 0.17, "1. Presentation Layer (Zero-CDN Pure Interactive SVG + React 18 / Compiled Tailwind · EN/FI & Light/Dark Theme)",
              "Login & 160-bit TOTP QR  |  9 Tabs: Mission Note, Risk Manager, AI ML Strategy, 50K Command Center & IQ1–IQ5\n"
              "Built-In Contextual Guides & 9-Step Tour  |  CSRF-Aware Fetch (zero localStorage)  |  Side-by-Side Explainable JSON",
              fc="#FFFFFF", ec=NAVY_LIGHT)

    # Layer 2: Security Middleware & API
    _draw_box(ax, 0.04, 0.44, 0.92, 0.16, "2. FastAPI REST API & Security Middleware (backend/main.py + backend/security.py — 21 Endpoints)",
              "PBKDF2-HMAC-SHA256 (600,000 iter)  ·  RFC 6238 TOTP MFA  ·  HttpOnly SameSite=Lax JWT + Server-Side jti Revocation\n"
              "Double-Submit X-CSRF-Token (POST/PATCH/DELETE)  ·  Server-Side RBAC (Admin/Analyst/Guest)  ·  2-Layer GDPR PII Scanner",
              fc="#EFF6FF", ec=NAVY)

    # Layer 3: Analytics, AI, Persistence (3 columns)
    _draw_box(ax, 0.04, 0.09, 0.29, 0.29, "3. ML Strategy, 50K & Risk Engines\n(ml_engine / ml_strategy / big_data / risk)",
              "• Stacked Ensemble (Ridge+RF+GBR)\n"
              "• 500-Path Monte Carlo P10–P90 Fan\n"
              "• 50K HistGradientBoosting Classifier\n"
              "• Residual Isolation Forest & GLEC\n"
              "• ISO 31000 5x5 Matrix & Stress Tests\n"
              "• 18-Route Growth/Yield Quadrant",
              fc="#FFFFFF", ec=TEAL, title_color=TEAL, body_offset=-0.036)

    _draw_box(ax, 0.355, 0.09, 0.29, 0.29, "4. Grounded AI Strategy Copilot\n(backend/copilot_service.py)",
              "• Google Gemini 2.5 Flash (temp 0.2)\n"
              "• Verified JSON Context Injection\n"
              "• Out-of-Scope / Injection Refusal\n"
              "• Deterministic Offline Fallback\n"
              "• Guest Quota Guard (OWASP API4)\n"
              "• EU AI Act Art. 50 Disclosure",
              fc="#FFF7ED", ec=ORANGE, title_color=ORANGE, body_offset=-0.036)

    _draw_box(ax, 0.67, 0.09, 0.29, 0.29, "5. SQLite / SQLAlchemy ORM\n(backend/database.py — 7 Tables)",
              "• UserAccount & RevokedToken (jti)\n"
              "• CargoRecord (70M canonical macro)\n"
              "• FlightShipment (50,000 manifests)\n"
              "• RiskRegisterItem (ISO 31000 VaR)\n"
              "• AiAuditLog & SecurityAuditLog\n"
              "• 15/15 Automated Verification Tests",
              fc="#FFFFFF", ec=NAVY, title_color=NAVY, body_offset=-0.036)

    # Arrows
    arrow_kw = dict(arrowstyle="-|>", color=NAVY, lw=1.4, mutation_scale=12)
    ax.annotate("", xy=(0.5, 0.605), xytext=(0.5, 0.65), arrowprops=arrow_kw)
    ax.annotate("", xy=(0.185, 0.385), xytext=(0.30, 0.44), arrowprops=arrow_kw)
    ax.annotate("", xy=(0.50, 0.385), xytext=(0.50, 0.44), arrowprops=arrow_kw)
    ax.annotate("", xy=(0.815, 0.385), xytext=(0.70, 0.44), arrowprops=arrow_kw)

    fig.tight_layout()
    fig.savefig(OUT_DIR / "fig1_secure_architecture.png", dpi=300, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def make_fig2_auth_flow() -> None:
    fig, ax = plt.subplots(figsize=(10.5, 5.2), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    ax.text(0.5, 0.96, "AeroPost AI v2.7 — Two-Factor Authentication, HttpOnly Cookie, RBAC & Logout Revocation", ha="center", va="top", fontsize=12.5, fontweight="bold", color=NAVY)

    steps = [
        (0.03, 0.56, 0.21, 0.30, "Step 1: Password Auth\nPOST /api/auth/login",
         "• Rate Limiter (5 / 300s)\n• PBKDF2-SHA256 (600k)\n• Constant-time verify\n• Uniform 401 on error\n→ 5m Pre-MFA JWT + QR", "#EFF6FF", NAVY),
        (0.275, 0.56, 0.21, 0.30, "Step 2: TOTP 2FA\nPOST /api/auth/verify-2fa",
         "• Scan 160-bit QR via\n  Google / MS Auth\n• RFC 6238 (±30s drift)\n• Rate Limiter (5 / 300s)\n→ 120m HttpOnly JWT", "#FFF7ED", ORANGE),
        (0.52, 0.56, 0.21, 0.30, "Step 3: API & RBAC\nCookies + X-CSRF-Token",
         "• HttpOnly JWT cookie\n  (zero localStorage XSS)\n• Double-Submit CSRF\n• Server-side RBAC\n  (Admin vs Analyst/Guest)", "#ECFDF5", TEAL),
        (0.765, 0.56, 0.205, 0.30, "Step 4: Safe Logout\nPOST /api/auth/logout",
         "• CSRF header verified\n• JWT jti inserted into\n  RevokedToken table\n• Cookies cleared\n→ Replay returns 401", "#FEF2F2", RED),
    ]
    for x, y, w, h, t, b, fc, ec in steps:
        _draw_box(ax, x, y, w, h, t, b, fc=fc, ec=ec, title_color=ec, fontsize_t=9, fontsize_b=7.8)

    arrow_kw = dict(arrowstyle="-|>", color=SLATE, lw=1.6, mutation_scale=13)
    for x1, x2 in [(0.242, 0.273), (0.487, 0.518), (0.732, 0.763)]:
        ax.annotate("", xy=(x2, 0.71), xytext=(x1, 0.71), arrowprops=arrow_kw)

    # Bottom governance bar
    _draw_box(ax, 0.03, 0.12, 0.44, 0.32, "Advisor Grading Shortcut: POST /api/auth/guest-demo",
              "• Rate-limited (10 / 300s) · 60-minute Read-Only Guest HttpOnly JWT\n"
              "• View all 9 tabs, 50K Explorer & ML Studio · Offline Copilot only\n"
              "• Admin/Risk mutations (/upload-csv, /reset-data, /risks) → HTTP 403\n"
              "• Audit logs scoped strictly to own session (ASVS 5.0 V8.2 / V16.2)",
              fc="#FFFFFF", ec=ORANGE, title_color=ORANGE, fontsize_t=9, fontsize_b=8)

    _draw_box(ax, 0.52, 0.12, 0.45, 0.32, "Immutable Security & AI Governance Audit Trail (SQLite)",
              "• SecurityAuditLog: LOGIN_FAILED, LOGIN_STEP1_OK, MFA_SUCCESS,\n"
              "  MFA_FAILED, RBAC_DENIED, CSRF_BLOCKED, GDPR_REJECTED, LOGOUT\n"
              "• AiAuditLog: username, role, model_used, question, grounded_context_json\n"
              "• Admin sees global ledger; Analyst/Guest see own-session events only",
              fc="#FFFFFF", ec=NAVY, title_color=NAVY, fontsize_t=9, fontsize_b=8)

    ax.annotate("", xy=(0.62, 0.445), xytext=(0.62, 0.555), arrowprops=dict(arrowstyle="<->", color=NAVY, lw=1.3))
    ax.annotate("", xy=(0.86, 0.445), xytext=(0.86, 0.555), arrowprops=dict(arrowstyle="-|>", color=RED, lw=1.3))

    fig.tight_layout()
    fig.savefig(OUT_DIR / "fig2_auth_2fa_rbac_flow.png", dpi=300, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def make_fig3_etl_erd() -> None:
    fig, ax = plt.subplots(figsize=(10.5, 5.5), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    ax.text(0.5, 0.96, "AeroPost AI v2.7 — ETL Pipeline, 2-Layer GDPR Art. 25 Gatekeeper & 7-Table SQLite Schema", ha="center", va="top", fontsize=12.2, fontweight="bold", color=NAVY)

    # Top ETL flow
    _draw_box(ax, 0.03, 0.62, 0.21, 0.26, "Macro & 50K Datasets\n(Zero-PII Schemas)",
              "11-Col Macro CSV (70M/144M)\n& 50,000-Row Operations CSV\n• 5 MB max upload cap\n• .csv extension allowlist", "#FFFFFF", NAVY_LIGHT, NAVY_LIGHT, fontsize_t=8.6, fontsize_b=7.6)
    _draw_box(ax, 0.28, 0.62, 0.28, 0.26, "2-Layer GDPR Gatekeeper\n(HTTP 422 on PII)",
              "1. Header scan: EN + FI keywords\n   (email, sähköposti, hetu, osoite…)\n2. Cell regex: emails & Finnish hetu\n3. Formula injection guard (=,+,-,@)", "#FEF2F2", RED, RED, fontsize_t=8.8, fontsize_b=7.6)
    _draw_box(ax, 0.60, 0.62, 0.37, 0.26, "Complete-Quarter Resampling & ML Prep\n(Pandas QE/Q + Indexed SQL)",
              "• Drops incomplete trailing quarters (<3 months)\n  → 70M baseline = N = 23 complete quarters\n• Indexed SQL GROUP BY across 50,000 manifests\n• Stacked Ensemble, 50K Classifier & ISO 31000 VaR", "#ECFDF5", TEAL, TEAL, fontsize_t=8.6, fontsize_b=7.5)

    akw = dict(arrowstyle="-|>", color=SLATE, lw=1.5, mutation_scale=12)
    ax.annotate("", xy=(0.278, 0.75), xytext=(0.242, 0.75), arrowprops=akw)
    ax.annotate("", xy=(0.598, 0.75), xytext=(0.562, 0.75), arrowprops=akw)

    # Bottom 7-table ERD
    ax.text(0.03, 0.54, "SQLite / SQLAlchemy 2.0 Relational Schema (7 Tables):", fontsize=9.5, fontweight="bold", color=NAVY)
    tables = [
        (0.02, 0.08, 0.132, 0.42, "UserAccount", "PK id\nUK username\nrole\npw_hash (600k)\ntotp (160-bit)\nmfa_enabled\nrevoked_at"),
        (0.16, 0.08, 0.145, 0.42, "CargoRecord", "PK id | UK date\nflights\nasia/eu/na_t\ntotal/belly/rfs\nposti_parcels\nposti_ebit\nco2_tons\ndata_source"),
        (0.313, 0.08, 0.155, 0.42, "FlightShipment\n(50,000 Rows)", "PK id | UK awb\ndate, year, mo\ncorridor, route\nmode, aircraft\ncommodity, hub\nweight, parcels\nload_f, rev, co2\ndelay, sla_stat"),
        (0.476, 0.08, 0.145, 0.42, "RiskRegisterItem\n(ISO 31000)", "PK id | UK code\ntitle, category\ncorridor, owner\ninh_L, inh_I\nres_L, res_I\nexposure_eur\nprogress, stat"),
        (0.629, 0.08, 0.125, 0.42, "AiAuditLog", "PK id\ntimestamp\nusername, role\nmodel_used\nquestion\ngrounded_json\npreview"),
        (0.762, 0.08, 0.115, 0.42, "SecurityAudit", "PK id\ntimestamp\nusername\nevent_type\ndetail"),
        (0.885, 0.08, 0.095, 0.42, "Revoked\nToken", "PK id\nUK jti\nrevoked_at\nexpires_at\n(V7.4.1)"),
    ]
    for x, y, w, h, name, fields in tables:
        _draw_box(ax, x, y, w, h, name, fields, fc="#FFFFFF", ec=NAVY, title_color=NAVY, fontsize_t=7.8, fontsize_b=6.7, body_offset=-0.032)

    fig.tight_layout()
    fig.savefig(OUT_DIR / "fig3_etl_gdpr_erd.png", dpi=300, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def make_fig4_regional_modes(df: pd.DataFrame, res: dict) -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 4.4), dpi=300)
    dates = pd.to_datetime(df["date"])

    # Left: Stacked Regional Corridors
    ax1.stackplot(
        dates,
        df["europe_tons"],
        df["north_atlantic_tons"],
        df["asia_tons"],
        labels=[
            f"Europe ({res['kpis']['corridors_12m']['europe']['share_pct']}%)",
            f"North Atlantic ({res['kpis']['corridors_12m']['north_atlantic']['share_pct']}%)",
            f"Asia ({res['kpis']['corridors_12m']['asia']['share_pct']}%)",
        ],
        colors=[NAVY, TEAL, ORANGE],
        alpha=0.88,
    )
    ax1.axvline(pd.Timestamp("2022-03-01"), color=RED, linestyle="--", linewidth=1.1, label="Mar 2022 Airspace Shock")
    ax1.set_title("A. Regional Cargo Corridors (2021–2026)", fontsize=11, fontweight="bold", color=NAVY)
    ax1.set_ylabel("Monthly Cargo (Metric Tons)", fontsize=9.5, color=SLATE)
    ax1.set_ylim(0, 20000)
    ax1.grid(axis="y", linestyle=":", alpha=0.6)
    ax1.legend(loc="upper left", fontsize=8, frameon=True, facecolor="white", ncol=2)
    ax1.tick_params(axis="x", rotation=25, labelsize=8.5)
    ax1.tick_params(axis="y", labelsize=8.5)

    # Right: Belly vs RFS Modal Split (Last 24 Months)
    last24 = df.iloc[-24:]
    x = np.arange(len(last24))
    ax2.bar(x, last24["belly_cargo_tons"], color=NAVY, label=f"Belly Cargo ({res['kpis']['belly_share_pct']}%)")
    ax2.bar(x, last24["rfs_truck_tons"], bottom=last24["belly_cargo_tons"], color=GREEN, label=f"RFS Truck ({res['kpis']['rfs_share_pct']}%)")
    ax2.set_title("B. Belly Cargo vs. RFS Split (Latest 24 Months)", fontsize=11, fontweight="bold", color=NAVY)
    ax2.set_ylabel("Monthly Tonnage (Metric Tons)", fontsize=9.5, color=SLATE)
    ax2.set_xticks(x[::4])
    ax2.set_xticklabels([d[:7] for d in last24["date"].iloc[::4]], rotation=25, fontsize=8.5)
    ax2.set_ylim(0, 19500)
    ax2.grid(axis="y", linestyle=":", alpha=0.6)
    ax2.legend(loc="upper left", fontsize=8.5, frameon=True, facecolor="white", ncol=2)
    ax2.tick_params(axis="y", labelsize=8.5)

    fig.suptitle(
        f"Finnair Helsinki-Vantaa Cargo Network & Modal Split — Latest 12M Total: {res['kpis']['cargo_12m_tons']:,.1f} t ({res['kpis']['cargo_yoy_pct']:+.2f}% YoY)",
        fontsize=11.5, fontweight="bold", color=NAVY, y=1.01,
    )
    fig.tight_layout()
    fig.savefig(OUT_DIR / "fig4_regional_modes.png", dpi=300, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def make_fig5_correlation(res: dict) -> None:
    q = pd.DataFrame(res["series"]["quarterly"])
    corr = res["correlation"]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 4.4), dpi=300)

    # Left: Scatter Plot + OLS line
    x = q["total_cargo_tons"].to_numpy()
    y = q["posti_intl_parcels_k"].to_numpy()
    slope, intercept = np.polyfit(x, y, 1)
    xs = np.linspace(x.min(), x.max(), 50)
    ax1.scatter(x, y, color=ORANGE, edgecolor="white", s=58, zorder=3, label=f"Complete Quarters (N={corr['complete_quarters_n']})")
    ax1.plot(xs, slope * xs + intercept, color=NAVY, linestyle="--", linewidth=1.8, label=f"OLS Fit (r={corr['cargo_vs_parcels_r']}, R²={corr['cargo_vs_parcels_r2']})")
    ax1.set_title("A. Complete-Quarter Cargo vs. Posti Parcels", fontsize=11, fontweight="bold", color=NAVY)
    ax1.set_xlabel("Quarterly Finnair Cargo (Metric Tons)", fontsize=9.5, color=SLATE)
    ax1.set_ylabel("Posti Intl Parcels (Thousands, Proxy)", fontsize=9.5, color=SLATE)
    ax1.grid(linestyle=":", alpha=0.6)
    ax1.legend(loc="upper left", fontsize=8.5, frameon=True, facecolor="white")
    ax1.text(
        0.97, 0.06,
        f"Raw r = {corr['cargo_vs_parcels_r']} (p < 0.001)\nYoY seasonal-adj r = {corr['cargo_vs_parcels_yoy_r']} (p = {corr['cargo_vs_parcels_yoy_p']:.4f})\nExcluded {corr['dropped_partial_quarters']} partial trailing quarter",
        transform=ax1.transAxes, ha="right", va="bottom", fontsize=7.8,
        bbox=dict(boxstyle="round,pad=0.35", facecolor="#F8FAFC", edgecolor="#CBD5E1"),
    )

    # Right: Dual Axis Cargo vs EBIT Margin
    idx = np.arange(len(q))
    bars = ax2.bar(idx, q["total_cargo_tons"], color=NAVY, alpha=0.82, label="Quarterly Cargo (t)")
    ax2.set_ylabel("Quarterly Finnair Cargo (t)", fontsize=9.5, color=NAVY)
    ax2.set_xticks(idx[::3])
    ax2.set_xticklabels(q["quarter"].iloc[::3], rotation=30, fontsize=8)
    ax2.grid(axis="y", linestyle=":", alpha=0.5)

    ax2b = ax2.twinx()
    line = ax2b.plot(idx, q["posti_ebit_margin_pct"], color=ORANGE, marker="o", markersize=4, linewidth=2.1, label=f"Posti EBIT Margin % (r={corr['cargo_vs_ebit_r']})")
    ax2b.set_ylabel("Posti Operating EBIT Margin (%)", fontsize=9.5, color=ORANGE)
    ax2.set_title("B. Quarterly Cargo Tonnage vs. Posti EBIT Margin", fontsize=11, fontweight="bold", color=NAVY)

    handles = [bars, line[0]]
    labels = ["Quarterly Cargo (t)", f"Posti EBIT Margin % (r={corr['cargo_vs_ebit_r']})"]
    ax2.legend(handles, labels, loc="upper left", fontsize=8.3, frameon=True, facecolor="white")

    fig.tight_layout()
    fig.savefig(OUT_DIR / "fig5_posti_correlation.png", dpi=300, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def make_fig6_forecast(res: dict) -> None:
    m = pd.DataFrame(res["series"]["monthly"])
    f = pd.DataFrame(res["series"]["forecast"])
    fc = res["forecast_metrics"]

    fig, ax = plt.subplots(figsize=(10.8, 4.6), dpi=300)
    m_dates = pd.to_datetime(m["date"])
    f_dates = pd.to_datetime(f["date"])

    ax.plot(m_dates, m["total_cargo_tons"], color=NAVY, linewidth=2.0, label="Historical Cargo (70M Proxy Baseline)")
    ax.plot(m_dates, m["fitted_cargo_tons"], color="#94A3B8", linewidth=1.2, linestyle=":", label="Fourier Ridge In-Sample Fit")

    anoms = m[m["is_anomaly"]]
    ax.scatter(pd.to_datetime(anoms["date"]), anoms["total_cargo_tons"], color=RED, s=55, zorder=5, label=f"Residual Isolation Forest Anomalies (n={len(anoms)})")
    for _, row in anoms.iterrows():
        dy = 9 if row["date"][:7] in ("2021-04", "2024-03") else -14
        ax.annotate(row["date"][:7], (pd.Timestamp(row["date"]), row["total_cargo_tons"]), textcoords="offset points", xytext=(0, dy), ha="center", fontsize=7.8, fontweight="bold", color=RED)

    # Connect forecast cleanly from last historical point
    conn_dates = [m_dates.iloc[-1]] + list(f_dates)
    conn_base = [m["total_cargo_tons"].iloc[-1]] + list(f["baseline_tons"])
    conn_shock = [m["total_cargo_tons"].iloc[-1]] + list(f["shocked_tons"])

    ax.axvline(m_dates.iloc[-1], color=MUTED, linestyle="--", linewidth=1.1)
    ax.plot(conn_dates, conn_base, color=TEAL, linewidth=2.2, linestyle="--", label=f"12M Baseline Forecast ({fc['baseline_horizon_total_tons']:,.1f} t)")
    ax.plot(conn_dates, conn_shock, color=ORANGE, linewidth=2.5, label=f"-20% Shock Scenario ({fc['shocked_horizon_total_tons']:,.1f} t)")
    ax.fill_between(conn_dates, conn_shock, conn_base, color=ORANGE, alpha=0.12)

    ax.set_title("Benchmarked Fourier Ridge Forecast, -20% Capacity Shock & Residual-Based Anomaly Detection", fontsize=11.5, fontweight="bold", color=NAVY)
    ax.set_ylabel("Monthly Air Cargo (Metric Tons)", fontsize=9.5, color=SLATE)
    ax.grid(linestyle=":", alpha=0.6)
    ax.legend(loc="upper left", fontsize=8.3, frameon=True, facecolor="white", ncol=2)

    bench_txt = (
        f"12M Holdout Backtest Benchmark:\n"
        f"• Fourier Ridge:   MAPE {fc['ridge_backtest_mape_pct']}% | RMSE {fc['ridge_backtest_rmse_tons']:,.1f} t | MASE {fc['ridge_backtest_mase']}\n"
        f"• Seasonal Naive: MAPE {fc['seasonal_naive_mape_pct']}% | RMSE {fc['seasonal_naive_rmse_tons']:,.1f} t | MASE {fc['seasonal_naive_mase']}"
    )
    ax.set_ylim(7500, 18200)
    ax.text(
        0.54, 0.04, bench_txt, transform=ax.transAxes, fontsize=8,
        bbox=dict(boxstyle="round,pad=0.4", facecolor="#F8FAFC", edgecolor=NAVY_LIGHT),
    )

    fig.tight_layout()
    fig.savefig(OUT_DIR / "fig6_forecast_anomalies.png", dpi=300, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def main() -> None:
    df = generate_baseline_dataset()
    res = run_analytics_engine(df, horizon_months=12, capacity_shock_pct=-20.0, rfs_shift_pct=15.0, eu_ets_price_eur=85.0, posti_hub_share_pct=15.0)
    make_fig1_architecture()
    make_fig2_auth_flow()
    make_fig3_etl_erd()
    make_fig4_regional_modes(df, res)
    make_fig5_correlation(res)
    make_fig6_forecast(res)
    print(f"Generated 6 publication-grade 300-DPI Arial figures in {OUT_DIR}")


if __name__ == "__main__":
    main()
