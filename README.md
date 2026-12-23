# AeroPost AI v2.7 — OWASP ASVS 5.0 Hardened Logistics Decision Support System

**Live Interactive Web App (GitHub Pages):** https://aduvjp2k3.github.io/aeropost-ai/  
*(Click **Thesis Advisor Quick Preview (Read-Only Guest)** or test Sandbox Login + 2FA QR directly in your browser — zero install required. Runs precomputed v2.7 Python telemetry with full interactive 3D Globe, 12-Scenario ISO 31000 Risk Manager, AI ML Strategy Studio, and Grounded Copilot + Red-Team Lab.)*

Full-stack Decision Support System evaluating **Finnair Air Cargo** operations through Helsinki-Vantaa Airport (HEL) and downstream impacts on **Posti Group**, built for the Haaga-Helia UAS Bachelor's Thesis.

## Key Capabilities & Engineering Architecture (v2.7)

- **Nordic Operations UI & Zero-CDN 60fps 3D Visualization Engine (`backend/static/viz3d.js`, `styles.css`, `i18n.js`)**:
  - Self-hosted `IBM Plex Sans` & `IBM Plex Mono` typography (zero external CDNs, zero inline CSS styles, `0` CSP violations), bilingual **English / Suomi (EN/FI)** localization, and **Nordic Light / Obsidian Dark** themes persisted strictly in `sessionStorage` (`localStorage.length === 0`).
  - **50,000-Manifest Command Center**: Orbitable **3D Helsinki-Vantaa Global Cargo Globe** with 60fps animated flight packets, camera presets, **`2021–2026` animated time-lapse scrubber**, 6-year seasonality heatmap, commodity donut, and clickable manifest rows that fly the 3D Globe or jump directly into live ML inference.
  - **ISO 31000 Risk Manager & 12-Scenario Referenced Library (`GET /api/scenarios`, `backend/risk_manager.py`)**: Persistent SQLite risk register paired with **12 primary-source-referenced stress & resilience scenarios (`SCN-01`–`SCN-12`)**, orbitable **3D VaR Tower Landscape** (showing dashed Inherent Exposure wireframes above solid Residual VaR cores), and RFC 4180 CSV export.
  - **AI ML Strategic Direction Studio (`backend/ml_strategy.py`)**: 5-model out-of-sample Model Arena (`Gradient Boosting Regressor` 3.82% MAPE vs. `12M Seasonal Naive` 4.52%), 500-path Monte Carlo fan, orbitable **3D 18-Route Strategy Cube (`CAGR × Yield × CO₂e`)**, and live 50K `HistGradientBoostingClassifier` shipment risk predictor.
  - **Mission Brief, Built-In 3-Layer Guide & Grounded Strategy Copilot**: Live data-synced stakeholder brief with `.md` export, collapsible contextual section guides + 9-step interactive tour, and EU AI Act Art. 50 grounded Copilot (`10/10` faithfulness & adversarial refusal).
- **OWASP ASVS 5.0 Level 2 Security Architecture (`backend/security.py`, `backend/main.py` — 22 REST Endpoints)**:
  - Salted `PBKDF2-HMAC-SHA256` at **600,000 iterations** (`V11.4.2`) + constant-time verify.
  - **160-bit RFC 6238 TOTP Two-Factor Authentication** (`V6.5/V6.6`) with dynamic QR generation.
  - **HttpOnly + SameSite=Lax JWT cookies** (`V3.3/V9`) with immediate server-side `jti` revocation on logout (`V7.4.1`) and Double-Submit `X-CSRF-Token` (`V3.5.1`).
  - **All 5 HTTP Security Headers** (`V3.4`), sliding-window rate limiter (`HTTP 429`), strict RBAC (`HTTP 403`), dual SQLite audit logs (`SecurityAuditLog` + `AiAuditLog`), and 2-layer EN/FI **GDPR Art. 25** header + cell-level PII CSV scanner (`HTTP 422`).
- **Quantitative, Complete-Quarter & GLEC v3.2 / EU ETS Pipeline (`backend/ml_engine.py`)**:
  - Complete-quarter resampling (`N = 23`, dropping partial Q4 2026) reporting raw `r = 0.923`, YoY `r = 0.709`, and EBIT `r = 0.809`.
  - Corridor-accurate GLEC v3.2 / ISO 14083 accounting separating intra-EEA EU ETS from extra-EEA ICAO CORSIA.

## Quick Start

### Option A — One-Click Windows Launcher (Recommended)
Double-click `start_aeropost.bat` or run:
```powershell
powershell -ExecutionPolicy Bypass -File .\start_aeropost.ps1
```
Opens **http://127.0.0.1:8010** (Web App) and **http://127.0.0.1:8010/docs** (Swagger UI — 22 endpoints).

### Option B — Manual Python Uvicorn Launch
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe main:app --host 127.0.0.1 --port 8010
```

## Automated Verification Suites (`16/16` Unit Tests + `10/10` Copilot Eval)
```powershell
cd backend
.\.venv\Scripts\python.exe -m unittest test_suite.py -v
.\.venv\Scripts\python.exe copilot_eval.py
```

## Local Sandbox Demo Accounts
| Role | Email | Password | TOTP Manual Secret | Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | `admin@posti.demo` | `Admin2026!` | `NBSWY3DPEB3W64TMMQ2GC3TBNR2XG2LP` | Full access + Risk CRUD + CSV upload + DB reset + global audit logs |
| **Analyst** | `analyst@posti.demo` | `Analyst2026!` | `KRSXG5CTMVRXEZLUNFXGO43FNR2GS3DF` | Dashboards + Risk create/update + Copilot + own-session audit logs (`403` on CSV/reset/delete) |
| **Guest (Advisor)** | 1-Click Guest Button | N/A | None | Read-only dashboards + offline Copilot + local risk preview + own-session logs |
