import React, { useCallback, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Download,
  Leaf,
  Lock,
  LogOut,
  Plane,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Upload,
} from "lucide-react";
import { api } from "./api";

const fmtNum = (n, digits = 1) =>
  Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const fmtEur = (n) => `€${Math.round(Number(n || 0)).toLocaleString("en-US")}`;

function SeverityBadge({ severity }) {
  const styles =
    severity === "High"
      ? "bg-red-100 text-red-800 border-red-200"
      : severity === "Medium"
      ? "bg-amber-100 text-amber-800 border-amber-200"
      : "bg-emerald-100 text-emerald-800 border-emerald-200";
  return (
    <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full border ${styles}`}>
      {severity}
    </span>
  );
}

function LoginPortal({ onAuthenticated }) {
  const [step, setStep] = useState(1);
  const [username, setUsername] = useState("admin@posti.demo");
  const [password, setPassword] = useState("Admin2026!");
  const [preMfa, setPreMfa] = useState(null);
  const [totpCode, setTotpCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleStep1(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.login(username, password);
      setPreMfa(res);
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleStep2(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.verify2fa(preMfa.pre_mfa_token, totpCode);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleGuest() {
    setError("");
    setLoading(true);
    try {
      const res = await api.guestDemo();
      onAuthenticated(res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-finnair via-slate-900 to-slate-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-finnair text-white px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Plane className="w-6 h-6 text-posti" />
              <span className="font-bold text-xl tracking-tight">AeroPost AI</span>
            </div>
            <span className="text-xs font-semibold bg-white/15 px-2.5 py-1 rounded-full">
              v2.4 · OWASP ASVS 5.0
            </span>
          </div>
          <p className="text-xs text-slate-200 mt-2">
            Finnair Air Cargo &amp; Posti Group Decision Support System
          </p>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3.5 py-2.5 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleStep1} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Corporate Email
                </label>
                <input
                  type="email"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-finnair"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Password (PBKDF2-SHA256 · 600,000 iter)
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-finnair"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-finnair hover:bg-finnair-light text-white font-semibold py-2.5 rounded-lg text-sm transition disabled:opacity-60"
              >
                {loading ? "Verifying credentials..." : "Continue to RFC 6238 TOTP 2FA"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleStep2} className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                <p className="text-xs font-semibold text-finnair mb-2">
                  Scan with Google Authenticator or Microsoft Authenticator
                </p>
                {preMfa?.qr_code_data_uri && (
                  <img
                    src={preMfa.qr_code_data_uri}
                    alt="RFC 6238 TOTP QR Code"
                    className="mx-auto w-40 h-40 rounded-lg border border-slate-200 bg-white p-1"
                  />
                )}
                <p className="text-[11px] text-slate-500 mt-2">
                  Account: <span className="font-mono font-semibold">{preMfa?.username}</span> ({preMfa?.role})
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  6-Digit Rotating TOTP Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="123456"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-center tracking-widest font-mono text-lg focus:outline-none focus:ring-2 focus:ring-finnair"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setTotpCode("");
                    setError("");
                  }}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-finnair hover:bg-finnair-light text-white font-semibold py-2.5 rounded-lg text-sm transition disabled:opacity-60"
                >
                  {loading ? "Verifying TOTP..." : "Verify 2FA & Sign In"}
                </button>
              </div>
            </form>
          )}

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-2 text-slate-400">Thesis Grading Shortcut</span>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGuest}
            className="w-full bg-posti hover:bg-posti-dark text-white font-semibold py-2.5 rounded-lg text-sm transition disabled:opacity-60"
          >
            Thesis Advisor Quick Preview (Read-Only Guest)
          </button>

          <div className="bg-slate-50 rounded-lg p-3 text-[11px] text-slate-600 space-y-1 border border-slate-200">
            <div className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-finnair" />
              Local Sandbox Demo Accounts (RFC 6238 TOTP)
            </div>
            <div>
              <strong>Admin:</strong> <code>admin@posti.demo</code> / <code>Admin2026!</code> · Key:{" "}
              <code>NBSWY3DPEB3W64TMMQ2GC3TBNR2XG2LP</code>
            </div>
            <div>
              <strong>Analyst:</strong> <code>analyst@posti.demo</code> / <code>Analyst2026!</code> · Key:{" "}
              <code>KRSXG5CTMVRXEZLUNFXGO43FNR2GS3DF</code>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState("network");
  const [params, setParams] = useState({
    horizon_months: 12,
    capacity_shock_pct: 0,
    rfs_shift_pct: 5,
    eu_ets_price_eur: 85,
    posti_hub_share_pct: 15,
  });
  const [analytics, setAnalytics] = useState(null);
  const [auditData, setAuditData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState(null);

  // Copilot state
  const [question, setQuestion] = useState(
    "Summarize the main operational risks, benchmarked forecast, and intra-EEA EU ETS carbon savings for Posti Group."
  );
  const [copilotRes, setCopilotRes] = useState(null);
  const [copilotLoading, setCopilotLoading] = useState(false);

  const loadAnalytics = useCallback(async (p) => {
    setLoading(true);
    try {
      const data = await api.analytics(p);
      setAnalytics(data);
    } catch (err) {
      if (err.status === 401) setUser(null);
      else setBanner({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAudits = useCallback(async () => {
    try {
      const data = await api.auditLogs();
      setAuditData(data);
    } catch (err) {
      if (err.status === 401) setUser(null);
    }
  }, []);

  useEffect(() => {
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      loadAnalytics(params);
    }, 140);
    return () => clearTimeout(timer);
  }, [user, params, loadAnalytics]);

  useEffect(() => {
    if (user && activeTab === "governance") {
      loadAudits();
    }
  }, [user, activeTab, loadAudits]);

  async function handleLogout() {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setAnalytics(null);
      setCopilotRes(null);
    }
  }

  async function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBanner(null);
    try {
      const res = await api.uploadCsv(file);
      setBanner({ type: "success", text: `Imported ${res.rows_imported} verified rows (${res.data_source}).` });
      loadAnalytics(params);
      loadAudits();
    } catch (err) {
      setBanner({ type: "error", text: `HTTP ${err.status || ""}: ${err.message}` });
      loadAudits();
    } finally {
      e.target.value = "";
    }
  }

  async function handleReset() {
    setBanner(null);
    try {
      const res = await api.resetData();
      setBanner({ type: "success", text: `Baseline restored (${res.rows_restored} monthly rows).` });
      loadAnalytics(params);
      loadAudits();
    } catch (err) {
      setBanner({ type: "error", text: `HTTP ${err.status || ""}: ${err.message}` });
      loadAudits();
    }
  }

  async function handleAskCopilot(e) {
    e.preventDefault();
    if (!question.trim()) return;
    setCopilotLoading(true);
    setBanner(null);
    try {
      const res = await api.copilot({ question, ...params });
      setCopilotRes(res);
      loadAudits();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    } finally {
      setCopilotLoading(false);
    }
  }

  function handleExportJson() {
    if (!analytics) return;
    const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), user, analytics, copilotRes }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aeropost_ai_v2_4_executive_report.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!authChecked) {
    return <div className="min-h-screen flex items-center justify-center text-slate-600 text-sm">Initializing secure session...</div>;
  }

  if (!user) {
    return <LoginPortal onAuthenticated={(u) => setUser(u)} />;
  }

  const kpis = analytics?.kpis;
  const corr = analytics?.correlation;
  const fc = analytics?.forecast_metrics;
  const carb = analytics?.carbon_ets;
  const combinedForecast = analytics
    ? [
        ...analytics.series.monthly.slice(-18).map((m) => ({
          date: m.date.slice(0, 7),
          actual: m.total_cargo_tons,
          anomaly: m.is_anomaly ? m.total_cargo_tons : null,
        })),
        ...analytics.series.forecast.map((f) => ({
          date: f.date.slice(0, 7),
          baseline: f.baseline_tons,
          shocked: f.shocked_tons,
        })),
      ]
    : [];

  const tabs = [
    { id: "network", label: "1. Network & Modes (IQ1)", icon: Plane },
    { id: "posti", label: "2. Posti Correlator (IQ2)", icon: Activity },
    { id: "forecast", label: "3. ML, Carbon & Risks (IQ3)", icon: TrendingUp },
    { id: "copilot", label: "4. AI Strategy Copilot (IQ4)", icon: Bot },
    { id: "governance", label: "5. Security & Audit Logs (IQ5)", icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-finnair text-white px-5 py-3 shadow-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Plane className="w-6 h-6 text-posti" />
          <div>
            <div className="font-bold text-lg leading-tight">AeroPost AI v2.4</div>
            <div className="text-[11px] text-slate-200">
              Helsinki-Vantaa Air Cargo &amp; Posti Group Decision Support System
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="bg-emerald-500/20 border border-emerald-300/40 text-emerald-100 px-2.5 py-1 rounded-full font-semibold">
            2FA + HttpOnly + Revocable JWT + RBAC
          </span>
          <span className="bg-white/10 px-2.5 py-1 rounded-full">
            {user.username} · <strong className="uppercase text-posti">{user.role}</strong>
          </span>
          <button
            onClick={handleExportJson}
            className="bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
          <button
            onClick={handleLogout}
            className="bg-red-500/80 hover:bg-red-600 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-semibold"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Sidebar */}
        <aside className="w-full lg:w-72 bg-white border-r border-slate-200 p-4 space-y-5 shrink-0">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              What-If Scenario Sliders
            </h2>
            <div className="space-y-3.5 text-xs">
              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Forecast Horizon</span>
                  <span className="text-finnair">{params.horizon_months} months</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={36}
                  step={3}
                  value={params.horizon_months}
                  onChange={(e) => setParams({ ...params, horizon_months: Number(e.target.value) })}
                  className="w-full accent-finnair"
                />
              </div>
              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Capacity Shock</span>
                  <span className={params.capacity_shock_pct < 0 ? "text-red-600" : "text-finnair"}>
                    {params.capacity_shock_pct > 0 ? "+" : ""}
                    {params.capacity_shock_pct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={-40}
                  max={40}
                  step={5}
                  value={params.capacity_shock_pct}
                  onChange={(e) => setParams({ ...params, capacity_shock_pct: Number(e.target.value) })}
                  className="w-full accent-posti"
                />
              </div>
              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Intra-EEA Air → RFS Shift</span>
                  <span className="text-emerald-700">{params.rfs_shift_pct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={params.rfs_shift_pct}
                  onChange={(e) => setParams({ ...params, rfs_shift_pct: Number(e.target.value) })}
                  className="w-full accent-emerald-600"
                />
              </div>
              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>EU ETS Carbon Price</span>
                  <span className="text-emerald-700">€{params.eu_ets_price_eur}/t</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={200}
                  step={5}
                  value={params.eu_ets_price_eur}
                  onChange={(e) => setParams({ ...params, eu_ets_price_eur: Number(e.target.value) })}
                  className="w-full accent-emerald-600"
                />
              </div>
              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Posti Hub Cargo Share</span>
                  <span className="text-posti">{params.posti_hub_share_pct}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={50}
                  step={1}
                  value={params.posti_hub_share_pct}
                  onChange={(e) => setParams({ ...params, posti_hub_share_pct: Number(e.target.value) })}
                  className="w-full accent-posti"
                />
              </div>
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Admin Data Governance Panel */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Data Ingestion &amp; GDPR Gatekeeper
            </h2>
            <p className="text-[11px] text-slate-500">
              Admin-only (RBAC). Blocks English/Finnish PII headers &amp; cell-level emails/hetu (HTTP 422).
            </p>
            <label className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-finnair text-finnair text-xs font-semibold cursor-pointer hover:bg-slate-50">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload CSV Dataset</span>
              <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
            </label>
            <button
              onClick={handleReset}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reset 70M Baseline
            </button>
            {user.role !== "admin" && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                Signed in as <strong>{user.role}</strong>: upload/reset buttons still hit server-side RBAC and will return HTTP 403 (logged to SecurityAuditLog).
              </p>
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 p-5 space-y-5 overflow-x-hidden">
          {analytics?.meta?.is_proxy_baseline && (
            <div className="bg-blue-50 border border-blue-200 text-blue-900 text-xs rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
              <span>
                <strong>Data Provenance Notice:</strong> Running on the bundled 70-month schema-aligned proxy baseline ({analytics.meta.date_start} to {analytics.meta.date_end}; {analytics.meta.complete_quarters_count} complete quarters, {analytics.meta.dropped_partial_quarters} partial quarter excluded). Upload audited corporate CSVs via Admin before live procurement decisions.
              </span>
            </div>
          )}

          {banner && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold border ${
                banner.type === "error"
                  ? "bg-red-50 border-red-200 text-red-800"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800"
              }`}
            >
              {banner.text}
            </div>
          )}

          {/* Top KPI Row */}
          {kpis && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="text-xs text-slate-500 font-semibold">Finnair Cargo (Latest 12M)</div>
                <div className="text-2xl font-bold text-finnair mt-1">{fmtNum(kpis.cargo_12m_tons)} t</div>
                <div className="text-xs text-emerald-700 font-semibold mt-1">
                  {kpis.cargo_yoy_pct >= 0 ? "+" : ""}
                  {kpis.cargo_yoy_pct}% YoY · {kpis.flights_12m.toLocaleString()} flights
                </div>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="text-xs text-slate-500 font-semibold">Belly vs. RFS Modal Split</div>
                <div className="text-2xl font-bold text-finnair mt-1">
                  {kpis.belly_share_pct}% / {kpis.rfs_share_pct}%
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Belly {fmtNum(kpis.belly_12m_tons)} t · RFS {fmtNum(kpis.rfs_12m_tons)} t
                </div>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="text-xs text-slate-500 font-semibold">
                  Posti Quarterly Correlation (N={corr.complete_quarters_n})
                </div>
                <div className="text-2xl font-bold text-posti mt-1">r = {corr.cargo_vs_parcels_r}</div>
                <div className="text-xs text-slate-600 mt-1">
                  R² = {corr.cargo_vs_parcels_r2} · YoY r = {corr.cargo_vs_parcels_yoy_r} · EBIT r = {corr.cargo_vs_ebit_r}
                </div>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="text-xs text-slate-500 font-semibold">
                  Posti Intra-EEA EU ETS Savings ({carb.posti_hub_share_pct}% share)
                </div>
                <div className="text-2xl font-bold text-emerald-700 mt-1">{fmtEur(carb.ets_cost_saved_posti_eur)}/yr</div>
                <div className="text-xs text-slate-600 mt-1">
                  {fmtNum(carb.co2_saved_posti_tons)} t CO₂e (Hub: {fmtEur(carb.ets_cost_saved_hub_eur)}/yr)
                </div>
              </div>
            </div>
          )}

          {/* Navigation Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                    active
                      ? "bg-finnair text-white shadow-sm"
                      : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {loading && !analytics && <div className="text-sm text-slate-500">Computing analytics...</div>}

          {/* TAB 1: Network & Modes */}
          {activeTab === "network" && analytics && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {["europe", "asia", "north_atlantic"].map((key) => {
                  const c = kpis.corridors_12m[key];
                  const label = key === "north_atlantic" ? "North Atlantic" : key[0].toUpperCase() + key.slice(1);
                  return (
                    <div key={key} className="bg-white rounded-xl border border-slate-200 p-4">
                      <div className="text-xs font-semibold text-slate-500">{label} Corridor (12M)</div>
                      <div className="text-xl font-bold text-finnair mt-1">
                        {fmtNum(c.tons)} t ({c.share_pct}%)
                      </div>
                      <div className={`text-xs font-semibold mt-1 ${c.yoy_pct >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                        {c.yoy_pct >= 0 ? "+" : ""}
                        {c.yoy_pct}% YoY
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="text-sm font-bold text-finnair mb-3">Regional Cargo Corridors (Metric Tons)</h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics.series.monthly}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tickFormatter={(d) => d.slice(0, 7)} tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Area type="monotone" dataKey="europe_tons" stackId="1" stroke="#0B1560" fill="#0B1560" name="Europe" />
                        <Area type="monotone" dataKey="asia_tons" stackId="1" stroke="#FF6B00" fill="#FF6B00" name="Asia" />
                        <Area type="monotone" dataKey="north_atlantic_tons" stackId="1" stroke="#0F766E" fill="#0F766E" name="North Atlantic" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="text-sm font-bold text-finnair mb-3">Belly Cargo vs. Road Feeder Service (RFS)</h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.series.monthly.slice(-24)}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tickFormatter={(d) => d.slice(2, 7)} tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="belly_cargo_tons" stackId="m" fill="#0B1560" name="Belly Cargo (t)" />
                        <Bar dataKey="rfs_truck_tons" stackId="m" fill="#10B981" name="RFS Truck (t)" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Posti Impact Correlator */}
          {activeTab === "posti" && analytics && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-bold text-finnair mb-1">
                  Complete-Quarter Scatter: Finnair Cargo vs. Posti Parcels (N={corr.complete_quarters_n})
                </h3>
                <p className="text-xs text-slate-500 mb-3">
                  Raw r = {corr.cargo_vs_parcels_r} (p = {corr.cargo_vs_parcels_p}) · Seasonal-adjusted YoY r = {corr.cargo_vs_parcels_yoy_r}
                </p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" dataKey="total_cargo_tons" name="Finnair Cargo (t)" tick={{ fontSize: 11 }} />
                      <YAxis type="number" dataKey="posti_intl_parcels_k" name="Posti Parcels (k)" tick={{ fontSize: 11 }} />
                      <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                      <Scatter name="Complete Quarters" data={analytics.series.quarterly} fill="#FF6B00" />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-bold text-finnair mb-1">
                  Quarterly Finnair Cargo vs. Posti EBIT Margin (%)
                </h3>
                <p className="text-xs text-slate-500 mb-3">
                  EBIT Correlation r = {corr.cargo_vs_ebit_r} (R² = {corr.cargo_vs_ebit_r2}, p = {corr.cargo_vs_ebit_p})
                </p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={analytics.series.quarterly}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="quarter" tick={{ fontSize: 10 }} />
                      <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="right" orientation="right" unit="%" tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Bar yAxisId="left" dataKey="total_cargo_tons" fill="#0B1560" name="Quarterly Cargo (t)" />
                      <Line yAxisId="right" type="monotone" dataKey="posti_ebit_margin_pct" stroke="#FF6B00" strokeWidth={2.5} name="Posti EBIT (%)" />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ML Forecast, Anomalies, GLEC Carbon & Risk Matrix */}
          {activeTab === "forecast" && analytics && (
            <div className="space-y-5">
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-finnair">
                      Benchmarked Fourier Ridge Forecast ({fc.horizon_months}M) &amp; Residual Anomalies
                    </h3>
                    <p className="text-xs text-slate-500">
                      Fourier Ridge MAPE <strong>{fc.ridge_backtest_mape_pct}%</strong> (MASE {fc.ridge_backtest_mase}) vs. Seasonal Naive MAPE <strong>{fc.seasonal_naive_mape_pct}%</strong> (MASE {fc.seasonal_naive_mase})
                    </p>
                  </div>
                  <div className="text-xs bg-slate-100 px-3 py-1.5 rounded-lg">
                    Baseline: <strong>{fmtNum(fc.baseline_horizon_total_tons)} t</strong> · Shocked:{" "}
                    <strong className="text-posti">{fmtNum(fc.shocked_horizon_total_tons)} t</strong>
                  </div>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={combinedForecast}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="actual" stroke="#0B1560" strokeWidth={2} dot={false} name="Actual Cargo (t)" />
                      <Line type="monotone" dataKey="baseline" stroke="#0F766E" strokeWidth={2} strokeDasharray="5 5" name="Baseline Forecast" />
                      <Line type="monotone" dataKey="shocked" stroke="#FF6B00" strokeWidth={2.5} name="Shock Scenario" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                    <Leaf className="w-4 h-4" /> GLEC v3.2 / EU ETS Corridor Carbon Engine
                  </div>
                  <p className="text-xs text-slate-600">{carb.methodology}</p>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="bg-slate-50 p-3 rounded-lg border">
                      <div className="text-slate-500">Intra-EEA Eligible Belly (EU ETS)</div>
                      <div className="font-bold text-finnair text-base">{fmtNum(carb.eligible_intra_eu_belly_12m_tons)} t</div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border">
                      <div className="text-slate-500">Long-Haul Belly (CORSIA)</div>
                      <div className="font-bold text-slate-800 text-base">{fmtNum(carb.long_haul_corsia_belly_12m_tons)} t</div>
                    </div>
                    <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-200">
                      <div className="text-emerald-800">Hub-Wide Intra-EEA Savings</div>
                      <div className="font-bold text-emerald-900 text-base">{fmtEur(carb.ets_cost_saved_hub_eur)}/yr</div>
                      <div className="text-[11px] text-emerald-700">{fmtNum(carb.co2_saved_hub_tons)} t CO₂e avoided</div>
                    </div>
                    <div className="bg-orange-50 p-3 rounded-lg border border-orange-200">
                      <div className="text-orange-900">Posti-Attributed ({carb.posti_hub_share_pct}%)</div>
                      <div className="font-bold text-posti text-base">{fmtEur(carb.ets_cost_saved_posti_eur)}/yr</div>
                      <div className="text-[11px] text-orange-800">{fmtNum(carb.co2_saved_posti_tons)} t CO₂e avoided</div>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="text-sm font-bold text-finnair mb-3">ISO 31000 Dynamic Supply Chain Risk Matrix</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="p-2">Risk Factor</th>
                          <th className="p-2">Score</th>
                          <th className="p-2">Severity</th>
                          <th className="p-2">Mitigation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {analytics.risk_matrix.map((r) => (
                          <tr key={r.risk_factor}>
                            <td className="p-2 font-semibold text-slate-800">{r.risk_factor}</td>
                            <td className="p-2 font-mono">{r.score}/25</td>
                            <td className="p-2"><SeverityBadge severity={r.severity} /></td>
                            <td className="p-2 text-slate-600">{r.mitigation}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AI Strategy Copilot */}
          {activeTab === "copilot" && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-finnair flex items-center gap-2">
                    <Bot className="w-4 h-4 text-posti" /> Grounded AI Strategy Copilot
                  </h3>
                  <span className="text-[11px] bg-blue-50 text-blue-800 px-2 py-0.5 rounded-full font-semibold">
                    EU AI Act Art. 50 Compliant
                  </span>
                </div>
                <form onSubmit={handleAskCopilot} className="space-y-3">
                  <textarea
                    rows={3}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-finnair"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Summarize Posti correlation & EBIT margin exposure",
                      "Explain intra-EEA EU ETS carbon savings vs CORSIA",
                      "Compare Fourier Ridge vs Seasonal Naive forecast & anomalies",
                    ].map((preset) => (
                      <button
                        type="button"
                        key={preset}
                        onClick={() => setQuestion(preset)}
                        className="text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1 rounded-full"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={copilotLoading}
                    className="bg-finnair hover:bg-finnair-light text-white text-xs font-semibold px-4 py-2 rounded-lg disabled:opacity-60"
                  >
                    {copilotLoading ? "Generating grounded briefing..." : "Generate Grounded Executive Briefing"}
                  </button>
                </form>

                {copilotRes && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Model: <strong>{copilotRes.model_used}</strong></span>
                      <span>Audit ID #{copilotRes.audit_id}</span>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed">
                      {copilotRes.answer}
                    </pre>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
                <h3 className="text-sm font-bold text-finnair">
                  Explainable AI: Verified JSON Grounding Context
                </h3>
                <p className="text-xs text-slate-500">
                  Displayed alongside every narrative to counter automation over-reliance (Bansal et al. 2021).
                </p>
                <pre className="bg-slate-900 text-emerald-300 text-[11px] p-3 rounded-lg overflow-auto max-h-96 font-mono">
                  {JSON.stringify(copilotRes?.grounded_context || analytics?.kpis || {}, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 5: Security & Dual SQL Audit Logs */}
          {activeTab === "governance" && auditData && (
            <div className="space-y-5">
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-bold text-finnair mb-2 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> OWASP ASVS 5.0 Live Verification Matrix
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="p-2">ASVS 5.0</th>
                        <th className="p-2">Area</th>
                        <th className="p-2">Verified Control</th>
                        <th className="p-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditData.asvs_5_0_matrix.map((row) => (
                        <tr key={row.domain}>
                          <td className="p-2 font-mono font-bold text-finnair">{row.domain}</td>
                          <td className="p-2 font-semibold">{row.area}</td>
                          <td className="p-2 text-slate-600">{row.control}</td>
                          <td className="p-2">
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="text-sm font-bold text-finnair mb-1">
                    SecurityAuditLog ({auditData.scope === "global_admin_view" ? "Admin Global View" : "Own-Session Scoped"})
                  </h3>
                  <div className="overflow-auto max-h-72 mt-2">
                    <table className="w-full text-[11px] text-left">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="p-1.5">Event</th>
                          <th className="p-1.5">User</th>
                          <th className="p-1.5">Detail</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {auditData.security_logs.map((s) => (
                          <tr key={s.id}>
                            <td className="p-1.5 font-mono font-bold text-finnair">{s.event_type}</td>
                            <td className="p-1.5">{s.username}</td>
                            <td className="p-1.5 text-slate-600">{s.detail}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <h3 className="text-sm font-bold text-finnair mb-1">AiAuditLog (EU AI Act Art. 50)</h3>
                  <div className="overflow-auto max-h-72 mt-2">
                    <table className="w-full text-[11px] text-left">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="p-1.5">Model</th>
                          <th className="p-1.5">User</th>
                          <th className="p-1.5">Question</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {auditData.ai_logs.map((a) => (
                          <tr key={a.id}>
                            <td className="p-1.5 font-mono text-emerald-700">{a.model_used}</td>
                            <td className="p-1.5">{a.username}</td>
                            <td className="p-1.5 text-slate-600">{a.question}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
