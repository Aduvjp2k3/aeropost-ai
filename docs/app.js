/* AeroPost AI v2.7 — Zero-CDN Strict-CSP Interactive Nordic Operations UI
 * Pure SVG/DOM implementation with ZERO inline style attributes (0 CSP violations).
 * Adapts all charts natively between Nordic Alabaster Light and Obsidian Dark themes.
 */

(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const MACRO_TABS = new Set(["network", "posti", "forecast", "copilot"]);

  const state = {
    user: null,
    preMfaToken: "",
    activeTab: "mission",
    activeScenarioId: "baseline",
    drawerDomainFilter: "ALL",
    scenarios: [],
    params: {
      horizon_months: 12,
      capacity_shock_pct: 0,
      rfs_shift_pct: 5,
      eu_ets_price_eur: 85,
      posti_hub_share_pct: 15,
    },
    chartOpts: {
      corridorZoom: 70,
      forecastHistZoom: 70,
      corridorVisible: { europe_tons: true, north_atlantic_tons: true, asia_tons: true },
      modeView: "tons",
    },
    analytics: null,
    copilotRes: null,
    auditData: null,
    provenanceOpen: false,
    debounceTimer: null,
    demoTimer: null,
    demoStep: 0,
  };

  const PRESETS = {
    baseline: { horizon_months: 12, capacity_shock_pct: 0, rfs_shift_pct: 5, eu_ets_price_eur: 85, posti_hub_share_pct: 15 },
  };

  function isFiLang() {
    return Boolean(window.AeroPostI18n && window.AeroPostI18n.getLang() === "fi");
  }

  function getScenarioName(s) {
    return isFiLang() && s.name_fi ? s.name_fi : s.name;
  }

  function fmtMacroParamsShort(mp) {
    if (!mp) return "";
    const sh = mp.capacity_shock_pct > 0 ? `+${mp.capacity_shock_pct}%` : `${mp.capacity_shock_pct}%`;
    return `${sh} cap · ${mp.rfs_shift_pct}% RFS · €${mp.eu_ets_price_eur}/t · ${mp.horizon_months}M`;
  }

  function getScenarioById(id) {
    return state.scenarios.find((s) => s.id === id) || null;
  }

  const $ = (id) => document.getElementById(id);

  function pal() {
    return window.AeroPostTheme ? window.AeroPostTheme.palette() : {};
  }

  function readCookie(name) {
    const match = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return match ? decodeURIComponent(match[1]) : "";
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtNum(v, decimals = 1) {
    return Number(v || 0).toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  function fmtEur(v) {
    return "€" + Math.round(Number(v || 0)).toLocaleString("en-US");
  }

  function toast(msg, kind = "info") {
    const host = $("toast-stack");
    if (!host) return;
    const el = document.createElement("div");
    el.className = "toast-item toast-" + kind;
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  function flashValue(id, text) {
    const el = $(id);
    if (!el) return;
    if (el.textContent !== text) {
      el.textContent = text;
      el.classList.remove("value-flash");
      void el.offsetWidth;
      el.classList.add("value-flash");
    }
  }

  async function apiFetch(path, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = Object.assign({}, options.headers || {});
    if (method !== "GET" && method !== "HEAD") {
      const csrf = readCookie("aeropost_csrf");
      if (csrf) headers["X-CSRF-Token"] = csrf;
    }
    if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    const resp = await fetch(path, {
      ...options,
      method,
      headers,
      credentials: "include",
    });
    let data = null;
    try {
      data = await resp.json();
    } catch (_e) {
      data = null;
    }
    if (!resp.ok) {
      const err = new Error((data && data.detail) || "HTTP " + resp.status);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  function showLoginError(msg) {
    const el = $("login-error");
    if (!msg) {
      el.classList.add("hidden");
      el.textContent = "";
    } else {
      el.textContent = msg;
      el.classList.remove("hidden");
    }
  }

  function showActionBanner(type, msg) {
    const el = $("action-banner");
    el.className = "alert " + (type === "error" ? "alert-error" : "alert-success");
    el.textContent = msg;
    el.classList.remove("hidden");
    toast(msg, type === "error" ? "error" : "success");
  }

  function hideActionBanner() {
    $("action-banner").classList.add("hidden");
  }

  function isBaselineParams() {
    const b = PRESETS.baseline;
    return (
      state.params.horizon_months === b.horizon_months &&
      state.params.capacity_shock_pct === b.capacity_shock_pct &&
      state.params.rfs_shift_pct === b.rfs_shift_pct &&
      state.params.eu_ets_price_eur === b.eu_ets_price_eur &&
      state.params.posti_hub_share_pct === b.posti_hub_share_pct
    );
  }

  function syncSlidersToState() {
    $("sl-horizon").value = String(state.params.horizon_months);
    $("val-horizon").textContent = state.params.horizon_months + " months";
    $("sl-shock").value = String(state.params.capacity_shock_pct);
    $("val-shock").textContent = (state.params.capacity_shock_pct > 0 ? "+" : "") + state.params.capacity_shock_pct + "%";
    $("sl-rfs").value = String(state.params.rfs_shift_pct);
    $("val-rfs").textContent = state.params.rfs_shift_pct + "%";
    $("sl-ets").value = String(state.params.eu_ets_price_eur);
    $("val-ets").textContent = "€" + state.params.eu_ets_price_eur + "/t";
    $("sl-posti-share").value = String(state.params.posti_hub_share_pct);
    $("val-posti-share").textContent = state.params.posti_hub_share_pct + "%";
    if ($("scenario-active-dot")) {
      $("scenario-active-dot").classList.toggle("hidden", isBaselineParams());
    }
  }

  function openScenarioDrawer() {
    if ($("scenario-backdrop")) $("scenario-backdrop").classList.remove("hidden");
    if ($("scenario-drawer")) $("scenario-drawer").classList.remove("hidden");
  }

  function closeScenarioDrawer() {
    if ($("scenario-backdrop")) $("scenario-backdrop").classList.add("hidden");
    if ($("scenario-drawer")) $("scenario-drawer").classList.add("hidden");
  }

  function syncContextualChrome(tab) {
    const isMacro = MACRO_TABS.has(tab);
    if ($("macro-kpi-strip")) $("macro-kpi-strip").classList.toggle("hidden", !isMacro);
    if ($("macro-controls-bar")) $("macro-controls-bar").classList.toggle("hidden", !isMacro);
    if ($("topbar-page-title") && window.AeroPostI18n) {
      $("topbar-page-title").textContent = window.AeroPostI18n.getTabTitle(tab);
    }
  }

  function stopDemoPlayback() {
    if (state.demoTimer) {
      clearInterval(state.demoTimer);
      state.demoTimer = null;
    }
    const btn = $("btn-animate-demo");
    if (btn) {
      btn.classList.remove("playing");
      const fi = window.AeroPostI18n && window.AeroPostI18n.getLang() === "fi";
      btn.textContent = fi ? "Live-demo" : "Play Demo";
    }
  }

  function showApp(user) {
    state.user = user;
    $("login-view").classList.add("hidden");
    $("app-view").classList.remove("hidden");
    $("user-badge").innerHTML =
      escapeHtml(user.username) + " <span class='role-accent'>· " + escapeHtml(user.role) + "</span>";

    if (user.role !== "admin") {
      $("rbac-hint").classList.remove("hidden");
      $("rbac-role-text").textContent = user.role;
    } else {
      $("rbac-hint").classList.add("hidden");
    }
    syncContextualChrome(state.activeTab);
    loadScenarios();
    loadAnalytics();
    loadAudits();
    if (window.AeroPostCopilot) {
      window.AeroPostCopilot.init({
        getParams: () => Object.assign({}, state.params),
        onAfterQuery: (res) => {
          state.copilotRes = res;
          loadAudits();
        },
      });
    }
    if (window.AeroPostGuide) window.AeroPostGuide.init(state.activeTab);
    if (window.AeroPostMission) window.AeroPostMission.load();
    if (window.AeroPostRiskManager) window.AeroPostRiskManager.load();
    if (window.AeroPostMLStrategy) window.AeroPostMLStrategy.load();
    if (window.AeroPostBigData) window.AeroPostBigData.load();
  }

  function showLogin() {
    stopDemoPlayback();
    closeScenarioDrawer();
    state.user = null;
    state.preMfaToken = "";
    $("app-view").classList.add("hidden");
    $("login-view").classList.remove("hidden");
    $("login-step1-form").classList.remove("hidden");
    $("login-step2-form").classList.add("hidden");
    $("step-pill-1").classList.add("active");
    $("step-pill-2").classList.remove("active");
    $("totp-input").value = "";
  }

  /* ---------------- Safe Theme-Aware SVG Helpers (100% CSP Safe) ---------------- */

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach((k) => el.setAttribute(k, String(attrs[k])));
    return el;
  }

  function createTooltipGroup(svg, widthHint = 180) {
    const p = pal();
    const g = svgEl("g", { visibility: "hidden", "pointer-events": "none" });
    const bg = svgEl("rect", {
      x: 0, y: 0, width: widthHint, height: 64, rx: 6, ry: 6,
      fill: p.tipBg, "fill-opacity": "0.97", stroke: p.tipBorder, "stroke-width": "1",
    });
    g.appendChild(bg);
    const title = svgEl("text", { x: 10, y: 17, fill: p.tipTitle, "font-size": "10.5", "font-weight": "600", "font-family": p.fontSans });
    g.appendChild(title);
    const lines = [];
    for (let i = 0; i < 4; i++) {
      const t = svgEl("text", { x: 10, y: 32 + i * 14, fill: p.tipText, "font-size": "10", "font-family": p.fontMono });
      g.appendChild(t);
      lines.push(t);
    }
    svg.appendChild(g);
    return {
      show(x, y, svgW, svgH, heading, rows) {
        title.textContent = heading;
        let maxChars = heading.length;
        lines.forEach((ln, idx) => {
          if (idx < rows.length) {
            ln.textContent = rows[idx].text;
            ln.setAttribute("fill", rows[idx].color || p.tipText);
            maxChars = Math.max(maxChars, rows[idx].text.length);
          } else {
            ln.textContent = "";
          }
        });
        const boxW = Math.max(155, Math.min(265, maxChars * 6.3 + 22));
        const boxH = 26 + rows.length * 14;
        bg.setAttribute("width", String(boxW));
        bg.setAttribute("height", String(boxH));
        let tx = x + 12;
        if (tx + boxW > svgW - 8) tx = x - boxW - 12;
        tx = Math.max(8, tx);
        let ty = y - boxH / 2;
        ty = Math.max(8, Math.min(svgH - boxH - 8, ty));
        g.setAttribute("transform", `translate(${tx.toFixed(1)}, ${ty.toFixed(1)})`);
        g.setAttribute("visibility", "visible");
      },
      hide() {
        g.setAttribute("visibility", "hidden");
      },
    };
  }

  function renderSparkline(containerId, values, strokeColor) {
    const host = $(containerId);
    if (!host || !values || values.length < 2) return;
    const W = 220, H = 24, pad = 2;
    const minV = Math.min(...values), maxV = Math.max(...values);
    const span = Math.max(0.001, maxV - minV);
    const xPos = (i) => pad + (i / (values.length - 1)) * (W - pad * 2);
    const yPos = (v) => H - pad - ((v - minV) / span) * (H - pad * 2);
    let d = "";
    values.forEach((v, i) => {
      d += (i === 0 ? "M " : " L ") + xPos(i).toFixed(1) + " " + yPos(v).toFixed(1);
    });
    const area = d + ` L ${xPos(values.length - 1).toFixed(1)} ${H} L ${xPos(0).toFixed(1)} ${H} Z`;
    host.innerHTML =
      `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">` +
      `<path d="${area}" fill="${strokeColor}" fill-opacity="0.10"/>` +
      `<path d="${d}" fill="none" stroke="${strokeColor}" stroke-width="1.5" stroke-linecap="round"/>` +
      `<circle cx="${xPos(values.length - 1).toFixed(1)}" cy="${yPos(values[values.length - 1]).toFixed(1)}" r="2.4" fill="${strokeColor}"/>` +
      `</svg>`;
  }

  /* ---------------- 1. Interactive Stacked Corridor Area Chart ---------------- */

  function renderCorridorLegend() {
    const host = $("corridor-legend");
    if (!host) return;
    const items = [
      { key: "europe_tons", label: "Europe", sw: "sw-europe" },
      { key: "north_atlantic_tons", label: "North Atlantic", sw: "sw-na" },
      { key: "asia_tons", label: "Asia", sw: "sw-asia" },
    ];
    host.innerHTML = items
      .map(
        (it) =>
          `<button type="button" class="legend-chip ${state.chartOpts.corridorVisible[it.key] ? "" : "off"}" data-series="${it.key}">` +
          `<span class="legend-swatch ${it.sw}"></span>${it.label}</button>`
      )
      .join("");
    host.querySelectorAll(".legend-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.getAttribute("data-series");
        const activeCount = Object.values(state.chartOpts.corridorVisible).filter(Boolean).length;
        if (state.chartOpts.corridorVisible[k] && activeCount <= 1) return;
        state.chartOpts.corridorVisible[k] = !state.chartOpts.corridorVisible[k];
        renderCorridorLegend();
        if (state.analytics) renderCorridorsChart(state.analytics.series.monthly);
      });
    });
  }

  function renderCorridorsChart(allRows) {
    const host = $("chart-corridors");
    const p = pal();
    const rows = allRows.slice(-state.chartOpts.corridorZoom);
    const meta = [
      { key: "europe_tons", label: "Europe", color: p.accent, tipCol: "#93c5fd" },
      { key: "north_atlantic_tons", label: "North Atlantic", color: p.teal, tipCol: "#5eead4" },
      { key: "asia_tons", label: "Asia", color: p.signal, tipCol: "#fdba74" },
    ].filter((m) => state.chartOpts.corridorVisible[m.key]);

    const W = 580, H = 262, padL = 54, padR = 14, padT = 16, padB = 30;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const totals = rows.map((r) => meta.reduce((s, m) => s + Number(r[m.key] || 0), 0));
    const maxY = Math.max(...totals, 100) * 1.1;
    const xPos = (i) => padL + (i / Math.max(1, rows.length - 1)) * plotW;
    const yPos = (v) => padT + plotH - (v / maxY) * plotH;

    let html = `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>`;
    for (let g = 0; g <= 4; g++) {
      const val = (maxY * g) / 4;
      const y = yPos(val);
      html += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${p.grid}" stroke-dasharray="2,3"/>`;
      html += `<text x="${padL - 7}" y="${y + 3.5}" text-anchor="end" font-family=${p.fontMono} font-size="9.5" fill="${p.axis}">${Math.round(val).toLocaleString()}</text>`;
    }

    const cumPrev = new Array(rows.length).fill(0);
    const topCum = [];
    const fillOp = p.dark ? "0.26" : "0.18";
    meta.forEach((m) => {
      const cumNext = rows.map((r, i) => cumPrev[i] + Number(r[m.key] || 0));
      let d = `M ${xPos(0).toFixed(1)} ${yPos(cumNext[0]).toFixed(1)}`;
      for (let i = 1; i < rows.length; i++) d += ` L ${xPos(i).toFixed(1)} ${yPos(cumNext[i]).toFixed(1)}`;
      let area = d;
      for (let i = rows.length - 1; i >= 0; i--) area += ` L ${xPos(i).toFixed(1)} ${yPos(cumPrev[i]).toFixed(1)}`;
      area += " Z";
      html += `<path d="${area}" fill="${m.color}" fill-opacity="${fillOp}"/>`;
      html += `<path d="${d}" fill="none" stroke="${m.color}" stroke-width="1.6" class="svg-draw-line"/>`;
      topCum.push({ meta: m, vals: cumNext.slice() });
      for (let i = 0; i < rows.length; i++) cumPrev[i] = cumNext[i];
    });

    const step = Math.max(1, Math.floor(rows.length / 6));
    for (let i = 0; i < rows.length; i += step) {
      html += `<text x="${xPos(i).toFixed(1)}" y="${H - 10}" text-anchor="middle" font-family=${p.fontMono} font-size="9.5" fill="${p.axis}">${rows[i].date.slice(0, 7)}</text>`;
    }
    html += `</svg>`;
    host.innerHTML = html;

    const svg = host.querySelector("svg");
    const crosshair = svgEl("line", { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: p.inkMuted, "stroke-width": "1", "stroke-dasharray": "3,3", visibility: "hidden", "pointer-events": "none" });
    svg.appendChild(crosshair);
    const activeDots = topCum.map((s) => {
      const c = svgEl("circle", { r: 4, fill: s.meta.color, stroke: p.strokeOnFill, "stroke-width": "1.8", visibility: "hidden", "pointer-events": "none" });
      svg.appendChild(c);
      return c;
    });
    const tip = createTooltipGroup(svg);
    const hoverRect = svgEl("rect", { x: padL, y: padT, width: plotW, height: plotH, fill: "transparent", class: "svg-hover-zone" });
    svg.appendChild(hoverRect);

    hoverRect.addEventListener("mousemove", (evt) => {
      const rect = svg.getBoundingClientRect();
      const relX = ((evt.clientX - rect.left) / rect.width) * W;
      const idx = Math.max(0, Math.min(rows.length - 1, Math.round(((relX - padL) / plotW) * (rows.length - 1))));
      const cx = xPos(idx);
      const r = rows[idx];
      const tot = totals[idx] || 1;
      crosshair.setAttribute("x1", cx.toFixed(1));
      crosshair.setAttribute("x2", cx.toFixed(1));
      crosshair.setAttribute("visibility", "visible");
      topCum.forEach((s, k) => {
        activeDots[k].setAttribute("cx", cx.toFixed(1));
        activeDots[k].setAttribute("cy", yPos(s.vals[idx]).toFixed(1));
        activeDots[k].setAttribute("visibility", "visible");
      });
      const tipRows = [
        { text: `Total: ${fmtNum(tot)} t (${r.finnair_flights.toLocaleString()} flt)`, color: "#ffffff" },
        ...meta.map((m) => ({
          text: `${m.label}: ${fmtNum(r[m.key])} t (${((r[m.key] / tot) * 100).toFixed(1)}%)`,
          color: m.tipCol,
        })),
      ];
      tip.show(cx, yPos(tot), W, H, r.date.slice(0, 7), tipRows);
    });

    hoverRect.addEventListener("mouseleave", () => {
      crosshair.setAttribute("visibility", "hidden");
      activeDots.forEach((c) => c.setAttribute("visibility", "hidden"));
      tip.hide();
    });
  }

  /* ---------------- 2. Interactive Belly vs RFS Modal Bar Chart ---------------- */

  function renderModesChart(allRows) {
    const host = $("chart-modes");
    const p = pal();
    const slice = allRows.slice(-24);
    const isPct = state.chartOpts.modeView === "pct";
    const W = 580, H = 262, padL = 50, padR = 14, padT = 16, padB = 34;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const maxY = isPct ? 100 : Math.max(...slice.map((r) => r.belly_cargo_tons + r.rfs_truck_tons), 100) * 1.1;
    const bw = plotW / slice.length;
    const yPos = (v) => padT + plotH - (v / maxY) * plotH;

    let html = `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>`;
    for (let g = 0; g <= 4; g++) {
      const val = (maxY * g) / 4;
      const y = yPos(val);
      html += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${p.grid}" stroke-dasharray="2,3"/>`;
      html += `<text x="${padL - 7}" y="${y + 3.5}" text-anchor="end" font-family=${p.fontMono} font-size="9.5" fill="${p.axis}">${isPct ? Math.round(val) + "%" : Math.round(val).toLocaleString()}</text>`;
    }

    slice.forEach((r, i) => {
      const x = padL + i * bw + 3;
      const w = Math.max(5, bw - 6);
      const tot = r.belly_cargo_tons + r.rfs_truck_tons || 1;
      const v1 = isPct ? (r.belly_cargo_tons / tot) * 100 : r.belly_cargo_tons;
      const v2 = isPct ? (r.rfs_truck_tons / tot) * 100 : r.rfs_truck_tons;
      const y1 = yPos(v1);
      const h1 = padT + plotH - y1;
      const y2 = yPos(v1 + v2);
      const h2 = y1 - y2;
      html += `<g class="mode-col" data-idx="${i}">`;
      html += `<rect x="${x.toFixed(1)}" y="${y1.toFixed(1)}" width="${w.toFixed(1)}" height="${h1.toFixed(1)}" fill="${p.accent}" rx="1.5"/>`;
      html += `<rect x="${x.toFixed(1)}" y="${y2.toFixed(1)}" width="${w.toFixed(1)}" height="${h2.toFixed(1)}" fill="${p.teal}" rx="1.5"/>`;
      html += `<rect x="${(padL + i * bw).toFixed(1)}" y="${padT}" width="${bw.toFixed(1)}" height="${plotH}" fill="transparent" class="svg-hover-zone"/>`;
      html += `</g>`;
      if (i % 4 === 0) {
        html += `<text x="${(x + w / 2).toFixed(1)}" y="${H - 16}" text-anchor="middle" font-family=${p.fontMono} font-size="9" fill="${p.axis}">${r.date.slice(2, 7)}</text>`;
      }
    });

    html += `<rect x="${padL}" y="${H - 10}" width="10" height="7" rx="1.5" fill="${p.accent}"/><text x="${padL + 14}" y="${H - 3}" font-size="10" fill="${p.axis}">Belly Cargo</text>`;
    html += `<rect x="${padL + 96}" y="${H - 10}" width="10" height="7" rx="1.5" fill="${p.teal}"/><text x="${padL + 110}" y="${H - 3}" font-size="10" fill="${p.axis}">RFS Truck Feeder</text>`;
    html += `</svg>`;
    host.innerHTML = html;

    const svg = host.querySelector("svg");
    const hiRect = svgEl("rect", { y: padT, width: bw.toFixed(1), height: plotH, fill: p.accent, "fill-opacity": "0.08", rx: 2, visibility: "hidden", "pointer-events": "none" });
    svg.insertBefore(hiRect, svg.querySelector(".mode-col"));
    const tip = createTooltipGroup(svg);

    svg.querySelectorAll(".mode-col").forEach((col) => {
      col.addEventListener("mouseenter", () => {
        const i = Number(col.getAttribute("data-idx"));
        const r = slice[i];
        const tot = r.belly_cargo_tons + r.rfs_truck_tons || 1;
        const cx = padL + i * bw + bw / 2;
        hiRect.setAttribute("x", (padL + i * bw).toFixed(1));
        hiRect.setAttribute("visibility", "visible");
        tip.show(cx, padT + 42, W, H, r.date.slice(0, 7), [
          { text: `Belly: ${fmtNum(r.belly_cargo_tons)} t (${((r.belly_cargo_tons / tot) * 100).toFixed(1)}%)`, color: "#93c5fd" },
          { text: `RFS: ${fmtNum(r.rfs_truck_tons)} t (${((r.rfs_truck_tons / tot) * 100).toFixed(1)}%)`, color: "#6ee7b7" },
          { text: `Total: ${fmtNum(tot)} t`, color: "#ffffff" },
        ]);
      });
    });
    svg.addEventListener("mouseleave", () => {
      hiRect.setAttribute("visibility", "hidden");
      tip.hide();
    });
  }

  /* ---------------- 3. Interactive Complete-Quarter Scatter Plot ---------------- */

  function renderScatter(qRows) {
    const host = $("chart-scatter");
    const p = pal();
    const W = 560, H = 274, padL = 56, padR = 18, padT = 16, padB = 46;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const xs = qRows.map((r) => r.total_cargo_tons);
    const ys = qRows.map((r) => r.posti_intl_parcels_k);
    const minX = Math.min(...xs) * 0.96, maxX = Math.max(...xs) * 1.04;
    const minY = Math.min(...ys) * 0.96, maxY = Math.max(...ys) * 1.04;
    const xPos = (v) => padL + ((v - minX) / Math.max(1, maxX - minX)) * plotW;
    const yPos = (v) => padT + plotH - ((v - minY) / Math.max(1, maxY - minY)) * plotH;

    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    let num = 0, den = 0;
    for (let i = 0; i < xs.length; i++) {
      num += (xs[i] - mx) * (ys[i] - my);
      den += (xs[i] - mx) ** 2;
    }
    const slope = den ? num / den : 0;
    const intercept = my - slope * mx;

    let html = `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>`;
    for (let g = 0; g <= 4; g++) {
      const yv = minY + ((maxY - minY) * g) / 4;
      const y = yPos(yv);
      html += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${p.grid}" stroke-dasharray="2,3"/>`;
      html += `<text x="${padL - 7}" y="${y + 3.5}" text-anchor="end" font-family=${p.fontMono} font-size="9.5" fill="${p.axis}">${Math.round(yv).toLocaleString()}k</text>`;
    }
    for (let g = 0; g <= 4; g++) {
      const xv = minX + ((maxX - minX) * g) / 4;
      const x = xPos(xv);
      html += `<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + plotH}" stroke="${p.gridSubtle}"/>`;
      html += `<text x="${x.toFixed(1)}" y="${H - 26}" text-anchor="middle" font-family=${p.fontMono} font-size="9.5" fill="${p.axis}">${Math.round(xv).toLocaleString()}</text>`;
    }
    html += `<line x1="${xPos(minX).toFixed(1)}" y1="${yPos(intercept + slope * minX).toFixed(1)}" x2="${xPos(maxX).toFixed(1)}" y2="${yPos(intercept + slope * maxX).toFixed(1)}" stroke="${p.accent}" stroke-width="1.8" stroke-dasharray="5,4" class="svg-fade-in"/>`;
    qRows.forEach((r, i) => {
      html += `<circle class="sc-dot svg-dot-interactive" data-idx="${i}" cx="${xPos(r.total_cargo_tons).toFixed(1)}" cy="${yPos(r.posti_intl_parcels_k).toFixed(1)}" r="5" fill="${p.signal}" fill-opacity="0.9" stroke="${p.strokeOnFill}" stroke-width="1.5"/>`;
    });
    html += `<text x="${W / 2}" y="${H - 8}" text-anchor="middle" font-size="10" fill="${p.axis}">Quarterly Finnair Helsinki Cargo (metric tons)</text>`;
    html += `</svg>`;
    host.innerHTML = html;

    const svg = host.querySelector("svg");
    const ring = svgEl("circle", { r: 9.5, fill: "none", stroke: p.accent, "stroke-width": "1.6", visibility: "hidden", "pointer-events": "none" });
    svg.appendChild(ring);
    const tip = createTooltipGroup(svg);

    svg.querySelectorAll(".sc-dot").forEach((dot) => {
      dot.addEventListener("mouseenter", () => {
        const r = qRows[Number(dot.getAttribute("data-idx"))];
        const cx = xPos(r.total_cargo_tons), cy = yPos(r.posti_intl_parcels_k);
        ring.setAttribute("cx", cx.toFixed(1));
        ring.setAttribute("cy", cy.toFixed(1));
        ring.setAttribute("visibility", "visible");
        dot.setAttribute("r", "6.5");
        tip.show(cx, cy, W, H, `Quarter ${r.quarter}`, [
          { text: `Cargo: ${fmtNum(r.total_cargo_tons)} t`, color: "#93c5fd" },
          { text: `Parcels: ${fmtNum(r.posti_intl_parcels_k)}k`, color: "#fdba74" },
          { text: `Posti EBIT: ${r.posti_ebit_margin_pct.toFixed(2)}%`, color: "#6ee7b7" },
        ]);
      });
      dot.addEventListener("mouseleave", () => {
        dot.setAttribute("r", "5");
        ring.setAttribute("visibility", "hidden");
        tip.hide();
      });
    });
  }

  /* ---------------- 4. Dual-Axis Quarterly Cargo & EBIT Chart ---------------- */

  function renderQuarterlyDual(qRows) {
    const host = $("chart-ebit");
    const p = pal();
    const W = 560, H = 274, padL = 54, padR = 44, padT = 16, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const maxCargo = Math.max(...qRows.map((r) => r.total_cargo_tons), 10) * 1.12;
    const maxEbit = Math.max(...qRows.map((r) => r.posti_ebit_margin_pct), 6) * 1.18;
    const bw = plotW / qRows.length;
    const yCargo = (v) => padT + plotH - (v / maxCargo) * plotH;
    const yEbit = (v) => padT + plotH - (v / maxEbit) * plotH;

    let html = `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>`;
    for (let g = 0; g <= 4; g++) {
      const y = padT + (plotH * g) / 4;
      html += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${p.grid}" stroke-dasharray="2,3"/>`;
      html += `<text x="${padL - 7}" y="${y + 3.5}" text-anchor="end" font-family=${p.fontMono} font-size="9.5" fill="${p.axis}">${Math.round((maxCargo * (4 - g)) / 4).toLocaleString()}</text>`;
      html += `<text x="${W - padR + 7}" y="${y + 3.5}" text-anchor="start" font-family=${p.fontMono} font-size="9.5" fill="${p.signal}">${((maxEbit * (4 - g)) / 4).toFixed(1)}%</text>`;
    }

    let lineD = "";
    const pts = [];
    qRows.forEach((r, i) => {
      const x = padL + i * bw + 3;
      const w = Math.max(6, bw - 6);
      const cy = yCargo(r.total_cargo_tons);
      const lx = x + w / 2;
      const ly = yEbit(r.posti_ebit_margin_pct);
      pts.push({ lx, ly, r });
      html += `<rect x="${x.toFixed(1)}" y="${cy.toFixed(1)}" width="${w.toFixed(1)}" height="${(padT + plotH - cy).toFixed(1)}" fill="${p.accent}" fill-opacity="0.72" rx="2"/>`;
      lineD += (i === 0 ? "M " : " L ") + lx.toFixed(1) + " " + ly.toFixed(1);
      if (i % 4 === 0) {
        html += `<text x="${lx.toFixed(1)}" y="${H - 18}" text-anchor="middle" font-family=${p.fontMono} font-size="9" fill="${p.axis}">${r.quarter}</text>`;
      }
    });
    html += `<path d="${lineD}" fill="none" stroke="${p.signal}" stroke-width="2.2" class="svg-draw-line"/>`;
    pts.forEach((pt, i) => {
      html += `<circle cx="${pt.lx.toFixed(1)}" cy="${pt.ly.toFixed(1)}" r="3.2" fill="${p.signal}" stroke="${p.strokeOnFill}" stroke-width="1.3"/>`;
      html += `<rect class="ebit-col svg-hover-zone" data-idx="${i}" x="${(padL + i * bw).toFixed(1)}" y="${padT}" width="${bw.toFixed(1)}" height="${plotH}" fill="transparent"/>`;
    });
    html += `<rect x="${padL}" y="${H - 10}" width="10" height="7" rx="1.5" fill="${p.accent}" fill-opacity="0.8"/><text x="${padL + 14}" y="${H - 3}" font-size="10" fill="${p.axis}">Quarterly Cargo (t)</text>`;
    html += `<line x1="${padL + 132}" y1="${H - 6.5}" x2="${padL + 147}" y2="${H - 6.5}" stroke="${p.signal}" stroke-width="2.2"/><text x="${padL + 152}" y="${H - 3}" font-size="10" fill="${p.axis}">Posti EBIT (%)</text>`;
    html += `</svg>`;
    host.innerHTML = html;

    const svg = host.querySelector("svg");
    const hi = svgEl("rect", { y: padT, width: bw.toFixed(1), height: plotH, fill: p.signal, "fill-opacity": "0.09", rx: 2, visibility: "hidden", "pointer-events": "none" });
    svg.insertBefore(hi, svg.querySelector("rect"));
    const focusDot = svgEl("circle", { r: 5.5, fill: p.signal, stroke: p.strokeOnFill, "stroke-width": "1.8", visibility: "hidden", "pointer-events": "none" });
    svg.appendChild(focusDot);
    const tip = createTooltipGroup(svg);

    svg.querySelectorAll(".ebit-col").forEach((col) => {
      col.addEventListener("mouseenter", () => {
        const i = Number(col.getAttribute("data-idx"));
        const pt = pts[i];
        hi.setAttribute("x", (padL + i * bw).toFixed(1));
        hi.setAttribute("visibility", "visible");
        focusDot.setAttribute("cx", pt.lx.toFixed(1));
        focusDot.setAttribute("cy", pt.ly.toFixed(1));
        focusDot.setAttribute("visibility", "visible");
        tip.show(pt.lx, pt.ly, W, H, `Quarter ${pt.r.quarter}`, [
          { text: `Cargo: ${fmtNum(pt.r.total_cargo_tons)} t`, color: "#93c5fd" },
          { text: `EBIT: ${pt.r.posti_ebit_margin_pct.toFixed(2)}%`, color: "#fdba74" },
          { text: `Parcels: ${fmtNum(pt.r.posti_intl_parcels_k)}k`, color: "#6ee7b7" },
        ]);
      });
    });
    svg.addEventListener("mouseleave", () => {
      hi.setAttribute("visibility", "hidden");
      focusDot.setAttribute("visibility", "hidden");
      tip.hide();
    });
  }

  /* ---------------- 5. Benchmarked Forecast + Residual Anomalies Chart ---------------- */

  function renderForecastChart(monthly, forecast) {
    const host = $("chart-forecast");
    const p = pal();
    const hist = monthly.slice(-state.chartOpts.forecastHistZoom);
    const allPts = [
      ...hist.map((m) => ({
        kind: "hist", date: m.date, actual: m.total_cargo_tons,
        fitted: m.fitted_cargo_tons, is_anomaly: m.is_anomaly,
      })),
      ...forecast.map((f) => ({
        kind: "fc", date: f.date, baseline: f.baseline_tons, shocked: f.shocked_tons,
      })),
    ];

    const W = 980, H = 286, padL = 62, padR = 20, padT = 20, padB = 40;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const vals = [];
    allPts.forEach((pt) => {
      if (pt.actual != null) vals.push(pt.actual);
      if (pt.baseline != null) vals.push(pt.baseline);
      if (pt.shocked != null) vals.push(pt.shocked);
    });
    const minY = Math.min(...vals) * 0.88, maxY = Math.max(...vals) * 1.09;
    const xPos = (i) => padL + (i / Math.max(1, allPts.length - 1)) * plotW;
    const yPos = (v) => padT + plotH - ((v - minY) / Math.max(1, maxY - minY)) * plotH;

    let html = `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>`;
    for (let g = 0; g <= 4; g++) {
      const val = minY + ((maxY - minY) * g) / 4;
      const y = yPos(val);
      html += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${p.grid}" stroke-dasharray="2,3"/>`;
      html += `<text x="${padL - 8}" y="${y + 3.5}" text-anchor="end" font-family=${p.fontMono} font-size="10" fill="${p.axis}">${Math.round(val).toLocaleString()}</text>`;
    }

    const splitIdx = hist.length - 1;
    const splitX = xPos(splitIdx);
    html += `<rect x="${splitX.toFixed(1)}" y="${padT}" width="${(W - padR - splitX).toFixed(1)}" height="${plotH}" fill="${p.well}" fill-opacity="0.55"/>`;
    html += `<line x1="${splitX.toFixed(1)}" y1="${padT}" x2="${splitX.toFixed(1)}" y2="${padT + plotH}" stroke="${p.inkMuted}" stroke-opacity="0.6" stroke-dasharray="4,4"/>`;
    html += `<text x="${(splitX + 8).toFixed(1)}" y="${padT + 13}" font-family=${p.fontMono} font-size="9.5" font-weight="600" fill="${p.inkMuted}">FORECAST HORIZON →</text>`;

    let dActual = "", dFit = "";
    hist.forEach((m, i) => {
      dActual += (i === 0 ? "M " : " L ") + xPos(i).toFixed(1) + " " + yPos(m.total_cargo_tons).toFixed(1);
      dFit += (i === 0 ? "M " : " L ") + xPos(i).toFixed(1) + " " + yPos(m.fitted_cargo_tons).toFixed(1);
    });
    const histArea = dActual + ` L ${splitX.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xPos(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
    html += `<path d="${histArea}" fill="${p.accent}" fill-opacity="0.07"/>`;
    html += `<path d="${dFit}" fill="none" stroke="${p.slate}" stroke-width="1.2" stroke-dasharray="2,3"/>`;
    html += `<path d="${dActual}" fill="none" stroke="${p.accent}" stroke-width="2" class="svg-draw-line"/>`;

    const lastActual = hist[splitIdx].total_cargo_tons;
    let dBase = `M ${splitX.toFixed(1)} ${yPos(lastActual).toFixed(1)}`;
    let dShock = `M ${splitX.toFixed(1)} ${yPos(lastActual).toFixed(1)}`;
    const bandTop = [[splitX, yPos(lastActual)]];
    const bandBot = [[splitX, yPos(lastActual)]];
    forecast.forEach((f, j) => {
      const x = xPos(hist.length + j);
      const yb = yPos(f.baseline_tons), ys = yPos(f.shocked_tons);
      dBase += ` L ${x.toFixed(1)} ${yb.toFixed(1)}`;
      dShock += ` L ${x.toFixed(1)} ${ys.toFixed(1)}`;
      bandTop.push([x, yb]);
      bandBot.push([x, ys]);
    });
    let dBand = `M ${bandTop[0][0].toFixed(1)} ${bandTop[0][1].toFixed(1)}`;
    for (let k = 1; k < bandTop.length; k++) dBand += ` L ${bandTop[k][0].toFixed(1)} ${bandTop[k][1].toFixed(1)}`;
    for (let k = bandBot.length - 1; k >= 0; k--) dBand += ` L ${bandBot[k][0].toFixed(1)} ${bandBot[k][1].toFixed(1)}`;
    dBand += " Z";
    html += `<path d="${dBand}" fill="${p.signal}" fill-opacity="0.14"/>`;
    html += `<path d="${dBase}" fill="none" stroke="${p.green}" stroke-width="1.8" stroke-dasharray="5,4" class="svg-fade-in"/>`;
    html += `<path d="${dShock}" fill="none" stroke="${p.signal}" stroke-width="2.4" class="svg-draw-line"/>`;

    hist.forEach((m, i) => {
      if (m.is_anomaly) {
        const cx = xPos(i).toFixed(1), cy = yPos(m.total_cargo_tons).toFixed(1);
        html += `<circle cx="${cx}" cy="${cy}" r="5.5" fill="none" stroke="${p.red}" stroke-width="1.6" class="svg-radar-ring"/>`;
        html += `<circle cx="${cx}" cy="${cy}" r="4.8" fill="${p.red}" stroke="${p.strokeOnFill}" stroke-width="1.6"/>`;
      }
    });

    const step = Math.max(1, Math.floor(allPts.length / 9));
    for (let i = 0; i < allPts.length; i += step) {
      html += `<text x="${xPos(i).toFixed(1)}" y="${H - 21}" text-anchor="middle" font-family=${p.fontMono} font-size="9.5" fill="${p.axis}">${allPts[i].date.slice(0, 7)}</text>`;
    }

    html += `<line x1="${padL}" y1="${H - 6}" x2="${padL + 16}" y2="${H - 6}" stroke="${p.accent}" stroke-width="2"/><text x="${padL + 22}" y="${H - 2}" font-size="10" fill="${p.axis}">Actual Cargo (t)</text>`;
    html += `<line x1="${padL + 130}" y1="${H - 6}" x2="${padL + 146}" y2="${H - 6}" stroke="${p.slate}" stroke-width="1.4" stroke-dasharray="2,2"/><text x="${padL + 152}" y="${H - 2}" font-size="10" fill="${p.axis}">Ridge Fit</text>`;
    html += `<line x1="${padL + 230}" y1="${H - 6}" x2="${padL + 246}" y2="${H - 6}" stroke="${p.green}" stroke-width="1.8" stroke-dasharray="5,3"/><text x="${padL + 252}" y="${H - 2}" font-size="10" fill="${p.axis}">Baseline Forecast</text>`;
    html += `<line x1="${padL + 368}" y1="${H - 6}" x2="${padL + 384}" y2="${H - 6}" stroke="${p.signal}" stroke-width="2.4"/><text x="${padL + 390}" y="${H - 2}" font-size="10" fill="${p.axis}">Shock Scenario</text>`;
    html += `<circle cx="${padL + 492}" cy="${H - 6}" r="4" fill="${p.red}"/><text x="${padL + 502}" y="${H - 2}" font-size="10" fill="${p.axis}">Residual Anomaly</text>`;
    html += `</svg>`;
    host.innerHTML = html;

    const svg = host.querySelector("svg");
    const crosshair = svgEl("line", { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: p.inkMuted, "stroke-width": "1", "stroke-dasharray": "3,3", visibility: "hidden", "pointer-events": "none" });
    const dotA = svgEl("circle", { r: 4.5, fill: p.accent, stroke: p.strokeOnFill, "stroke-width": "1.8", visibility: "hidden", "pointer-events": "none" });
    const dotB = svgEl("circle", { r: 4.5, fill: p.signal, stroke: p.strokeOnFill, "stroke-width": "1.8", visibility: "hidden", "pointer-events": "none" });
    svg.appendChild(crosshair);
    svg.appendChild(dotA);
    svg.appendChild(dotB);
    const tip = createTooltipGroup(svg);
    const hoverRect = svgEl("rect", { x: padL, y: padT, width: plotW, height: plotH, fill: "transparent", class: "svg-hover-zone" });
    svg.appendChild(hoverRect);

    function inspectPoint(idx) {
      const cx = xPos(idx);
      const pt = allPts[idx];
      crosshair.setAttribute("x1", cx.toFixed(1));
      crosshair.setAttribute("x2", cx.toFixed(1));
      crosshair.setAttribute("visibility", "visible");

      if (pt.kind === "hist") {
        const cy = yPos(pt.actual);
        dotA.setAttribute("cx", cx.toFixed(1));
        dotA.setAttribute("cy", cy.toFixed(1));
        dotA.setAttribute("fill", pt.is_anomaly ? p.red : p.accent);
        dotA.setAttribute("visibility", "visible");
        dotB.setAttribute("visibility", "hidden");
        const diffPct = ((pt.actual - pt.fitted) / Math.max(1, pt.fitted)) * 100;
        const rows = [
          { text: `Actual: ${fmtNum(pt.actual)} t`, color: "#ffffff" },
          { text: `Fit: ${fmtNum(pt.fitted)} t (${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(1)}%)`, color: "#93c5fd" },
        ];
        if (pt.is_anomaly) rows.push({ text: "Flagged Residual Anomaly", color: "#fca5a5" });
        tip.show(cx, cy, W, H, `Historical · ${pt.date.slice(0, 7)}`, rows);
      } else {
        const yb = yPos(pt.baseline), ys = yPos(pt.shocked);
        dotA.setAttribute("cx", cx.toFixed(1));
        dotA.setAttribute("cy", yb.toFixed(1));
        dotA.setAttribute("fill", p.green);
        dotA.setAttribute("visibility", "visible");
        dotB.setAttribute("cx", cx.toFixed(1));
        dotB.setAttribute("cy", ys.toFixed(1));
        dotB.setAttribute("visibility", "visible");
        const delta = pt.shocked - pt.baseline;
        tip.show(cx, (yb + ys) / 2, W, H, `Forecast · ${pt.date.slice(0, 7)}`, [
          { text: `Baseline: ${fmtNum(pt.baseline)} t`, color: "#6ee7b7" },
          { text: `Shocked: ${fmtNum(pt.shocked)} t`, color: "#fdba74" },
          { text: `Delta: ${delta >= 0 ? "+" : ""}${fmtNum(delta)} t`, color: delta < 0 ? "#fca5a5" : "#86efac" },
        ]);
      }
    }

    hoverRect.addEventListener("mousemove", (evt) => {
      const rect = svg.getBoundingClientRect();
      const relX = ((evt.clientX - rect.left) / rect.width) * W;
      const idx = Math.max(0, Math.min(allPts.length - 1, Math.round(((relX - padL) / plotW) * (allPts.length - 1))));
      inspectPoint(idx);
    });

    hoverRect.addEventListener("mouseleave", () => {
      crosshair.setAttribute("visibility", "hidden");
      dotA.setAttribute("visibility", "hidden");
      dotB.setAttribute("visibility", "hidden");
      tip.hide();
    });

    host._focusDate = (isoDate) => {
      const idx = allPts.findIndex((pt) => pt.date === isoDate);
      if (idx >= 0) inspectPoint(idx);
    };
  }

  /* ---------------- Rich Copilot Markdown & Syntax-Highlighted JSON ---------------- */

  function renderCopilotRich(markdownText) {
    const lines = String(markdownText || "").split("\n");
    let html = "";
    let inList = false;

    function fmtInline(s) {
      return escapeHtml(s)
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");
    }

    lines.forEach((raw) => {
      const s = raw.trim();
      if (!s) {
        if (inList) { html += "</ul>"; inList = false; }
        return;
      }
      if (s.startsWith("### ")) {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<h4>${fmtInline(s.slice(4))}</h4>`;
      } else if (s.startsWith("- ")) {
        if (!inList) { html += "<ul>"; inList = true; }
        html += `<li>${fmtInline(s.slice(2))}</li>`;
      } else if (s.startsWith("*EU AI Act")) {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<div class="copilot-notice">${fmtInline(s.replace(/^\*|\*$/g, ""))}</div>`;
      } else {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<p>${fmtInline(s)}</p>`;
      }
    });
    if (inList) html += "</ul>";
    return html;
  }

  function highlightJson(obj) {
    const raw = JSON.stringify(obj, null, 2);
    return raw.replace(
      /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
      (match) => {
        let cls = "jn";
        if (/^"/.test(match)) {
          if (/:$/.test(match)) {
            const idx = match.lastIndexOf(":");
            return `<span class="jk">${escapeHtml(match.slice(0, idx))}</span>:`;
          }
          cls = "js";
        } else if (/^(true|false|null)$/.test(match)) {
          cls = "jb";
        }
        return `<span class="${cls}">${escapeHtml(match)}</span>`;
      }
    );
  }

  /* ---------------- Main Dashboard Renderer ---------------- */

  function renderDashboard(data) {
    const p = pal();
    const k = data.kpis;
    const c = data.correlation;
    const fc = data.forecast_metrics;
    const carb = data.carbon_ets;
    const monthly = data.series.monthly;

    const provBanner = $("provenance-banner");
    const chipLbl = $("provenance-chip-label");
    if (data.meta.is_proxy_baseline) {
      provBanner.innerHTML =
        "<strong>Data Provenance Notice:</strong> Active dataset is the 70-month schema-aligned proxy baseline (" +
        escapeHtml(data.meta.date_start) + " to " + escapeHtml(data.meta.date_end) +
        "; <strong>" + c.complete_quarters_n + " complete quarters</strong>, " + c.dropped_partial_quarters +
        " partial quarter excluded). Upload audited Finnair/Posti CSVs via Admin before live procurement decisions.";
      if (chipLbl) chipLbl.textContent = `70M Proxy · N=${c.complete_quarters_n}`;
    } else {
      provBanner.innerHTML = "<strong>Active Dataset:</strong> " + escapeHtml(data.meta.data_source) + " (" + data.meta.months_count + " months).";
      if (chipLbl) chipLbl.textContent = `${data.meta.months_count}M Custom CSV`;
    }
    provBanner.classList.toggle("hidden", !state.provenanceOpen);

    flashValue("kpi-cargo", fmtNum(k.cargo_12m_tons) + " t");
    $("kpi-cargo-sub").textContent = (k.cargo_yoy_pct >= 0 ? "+" : "") + k.cargo_yoy_pct + "% YoY · " + k.flights_12m.toLocaleString() + " flights";
    flashValue("kpi-modes", k.belly_share_pct + "% / " + k.rfs_share_pct + "%");
    $("kpi-modes-sub").textContent = "Belly " + fmtNum(k.belly_12m_tons) + " t · RFS " + fmtNum(k.rfs_12m_tons) + " t";
    const isFi = window.AeroPostI18n && window.AeroPostI18n.getLang() === "fi";
    $("kpi-corr-title").textContent = isFi
      ? "Posti-korrelaatio (N=" + c.complete_quarters_n + ")"
      : "Posti Correlation (N=" + c.complete_quarters_n + ")";
    flashValue("kpi-corr", "r = " + c.cargo_vs_parcels_r);
    $("kpi-corr-sub").textContent = "R² " + c.cargo_vs_parcels_r2 + " · YoY " + c.cargo_vs_parcels_yoy_r + " · EBIT " + c.cargo_vs_ebit_r;
    $("kpi-ets-title").textContent = isFi
      ? "Postin EU ETS -säästöt (" + carb.posti_hub_share_pct + " %)"
      : "Posti EU ETS Savings (" + carb.posti_hub_share_pct + "% share)";
    flashValue("kpi-ets", fmtEur(carb.ets_cost_saved_posti_eur) + "/yr");
    $("kpi-ets-sub").textContent = fmtNum(carb.co2_saved_posti_tons) + " t CO₂e (Hub: " + fmtEur(carb.ets_cost_saved_hub_eur) + "/yr)";

    const last18 = monthly.slice(-18);
    renderSparkline("spark-cargo", last18.map((m) => m.total_cargo_tons), p.accent);
    renderSparkline("spark-modes", last18.map((m) => (m.belly_cargo_tons / Math.max(1, m.total_cargo_tons)) * 100), p.teal);
    renderSparkline("spark-corr", data.series.quarterly.map((q) => q.posti_intl_parcels_k), p.signal);
    renderSparkline("spark-ets", data.series.forecast.map((f) => f.shocked_tons), p.green);

    // Tab 1 Corridor Strip (Unified hairline cells)
    const corrLabels = [
      ["europe", "Europe Corridor (12M)"],
      ["north_atlantic", "North Atlantic Corridor (12M)"],
      ["asia", "Asia Corridor (12M)"],
    ];
    $("corridor-cards").innerHTML = corrLabels
      .map(([key, title]) => {
        const item = k.corridors_12m[key];
        const cls = item.yoy_pct >= 0 ? "text-green" : "text-red";
        return `<div class="metric-cell">
          <div class="kpi-title">${title}</div>
          <div class="kpi-value kpi-value-md mono">${fmtNum(item.tons)} t <span class="small muted">(${item.share_pct}%)</span></div>
          <div class="kpi-sub mono ${cls}">${item.yoy_pct >= 0 ? "+" : ""}${item.yoy_pct}% YoY</div>
        </div>`;
      })
      .join("");

    renderCorridorLegend();
    renderCorridorsChart(monthly);
    renderModesChart(monthly);

    $("scatter-meta").textContent =
      `N = ${c.complete_quarters_n} complete quarters · Raw r = ${c.cargo_vs_parcels_r} (R² = ${c.cargo_vs_parcels_r2}, p = ${c.cargo_vs_parcels_p}) · YoY r = ${c.cargo_vs_parcels_yoy_r}`;
    $("ebit-meta").textContent =
      `Cargo vs. EBIT: r = ${c.cargo_vs_ebit_r} (R² = ${c.cargo_vs_ebit_r2}, p = ${c.cargo_vs_ebit_p}) · 12M Mean EBIT = ${k.posti_ebit_avg_12m_pct}%`;
    renderScatter(data.series.quarterly);
    renderQuarterlyDual(data.series.quarterly);

    $("ml-bench-meta").innerHTML =
      `12M Holdout: Fourier Ridge <strong>MAPE ${fc.ridge_backtest_mape_pct}%</strong> (RMSE ${fmtNum(fc.ridge_backtest_rmse_tons)} t, MASE ${fc.ridge_backtest_mase}) vs. Seasonal Naive <strong>${fc.seasonal_naive_mape_pct}%</strong> (MASE ${fc.seasonal_naive_mase})`;
    $("fc-summary-pill").innerHTML =
      `Base ${fc.horizon_months}M: ${fmtNum(fc.baseline_horizon_total_tons)} t · Shock: <span class="text-orange">${fmtNum(fc.shocked_horizon_total_tons)} t</span>`;
    renderForecastChart(monthly, data.series.forecast);

    $("anomaly-chips").innerHTML =
      "<span class='muted tiny'>Residual Anomalies:</span>" +
      fc.anomalies
        .map(
          (a) =>
            `<button type="button" class="anomaly-chip" data-date="${escapeHtml(a.date)}">${escapeHtml(a.date)} (${a.residual_pct >= 0 ? "+" : ""}${a.residual_pct}%)</button>`
        )
        .join("");

    $("anomaly-chips").querySelectorAll(".anomaly-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const dt = chip.getAttribute("data-date");
        if (state.chartOpts.forecastHistZoom < 70) {
          state.chartOpts.forecastHistZoom = 70;
          $("forecast-zoom-group").querySelectorAll(".seg-btn").forEach((b) => {
            b.classList.toggle("active", Number(b.getAttribute("data-fzoom")) === 70);
          });
          renderForecastChart(monthly, data.series.forecast);
        }
        const host = $("chart-forecast");
        if (host && host._focusDate) host._focusDate(dt);
      });
    });

    $("carbon-method").textContent = carb.methodology;
    $("carbon-grid").innerHTML = `
      <div class="metric-box">
        <div class="muted tiny">Eligible Intra-EEA Belly (EU ETS)</div>
        <div class="kpi-value kpi-value-sm mono">${fmtNum(carb.eligible_intra_eu_belly_12m_tons)} t</div>
        <div class="muted tiny mono">${fmtNum(carb.co2_intra_eu_ets_12m_tons)} t CO₂e</div>
      </div>
      <div class="metric-box">
        <div class="muted tiny">Long-Haul Belly (ICAO CORSIA)</div>
        <div class="kpi-value kpi-value-sm mono">${fmtNum(carb.long_haul_corsia_belly_12m_tons)} t</div>
        <div class="muted tiny mono">${fmtNum(carb.co2_long_haul_corsia_12m_tons)} t CO₂e</div>
      </div>
      <div class="metric-box">
        <div class="muted tiny">Hub-Wide EU ETS Savings</div>
        <div class="kpi-value kpi-value-sm text-green mono">${fmtEur(carb.ets_cost_saved_hub_eur)}/yr</div>
        <div class="muted tiny mono">${fmtNum(carb.co2_saved_hub_tons)} t CO₂e (${fmtNum(carb.shifted_eu_belly_tons)} t shifted)</div>
      </div>
      <div class="metric-box">
        <div class="muted tiny">Posti-Attributed (${carb.posti_hub_share_pct}% Share)</div>
        <div class="kpi-value kpi-value-sm text-green mono">${fmtEur(carb.ets_cost_saved_posti_eur)}/yr</div>
        <div class="muted tiny mono">${fmtNum(carb.co2_saved_posti_tons)} t CO₂e avoided</div>
      </div>
    `;

    $("risk-table-body").innerHTML = data.risk_matrix
      .map((r) => {
        const cls = r.severity === "High" ? "badge-high" : r.severity === "Medium" ? "badge-medium" : "badge-low";
        return `<tr>
          <td><strong>${escapeHtml(r.risk_factor)}</strong><div class="muted tiny">${escapeHtml(r.trigger_rule)}</div></td>
          <td class="mono">${r.score}/25</td>
          <td><span class="badge ${cls}">${escapeHtml(r.severity)}</span></td>
          <td>${escapeHtml(r.mitigation)}</td>
        </tr>`;
      })
      .join("");

    if (window.AeroPostCopilot && window.AeroPostCopilot.syncAnalytics) {
      window.AeroPostCopilot.syncAnalytics(data);
    } else if (!state.copilotRes && $("copilot-json-panel")) {
      $("copilot-json-panel").innerHTML = highlightJson({
        meta: data.meta,
        kpis: data.kpis,
        correlation: data.correlation,
        forecast_metrics: data.forecast_metrics,
        carbon_ets: data.carbon_ets,
      });
    }
  }

  function renderAudits(data) {
    if (!data) return;
    const passCount = data.asvs_5_0_matrix.filter((r) => r.status === "PASS").length;
    const partialCount = data.asvs_5_0_matrix.length - passCount;
    $("asvs-summary-pill").textContent = `${passCount} PASS · ${partialCount} Prod TLS`;

    $("asvs-table-body").innerHTML = data.asvs_5_0_matrix
      .map((row) => {
        const cls = row.status.startsWith("PASS") ? "badge-pass" : "badge-partial";
        return `<tr>
          <td><code>${escapeHtml(row.domain)}</code></td>
          <td><strong>${escapeHtml(row.area)}</strong></td>
          <td>${escapeHtml(row.control)}</td>
          <td><span class="badge ${cls}">${escapeHtml(row.status)}</span></td>
        </tr>`;
      })
      .join("");

    $("sec-log-title").textContent =
      "SecurityAuditLog (" + (data.scope === "global_admin_view" ? "Admin Global" : "Own-Session Scoped") + ")";

    $("sec-log-body").innerHTML = data.security_logs
      .map((s) => {
        const evCls = /DENIED|FAILED|REJECTED|BLOCKED/.test(s.event_type)
          ? "ev-deny"
          : /SUCCESS|OK|IMPORTED/.test(s.event_type)
          ? "ev-ok"
          : "ev-info";
        return `<tr>
          <td><span class="ev-chip ${evCls}">${escapeHtml(s.event_type)}</span></td>
          <td class="mono">${escapeHtml(s.username)}</td>
          <td>${escapeHtml(s.detail)}</td>
        </tr>`;
      })
      .join("");

    $("ai-log-body").innerHTML = data.ai_logs.length
      ? data.ai_logs
          .map(
            (a) => `<tr>
              <td><code>${escapeHtml(a.model_used)}</code></td>
              <td class="mono">${escapeHtml(a.username)}</td>
              <td>${escapeHtml(a.question)}</td>
            </tr>`
          )
          .join("")
      : "<tr><td colspan='3' class='muted'>No Copilot queries logged in this scope yet.</td></tr>";
  }

  /* ---------------- Data Loaders & Event Wiring ---------------- */

  async function loadAnalytics() {
    try {
      const qs = new URLSearchParams(state.params).toString();
      const data = await apiFetch("/api/analytics?" + qs);
      state.analytics = data;
      renderDashboard(data);
    } catch (err) {
      if (err.status === 401) showLogin();
      else showActionBanner("error", err.message);
    }
  }

  async function loadAudits() {
    try {
      const data = await apiFetch("/api/audit-logs");
      state.auditData = data;
      renderAudits(data);
    } catch (err) {
      if (err.status === 401) showLogin();
    }
  }

  function scheduleAnalyticsReload() {
    clearTimeout(state.debounceTimer);
    state.debounceTimer = setTimeout(loadAnalytics, 110);
  }

  async function loadScenarios() {
    try {
      const res = await apiFetch("/api/scenarios");
      if (res && Array.isArray(res.scenarios)) {
        state.scenarios = res.scenarios;
        renderScenarioControls();
      }
    } catch (_err) {
      // Auth handled by main shell
    }
  }

  function renderScenarioControls() {
    const scenarios = state.scenarios;
    if (!scenarios.length) return;
    const fi = isFiLang();
    const active = getScenarioById(state.activeScenarioId);

    // 1. Grouped Inline Macro <select>
    const sel = $("macro-scenario-select");
    if (sel) {
      const domains = ["Baseline", "Geopolitical", "Operations", "Climate & Policy", "Commercial"];
      const domainLabelsFi = {
        Baseline: "Perustaso",
        Geopolitical: "Geopolitiikka",
        Operations: "Operointi & Sää",
        "Climate & Policy": "Ilmasto & EU-sääntely",
        Commercial: "Kaupallinen & Strategia",
      };
      let optHtml = "";
      domains.forEach((dom) => {
        const items = scenarios.filter((s) => s.domain === dom);
        if (!items.length) return;
        const lbl = fi ? domainLabelsFi[dom] || dom : dom;
        optHtml += `<optgroup label="${escapeHtml(lbl)}">`;
        items.forEach((s) => {
          const selected = s.id === state.activeScenarioId ? " selected" : "";
          optHtml += `<option value="${escapeHtml(s.id)}"${selected}>${escapeHtml(s.code)} · ${escapeHtml(getScenarioName(s))}</option>`;
        });
        optHtml += `</optgroup>`;
      });
      if (state.activeScenarioId === "custom") {
        optHtml += `<option value="custom" selected>${fi ? "Mukautetut liukusäätimet" : "Custom Slider Parameters"}</option>`;
      }
      sel.innerHTML = optHtml;
    }

    // 2. Inline Verified Citation Bar (on IQ1–IQ4)
    if ($("macro-ref-code") && $("macro-ref-basis") && $("macro-ref-source")) {
      if (active) {
        $("macro-ref-code").textContent = active.code;
        $("macro-ref-basis").textContent = active.description;
        $("macro-ref-source").textContent = (fi ? "Lähde: " : "Source: ") + active.source_citation;
      } else {
        $("macro-ref-code").textContent = "CUSTOM";
        $("macro-ref-basis").textContent = fi
          ? "Mukautettu What-If -skenaario manuaalisilla säätimillä."
          : "Manual What-If parameter combination overriding preset defaults.";
        $("macro-ref-source").textContent = fmtMacroParamsShort(state.params);
      }
    }

    // 3. Slide-Over Drawer 12-Scenario Library List
    const listHost = $("drawer-scenario-list");
    if (listHost) {
      const visible = scenarios.filter(
        (s) => state.drawerDomainFilter === "ALL" || s.domain === state.drawerDomainFilter
      );
      if ($("drawer-scen-count")) {
        $("drawer-scen-count").textContent = fi ? `${scenarios.length} referoitua` : `${scenarios.length} Verified`;
      }
      listHost.innerHTML = visible
        .map((s) => {
          const isAct = s.id === state.activeScenarioId;
          const kindCls = s.kind === "resilience" ? "is-resilience" : "";
          const dotCls =
            s.kind === "resilience" ? "scen-dot-resilience" : s.kind === "stress" ? "scen-dot-stress" : "scen-dot-baseline";
          return (
            `<button type="button" class="drawer-scen-item ${kindCls} ${isAct ? "active" : ""}" data-scen-id="${escapeHtml(s.id)}">` +
            `<div class="drawer-scen-row">` +
            `<span class="rm-scen-code-wrap mono"><span class="scen-dot ${dotCls}" aria-hidden="true"></span>${escapeHtml(s.code)}</span>` +
            `<span class="drawer-scen-meta">${escapeHtml(fmtMacroParamsShort(s.macro_params))}</span>` +
            `</div>` +
            `<div class="drawer-scen-title">${escapeHtml(getScenarioName(s))}</div>` +
            `<div class="drawer-scen-src mono">${escapeHtml(s.source_citation)}</div>` +
            `</button>`
          );
        })
        .join("");

      listHost.querySelectorAll(".drawer-scen-item").forEach((btn) => {
        btn.addEventListener("click", () => {
          applyScenarioById(btn.getAttribute("data-scen-id"));
        });
      });
    }

    // 4. Slide-Over Drawer Active Reference Box
    if ($("drawer-ref-title") && $("drawer-ref-code") && $("drawer-ref-basis") && $("drawer-ref-source")) {
      if (active) {
        $("drawer-ref-title").textContent = getScenarioName(active);
        $("drawer-ref-code").textContent = `${active.code} · ${active.reference_year}`;
        $("drawer-ref-basis").textContent = active.historical_basis;
        $("drawer-ref-source").textContent = (fi ? "Lähde: " : "Source: ") + active.source_citation;
      } else {
        $("drawer-ref-title").textContent = fi ? "Mukautetut säätimet" : "Custom Slider Parameters";
        $("drawer-ref-code").textContent = "CUSTOM";
        $("drawer-ref-basis").textContent = fi
          ? "Säädät ennustehorisonttia, kapasiteettishokkia, RFS-siirtymää, EU ETS -hintaa ja Postin osuutta käsin."
          : "Manually overriding horizon, capacity shock, RFS diversion, EU ETS allowance price, or Posti hub share.";
        $("drawer-ref-source").textContent = fmtMacroParamsShort(state.params);
      }
    }
  }

  function applyScenarioById(id, opts = {}) {
    stopDemoPlayback();
    const sc = getScenarioById(id);
    if (!sc || !sc.macro_params) return;
    state.activeScenarioId = sc.id;
    state.params = Object.assign({}, sc.macro_params);
    syncSlidersToState();
    renderScenarioControls();
    if (opts.switchTab) {
      const tabBtn = document.querySelector(`.tab-btn[data-tab="${opts.switchTab}"]`);
      if (tabBtn) tabBtn.click();
    }
    loadAnalytics();
    if (!opts.silent) {
      toast(`Applied ${sc.code}: ${getScenarioName(sc)}`, "info");
    }
  }

  function setActivePresetButton(name) {
    state.activeScenarioId = name || "custom";
    renderScenarioControls();
  }

  function initEvents() {
    // Scenario Drawer triggers
    if ($("btn-open-scenarios")) $("btn-open-scenarios").addEventListener("click", openScenarioDrawer);
    if ($("btn-rail-scenarios")) $("btn-rail-scenarios").addEventListener("click", openScenarioDrawer);
    if ($("btn-inline-sliders")) $("btn-inline-sliders").addEventListener("click", openScenarioDrawer);
    if ($("btn-close-scenarios")) $("btn-close-scenarios").addEventListener("click", closeScenarioDrawer);
    if ($("scenario-backdrop")) $("scenario-backdrop").addEventListener("click", closeScenarioDrawer);

    // Provenance chip toggle
    if ($("btn-toggle-provenance")) {
      $("btn-toggle-provenance").addEventListener("click", () => {
        state.provenanceOpen = !state.provenanceOpen;
        $("provenance-banner").classList.toggle("hidden", !state.provenanceOpen);
      });
    }

    // Governance tab GDPR test shortcut
    if ($("btn-gov-gdpr-test")) {
      $("btn-gov-gdpr-test").addEventListener("click", () => {
        if ($("btn-test-gdpr")) $("btn-test-gdpr").click();
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeScenarioDrawer();
    });

    // Quick sandbox credential buttons
    $("btn-fill-admin").addEventListener("click", () => {
      $("login-email").value = "admin@posti.demo";
      $("login-password").value = "Admin2026!";
      toast("Filled Admin sandbox credentials", "info");
    });
    $("btn-fill-analyst").addEventListener("click", () => {
      $("login-email").value = "analyst@posti.demo";
      $("login-password").value = "Analyst2026!";
      toast("Filled Analyst sandbox credentials", "info");
    });

    // Step 1 Login
    $("login-step1-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      showLoginError("");
      $("btn-step1").disabled = true;
      try {
        const res = await apiFetch("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({
            username: $("login-email").value.trim(),
            password: $("login-password").value,
          }),
        });
        state.preMfaToken = res.pre_mfa_token;
        $("totp-qr-img").src = res.qr_code_data_uri;
        $("totp-account-meta").textContent = "Account: " + res.username + " (" + res.role + ")";
        $("login-step1-form").classList.add("hidden");
        $("login-step2-form").classList.remove("hidden");
        $("step-pill-1").classList.remove("active");
        $("step-pill-2").classList.add("active");
        $("totp-input").focus();
      } catch (err) {
        showLoginError(err.message);
      } finally {
        $("btn-step1").disabled = false;
      }
    });

    $("btn-back-step1").addEventListener("click", () => {
      showLoginError("");
      $("login-step2-form").classList.add("hidden");
      $("login-step1-form").classList.remove("hidden");
      $("step-pill-1").classList.add("active");
      $("step-pill-2").classList.remove("active");
    });

    // Step 2 Verify 2FA
    $("login-step2-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      showLoginError("");
      $("btn-step2").disabled = true;
      try {
        const res = await apiFetch("/api/auth/verify-2fa", {
          method: "POST",
          body: JSON.stringify({
            pre_mfa_token: state.preMfaToken,
            totp_code: $("totp-input").value.trim(),
          }),
        });
        toast("Signed in via 160-bit RFC 6238 TOTP 2FA", "success");
        showApp(res.user);
      } catch (err) {
        showLoginError(err.message);
      } finally {
        $("btn-step2").disabled = false;
      }
    });

    // 1-Click Guest Preview
    $("btn-guest-demo").addEventListener("click", async () => {
      showLoginError("");
      $("btn-guest-demo").disabled = true;
      try {
        const res = await apiFetch("/api/auth/guest-demo", { method: "POST" });
        toast("Advisor Read-Only Guest session active (60 min)", "info");
        showApp(res.user);
      } catch (err) {
        showLoginError(err.message);
      } finally {
        $("btn-guest-demo").disabled = false;
      }
    });

    // Logout
    $("btn-logout").addEventListener("click", async () => {
      try {
        await apiFetch("/api/auth/logout", { method: "POST" });
        toast("Session revoked server-side (ASVS V7.4.1)", "info");
      } finally {
        state.analytics = null;
        state.copilotRes = null;
        showLogin();
      }
    });

    // Export JSON Report
    $("btn-export-json").addEventListener("click", () => {
      if (!state.analytics) return;
      const blob = new Blob(
        [JSON.stringify({ exported_at: new Date().toISOString(), user: state.user, analytics: state.analytics, copilot: state.copilotRes }, null, 2)],
        { type: "application/json" }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "aeropost_ai_v2_7_executive_report.json";
      a.click();
      URL.revokeObjectURL(url);
      toast("Downloaded aeropost_ai_v2_7_executive_report.json", "success");
    });

    // 12-Scenario Library Controls (Inline Select, Reset, Drawer Domain Filter & Risk Jump)
    if ($("macro-scenario-select")) {
      $("macro-scenario-select").addEventListener("change", (e) => {
        const id = e.target.value;
        if (id && id !== "custom") applyScenarioById(id);
      });
    }
    if ($("btn-macro-reset-base")) {
      $("btn-macro-reset-base").addEventListener("click", () => applyScenarioById("baseline"));
    }
    if ($("btn-macro-jump-risk")) {
      $("btn-macro-jump-risk").addEventListener("click", () => {
        const targetId = state.activeScenarioId && state.activeScenarioId !== "custom" ? state.activeScenarioId : "baseline";
        const tabBtn = document.querySelector('.tab-btn[data-tab="riskmgr"]');
        if (tabBtn) tabBtn.click();
        if (window.AeroPostRiskManager && window.AeroPostRiskManager.selectScenario) {
          window.AeroPostRiskManager.selectScenario(targetId);
        }
      });
    }
    if ($("drawer-domain-filter")) {
      $("drawer-domain-filter").querySelectorAll(".seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.drawerDomainFilter = btn.getAttribute("data-ddom") || "ALL";
          $("drawer-domain-filter").querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
          renderScenarioControls();
        });
      });
    }

    // Live Scenario Playback Button (Cycles 6 Verified Real-World Scenarios)
    $("btn-animate-demo").addEventListener("click", () => {
      if (state.demoTimer) {
        stopDemoPlayback();
        toast("Paused live scenario playback", "info");
        return;
      }
      const demoIds = ["baseline", "airspace", "winter_strike", "ets_shock", "q4_surge", "dual_pivot_2028"];
      state.demoStep = 0;
      const btn = $("btn-animate-demo");
      btn.classList.add("playing");
      btn.textContent = isFiLang() ? "Pysäytä" : "Stop Demo";
      document.querySelector('.tab-btn[data-tab="forecast"]').click();
      const applyFrame = () => {
        const id = demoIds[state.demoStep % demoIds.length];
        const sc = getScenarioById(id);
        if (sc && sc.macro_params) {
          state.activeScenarioId = sc.id;
          state.params = Object.assign({}, sc.macro_params);
          syncSlidersToState();
          renderScenarioControls();
          loadAnalytics();
          toast(`Demo ${sc.code}: ${getScenarioName(sc)}`, "info");
        }
        state.demoStep += 1;
      };
      applyFrame();
      state.demoTimer = setInterval(applyFrame, 2600);
    });

    // Navigation Tabs
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-tab");
        state.activeTab = tab;
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
        $("tab-" + tab).classList.remove("hidden");
        syncContextualChrome(tab);
        if (window.AeroPostGuide) window.AeroPostGuide.setTab(tab);
        if (tab === "governance") loadAudits();
        if (tab === "mission" && window.AeroPostMission) window.AeroPostMission.load();
        if (tab === "riskmgr" && window.AeroPostRiskManager) window.AeroPostRiskManager.load();
        if (tab === "command" && window.AeroPostBigData) window.AeroPostBigData.load();
        if (tab === "strategy" && window.AeroPostMLStrategy) window.AeroPostMLStrategy.load();
        window.scrollTo({ top: 0, behavior: "instant" });
      });
    });

    // Chart Zoom & Mode Toggles
    $("corridor-zoom-group").querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.chartOpts.corridorZoom = Number(btn.getAttribute("data-zoom"));
        $("corridor-zoom-group").querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
        if (state.analytics) renderCorridorsChart(state.analytics.series.monthly);
      });
    });

    $("forecast-zoom-group").querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.chartOpts.forecastHistZoom = Number(btn.getAttribute("data-fzoom"));
        $("forecast-zoom-group").querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
        if (state.analytics) renderForecastChart(state.analytics.series.monthly, state.analytics.series.forecast);
      });
    });

    $("mode-view-group").querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.chartOpts.modeView = btn.getAttribute("data-mode");
        $("mode-view-group").querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
        if (state.analytics) renderModesChart(state.analytics.series.monthly);
      });
    });

    // Sliders
    const bindSlider = (id, key) => {
      $(id).addEventListener("input", (e) => {
        stopDemoPlayback();
        state.params[key] = Number(e.target.value);
        syncSlidersToState();
        setActivePresetButton("");
        scheduleAnalyticsReload();
      });
    };
    bindSlider("sl-horizon", "horizon_months");
    bindSlider("sl-shock", "capacity_shock_pct");
    bindSlider("sl-rfs", "rfs_shift_pct");
    bindSlider("sl-ets", "eu_ets_price_eur");
    bindSlider("sl-posti-share", "posti_hub_share_pct");

    // CSV Upload
    $("csv-upload-input").addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      hideActionBanner();
      const fd = new FormData();
      fd.append("file", file);
      try {
        const res = await apiFetch("/api/upload-csv", { method: "POST", body: fd });
        showActionBanner("success", `Imported ${res.rows_imported} clean rows (${res.data_source}).`);
        loadAnalytics();
        loadAudits();
      } catch (err) {
        showActionBanner("error", `HTTP ${err.status || ""}: ${err.message}`);
        loadAudits();
      } finally {
        e.target.value = "";
      }
    });

    // Built-in Live GDPR Test Button
    $("btn-test-gdpr").addEventListener("click", async () => {
      hideActionBanner();
      const csvText = "date,customer_email,total_cargo_tons\n2025-01-01,matti@example.fi,12000\n";
      const fd = new FormData();
      fd.append("file", new Blob([csvText], { type: "text/csv" }), "gdpr_rejection_test.csv");
      try {
        await apiFetch("/api/upload-csv", { method: "POST", body: fd });
      } catch (err) {
        showActionBanner("error", `Security / GDPR Guard Verified (HTTP ${err.status}): ${err.message}`);
        loadAudits();
      }
    });

    // Reset Baseline
    $("btn-reset-db").addEventListener("click", async () => {
      hideActionBanner();
      try {
        const res = await apiFetch("/api/reset-data", { method: "POST" });
        showActionBanner("success", `Restored 70-month baseline dataset (${res.rows_restored} rows).`);
        loadAnalytics();
        loadAudits();
      } catch (err) {
        showActionBanner("error", `HTTP ${err.status || ""}: ${err.message}`);
        loadAudits();
      }
    });

    // Copilot events are delegated cleanly to copilot.js (AeroPostCopilot)
  }

  // Boot
  window.AeroPostScenarios = {
    applyMacro: applyScenarioById,
    list: () => state.scenarios,
  };
  initEvents();
  window.addEventListener("aeropost:langchange", () => {
    renderScenarioControls();
    if (state.analytics) renderDashboard(state.analytics);
    syncContextualChrome(state.activeTab);
  });
  window.addEventListener("aeropost:themechange", () => {
    if (state.analytics) renderDashboard(state.analytics);
  });
  apiFetch("/api/auth/me")
    .then((res) => showApp(res.user))
    .catch(() => showLogin());
})();
