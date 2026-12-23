/**
 * AeroPost AI v2.4 — CSRF-Aware API Client (Zero localStorage session tokens!)
 * All session authentication flows exclusively via HttpOnly SameSite=Lax cookies.
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

function readCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

async function apiFetch(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = { ...(options.headers || {}) };
  if (method !== "GET" && method !== "HEAD") {
    const csrf = readCookie("aeropost_csrf");
    if (csrf) headers["X-CSRF-Token"] = csrf;
  }
  if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const resp = await fetch(`${API_BASE}${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });
  let data = null;
  try {
    data = await resp.json();
  } catch {
    data = null;
  }
  if (!resp.ok) {
    const msg = (data && data.detail) || `HTTP ${resp.status}`;
    const err = new Error(msg);
    err.status = resp.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  health: () => apiFetch("/api/health"),
  me: () => apiFetch("/api/auth/me"),
  login: (username, password) =>
    apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  verify2fa: (preMfaToken, totpCode) =>
    apiFetch("/api/auth/verify-2fa", {
      method: "POST",
      body: JSON.stringify({ pre_mfa_token: preMfaToken, totp_code: totpCode }),
    }),
  guestDemo: () => apiFetch("/api/auth/guest-demo", { method: "POST" }),
  logout: () => apiFetch("/api/auth/logout", { method: "POST" }),
  analytics: (params) => {
    const qs = new URLSearchParams(params).toString();
    return apiFetch(`/api/analytics?${qs}`);
  },
  copilot: (payload) =>
    apiFetch("/api/copilot", { method: "POST", body: JSON.stringify(payload) }),
  uploadCsv: (file) => {
    const fd = new FormData();
    fd.append("file", file);
    return apiFetch("/api/upload-csv", { method: "POST", body: fd });
  },
  resetData: () => apiFetch("/api/reset-data", { method: "POST" }),
  auditLogs: () => apiFetch("/api/audit-logs"),
};
