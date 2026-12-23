/* AeroPost AI v2.7 — Enterprise ISO 31000 Supply Chain Risk Manager UI Engine
 * Theme-aware Nordic Alabaster / Obsidian Instrument SVGs · Zero inline style="..." attributes (100% CSP safe).
 */

(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  const rmState = {
    scenario: "baseline",
    domainFilter: "ALL",
    matrixMode: "residual",
    matrixView: "3d",
    landscape3d: null,
    catFilter: "ALL",
    sevFilter: "ALL",
    data: null,
    wired: false,
  };

  function isFi() {
    return Boolean(window.AeroPostI18n && window.AeroPostI18n.getLang() === "fi");
  }

  function scenTitle(s) {
    return isFi() && s.name_fi ? s.name_fi : s.name;
  }

  function fmtMacroShort(mp) {
    if (!mp) return "";
    const sh = mp.capacity_shock_pct > 0 ? `+${mp.capacity_shock_pct}%` : `${mp.capacity_shock_pct}%`;
    return `${sh} cap · ${mp.rfs_shift_pct}% RFS · €${mp.eu_ets_price_eur}/t`;
  }

  const $ = (id) => document.getElementById(id);

  function pal() {
    return window.AeroPostTheme ? window.AeroPostTheme.palette() : {};
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach((k) => el.setAttribute(k, String(attrs[k])));
    return el;
  }

  function readCookie(name) {
    const match = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return match ? decodeURIComponent(match[1]) : "";
  }

  function fmtEurM(v) {
    const n = Number(v || 0);
    if (Math.abs(n) >= 1e6) return "€" + (n / 1e6).toFixed(1) + "M";
    if (Math.abs(n) >= 1e3) return "€" + (n / 1e3).toFixed(0) + "K";
    return "€" + Math.round(n).toLocaleString("en-US");
  }

  function notify(msg, kind = "info") {
    const host = $("toast-stack");
    if (!host) return;
    const el = document.createElement("div");
    el.className = "toast-item toast-" + kind;
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  function createSvgTip(svg) {
    const p = pal();
    const g = svgEl("g", { visibility: "hidden", "pointer-events": "none" });
    const bg = svgEl("rect", {
      x: 0, y: 0, width: 220, height: 74, rx: 6, ry: 6,
      fill: p.tipBg, "fill-opacity": "0.97", stroke: p.tipBorder, "stroke-width": "1",
    });
    g.appendChild(bg);
    const title = svgEl("text", { x: 11, y: 18, fill: p.tipTitle, "font-size": "11", "font-weight": "600", "font-family": p.fontSans });
    g.appendChild(title);
    const lines = [];
    for (let i = 0; i < 4; i++) {
      const t = svgEl("text", { x: 11, y: 34 + i * 14, fill: p.tipText, "font-size": "10", "font-family": p.fontMono });
      g.appendChild(t);
      lines.push(t);
    }
    svg.appendChild(g);
    return {
      show(x, y, svgW, svgH, heading, rows) {
        title.textContent = heading;
        let maxLen = heading.length;
        lines.forEach((ln, idx) => {
          if (idx < rows.length) {
            ln.textContent = rows[idx].text;
            ln.setAttribute("fill", rows[idx].color || p.tipText);
            maxLen = Math.max(maxLen, rows[idx].text.length);
          } else {
            ln.textContent = "";
          }
        });
        const boxW = Math.max(180, Math.min(310, maxLen * 6.3 + 24));
        const boxH = 26 + rows.length * 14;
        bg.setAttribute("width", String(boxW));
        bg.setAttribute("height", String(boxH));
        let tx = x + 14;
        if (tx + boxW > svgW - 10) tx = x - boxW - 14;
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

  /* ---------------- 1. Compact Theme-Aware Risk Reduction Ring ---------------- */

  function renderPostureRing(reductionPct, avgRes) {
    const host = $("rm-posture-ring");
    if (!host) return;
    const p = pal();
    const pct = Math.max(0, Math.min(100, Number(reductionPct || 0)));
    const r = 24, circ = 2 * Math.PI * r;
    const off = circ * (1 - pct / 100);
    const col = pct >= 45 ? p.green : pct >= 25 ? p.signal : p.red;

    host.innerHTML =
      `<svg viewBox="0 0 64 64" font-family=${p.fontMono}>` +
      `<circle cx="32" cy="32" r="${r}" fill="none" stroke="${p.ringTrack}" stroke-width="5"/>` +
      `<circle cx="32" cy="32" r="${r}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" ` +
      `stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}" transform="rotate(-90 32 32)" class="gauge-ring-fg"/>` +
      `<text x="32" y="31" text-anchor="middle" font-size="11.5" font-weight="600" fill="${p.ink}">−${pct.toFixed(0)}%</text>` +
      `<text x="32" y="42" text-anchor="middle" font-size="8" fill="${p.inkMuted}">${avgRes}/25</text>` +
      `</svg>`;
  }

  /* ---------------- 2. Interactive 5x5 ISO 31000 Heatmap Matrix ---------------- */

  function cellFill(l, i, p) {
    const score = l * i;
    if (score >= 20) return p.red;
    if (score >= 15) return p.signal;
    if (score >= 8) return p.amber;
    return p.green;
  }

  function renderHeatmap5x5(risks) {
    const host = $("rm-heatmap-5x5");
    if (!host) return;
    const p = pal();
    const isInh = rmState.matrixMode === "inherent";

    const W = 540, H = 310, padL = 82, padR = 16, padT = 14, padB = 46;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const cw = plotW / 5, ch = plotH / 5;

    const lLabels = ["1 Rare", "2 Unlikely", "3 Possible", "4 Likely", "5 Almost Cert."];
    const iLabels = ["1 Minor", "2 Mod.", "3 Serious", "4 Major", "5 Catast."];
    const cellOp = p.dark ? "0.20" : "0.13";
    const strokeOp = p.dark ? "0.40" : "0.35";

    let html = `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>`;

    for (let l = 1; l <= 5; l++) {
      const y = padT + (5 - l) * ch;
      html += `<text x="${padL - 8}" y="${(y + ch / 2 + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="500" fill="${p.axis}">${lLabels[l - 1]}</text>`;
      for (let i = 1; i <= 5; i++) {
        const x = padL + (i - 1) * cw;
        const fill = cellFill(l, i, p);
        html += `<rect x="${(x + 2).toFixed(1)}" y="${(y + 2).toFixed(1)}" width="${(cw - 4).toFixed(1)}" height="${(ch - 4).toFixed(1)}" rx="5" fill="${fill}" fill-opacity="${cellOp}" stroke="${fill}" stroke-opacity="${strokeOp}" stroke-width="1"/>`;
        html += `<text x="${(x + cw - 7).toFixed(1)}" y="${(y + 14).toFixed(1)}" text-anchor="end" font-family=${p.fontMono} font-size="8.5" font-weight="500" fill="${p.inkMuted}">${l * i}</text>`;
      }
    }

    for (let i = 1; i <= 5; i++) {
      const x = padL + (i - 1) * cw + cw / 2;
      html += `<text x="${x.toFixed(1)}" y="${H - 24}" text-anchor="middle" font-size="9.5" font-weight="500" fill="${p.axis}">${iLabels[i - 1]}</text>`;
    }
    html += `<text x="${padL + plotW / 2}" y="${H - 7}" text-anchor="middle" font-size="10" font-weight="500" fill="${p.inkSecondary}">Impact Severity (${isInh ? "Inherent Unmitigated" : "Residual After Controls"})</text>`;

    const cellGroups = {};
    risks.forEach((r, idx) => {
      const l = isInh ? r.inherent_likelihood : r.residual_likelihood;
      const imp = isInh ? r.inherent_impact : r.residual_impact;
      const key = `${l}-${imp}`;
      (cellGroups[key] = cellGroups[key] || []).push({ r, idx, l, imp });
    });

    const plotted = [];
    Object.values(cellGroups).forEach((grp) => {
      grp.forEach((entry, k) => {
        const baseX = padL + (entry.imp - 1) * cw + cw / 2;
        const baseY = padT + (5 - entry.l) * ch + ch / 2;
        let ox = 0, oy = 0;
        if (grp.length === 2) {
          ox = k === 0 ? -20 : 20;
        } else if (grp.length >= 3) {
          const ang = (k / grp.length) * 2 * Math.PI - Math.PI / 2;
          ox = Math.cos(ang) * 20;
          oy = Math.sin(ang) * 12;
        }
        const cx = baseX + ox;
        const cy = baseY + oy;
        const col = cellFill(entry.l, entry.imp, p);
        const shortNum = entry.r.risk_code.replace(/^RSK-0*/, "R");
        plotted.push({ cx, cy, r: entry.r, idx: entry.idx });
        if (entry.r.stressed && !isInh) {
          html += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="12.5" fill="none" stroke="${p.red}" stroke-width="1.6" class="svg-radar-ring"/>`;
        } else if (entry.r.mitigated && !isInh) {
          html += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="15.5" fill="none" stroke="${p.green}" stroke-width="1.6" stroke-dasharray="3,2"/>`;
        }
        html += `<circle class="rm-bubble" data-idx="${entry.idx}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="12" fill="${col}" stroke="${p.strokeOnFill}" stroke-width="1.8"/>`;
        html += `<text x="${cx.toFixed(1)}" y="${(cy + 3.2).toFixed(1)}" text-anchor="middle" font-family=${p.fontMono} font-size="9" font-weight="600" fill="#ffffff" pointer-events="none">${esc(shortNum)}</text>`;
      });
    });

    html += `</svg>`;
    host.innerHTML = html;

    const svg = host.querySelector("svg");
    const tip = createSvgTip(svg);
    const byIdx = {};
    plotted.forEach((pt) => (byIdx[pt.idx] = pt));

    svg.querySelectorAll(".rm-bubble").forEach((el) => {
      const idx = Number(el.getAttribute("data-idx"));
      const pt = byIdx[idx];
      if (!pt) return;
      el.addEventListener("mouseenter", () => {
        const r = pt.r;
        tip.show(pt.cx, pt.cy, W, H, `${r.risk_code} · ${r.title.slice(0, 32)}${r.title.length > 32 ? "…" : ""}`, [
          { text: `Score: ${r.inherent_score}/25 → ${r.residual_score}/25 (${r.residual_severity})`, color: "#fca5a5" },
          { text: `VaR: ${fmtEurM(r.financial_exposure_eur)} → ${fmtEurM(r.residual_exposure_eur)}`, color: "#fdba74" },
          { text: `Owner: ${r.owner} · Control ${r.mitigation_progress_pct}%`, color: "#6ee7b7" },
          { text: `Click bubble to filter (${r.category})`, color: "#93c5fd" },
        ]);
      });
      el.addEventListener("mouseleave", () => tip.hide());
      el.addEventListener("click", () => {
        rmState.catFilter = rmState.catFilter === pt.r.category ? "ALL" : pt.r.category;
        if ($("rm-f-cat")) $("rm-f-cat").value = rmState.catFilter;
        if (rmState.data) renderRiskTable(rmState.data.risks);
      });
    });
  }

  /* ---------------- 3. Inherent vs. Residual Category Exposure Chart ---------------- */

  function renderCategoryChart(categories) {
    const host = $("rm-category-chart");
    if (!host || !categories.length) return;
    const p = pal();

    const W = 540, H = 310, padL = 154, padR = 72, padT = 18, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const maxEur = Math.max(...categories.map((c) => c.inherent_eur), 1);
    const rowH = plotH / categories.length;
    const xLen = (v) => Math.max(4, (v / maxEur) * plotW);

    let html = `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>`;
    for (let g = 0; g <= 4; g++) {
      const val = (maxEur * g) / 4;
      const x = padL + (plotW * g) / 4;
      html += `<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + plotH}" stroke="${p.grid}" stroke-dasharray="2,3"/>`;
      html += `<text x="${x.toFixed(1)}" y="${H - 20}" text-anchor="middle" font-family=${p.fontMono} font-size="9.5" fill="${p.axis}">${fmtEurM(val)}</text>`;
    }

    categories.forEach((c, idx) => {
      const y = padT + idx * rowH;
      const inhW = xLen(c.inherent_eur);
      const resW = xLen(c.residual_eur);
      const label = c.category.length > 24 ? c.category.slice(0, 23) + "…" : c.category;

      html += `<text x="${padL - 10}" y="${(y + rowH / 2 + 2).toFixed(1)}" text-anchor="end" font-size="10.5" font-weight="500" fill="${p.ink}">${esc(label)}</text>`;
      html += `<rect x="${padL}" y="${(y + 6).toFixed(1)}" width="${inhW.toFixed(1)}" height="10" rx="2.5" fill="${p.red}" fill-opacity="0.34" stroke="${p.red}" stroke-opacity="0.65" stroke-width="0.8"/>`;
      html += `<rect x="${padL}" y="${(y + 19).toFixed(1)}" width="${resW.toFixed(1)}" height="10" rx="2.5" fill="${p.accent}"/>`;
      html += `<text x="${(padL + inhW + 6).toFixed(1)}" y="${(y + 14.5).toFixed(1)}" font-family=${p.fontMono} font-size="9.5" fill="${p.inkMuted}">${fmtEurM(c.inherent_eur)}</text>`;
      html += `<text x="${(padL + resW + 6).toFixed(1)}" y="${(y + 27.5).toFixed(1)}" font-family=${p.fontMono} font-size="9.5" font-weight="600" fill="${p.green}">${fmtEurM(c.residual_eur)} (−${c.reduction_pct}%)</text>`;
    });

    html += `<rect x="${padL}" y="${H - 10}" width="10" height="7" rx="1.5" fill="${p.red}" fill-opacity="0.38" stroke="${p.red}" stroke-width="0.7"/><text x="${padL + 14}" y="${H - 3}" font-size="9.5" fill="${p.axis}">Inherent Exposure</text>`;
    html += `<rect x="${padL + 132}" y="${H - 10}" width="10" height="7" rx="1.5" fill="${p.accent}"/><text x="${padL + 146}" y="${H - 3}" font-size="9.5" fill="${p.axis}">Residual VaR (After Controls)</text>`;
    html += `</svg>`;
    host.innerHTML = html;
  }

  /* ---------------- 4. Interactive Risk Register Table ---------------- */

  function svgProg(pct) {
    const p = pal();
    const w = Math.max(2, Math.min(100, Number(pct || 0)));
    const col = w >= 75 ? p.green : w >= 50 ? p.accent : p.signal;
    return `<svg class="svg-bar-track" viewBox="0 0 100 5" preserveAspectRatio="none">` +
      `<rect x="0" y="0" width="100" height="5" rx="2.5" fill="${p.barTrack}"/>` +
      `<rect x="0" y="0" width="${w.toFixed(0)}" height="5" rx="2.5" fill="${col}"/></svg>`;
  }

  function sevBadgeCls(sev) {
    if (sev === "Critical") return "badge-crit";
    if (sev === "High") return "badge-high";
    if (sev === "Medium") return "badge-medium";
    return "badge-low";
  }

  function statusBadgeCls(st) {
    if (st === "Escalated") return "badge-escalated";
    if (st === "Contained") return "badge-contained";
    if (st === "Mitigating") return "badge-mitigating";
    return "badge-open";
  }

  function renderRiskTable(allRisks) {
    const filtered = allRisks.filter((r) => {
      if (rmState.catFilter !== "ALL" && r.category !== rmState.catFilter) return false;
      if (rmState.sevFilter !== "ALL" && r.residual_severity !== rmState.sevFilter) return false;
      return true;
    });

    $("rm-reg-meta").textContent =
      `Showing ${filtered.length} of ${allRisks.length} enterprise risks · Scenario: ${rmState.data.active_scenario.code || ""} ${scenTitle(rmState.data.active_scenario)}`;

    $("rm-table-body").innerHTML = filtered.length
      ? filtered
          .map((r) => {
            const stressTag = r.stressed
              ? " <span class='badge badge-high'>STRESSED</span>"
              : r.mitigated
                ? " <span class='badge badge-contained'>MITIGATED</span>"
                : "";
            return `<tr>
              <td><code>${esc(r.risk_code)}</code></td>
              <td>
                <strong>${esc(r.title)}</strong>${stressTag}
                <div class="muted tiny">${esc(r.mitigation_plan)}</div>
              </td>
              <td>
                <strong>${esc(r.category)}</strong>
                <div class="muted tiny">${esc(r.owner)} · ${esc(r.corridor_scope)}</div>
              </td>
              <td>
                <code>${r.inherent_score} → ${r.residual_score}</code>
                <div class="mt-6"><span class="badge ${sevBadgeCls(r.residual_severity)}">${esc(r.residual_severity)}</span></div>
              </td>
              <td>
                <strong class="mono">${fmtEurM(r.residual_exposure_eur)}</strong>
                <div class="muted tiny mono">of ${fmtEurM(r.financial_exposure_eur)}</div>
              </td>
              <td>
                <div class="tiny mono"><strong>${r.mitigation_progress_pct}%</strong></div>
                ${svgProg(r.mitigation_progress_pct)}
              </td>
              <td><span class="badge ${statusBadgeCls(r.status)}">${esc(r.status)}</span></td>
              <td>
                <div class="rm-act-row">
                  <button type="button" class="rm-mini-act" data-act="mitigate" data-id="${r.id}">+20%</button>
                  <button type="button" class="rm-mini-act" data-act="escalate" data-id="${r.id}">${r.status === "Escalated" ? "Contain" : "Escalate"}</button>
                  <button type="button" class="rm-mini-act rm-mini-del" data-act="delete" data-id="${r.id}" aria-label="Delete risk">×</button>
                </div>
              </td>
            </tr>`;
          })
          .join("")
      : "<tr><td colspan='8' class='muted'>No risks match the active category or severity filter.</td></tr>";

    $("rm-table-body").querySelectorAll(".rm-mini-act").forEach((btn) => {
      btn.addEventListener("click", () => handleRowAction(btn.getAttribute("data-act"), Number(btn.getAttribute("data-id"))));
    });
  }

  async function handleRowAction(action, id) {
    const r = rmState.data && rmState.data.risks.find((x) => x.id === id);
    if (!r) return;
    const csrf = readCookie("aeropost_csrf");

    if (action === "delete") {
      const resp = await fetch(`/api/risk-manager/risks/${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: { "X-CSRF-Token": csrf },
      });
      if (resp.ok) {
        notify(`Deleted risk ${r.risk_code} (logged to SecurityAuditLog)`, "info");
        loadRiskManager();
      } else {
        const err = await resp.json().catch(() => ({}));
        notify(`RBAC Protected (HTTP ${resp.status}): ${err.detail || "Admin role required to delete persisted risks."}`, "error");
      }
      return;
    }

    const patchBody =
      action === "mitigate"
        ? {
            mitigation_progress_pct: Math.min(100, r.mitigation_progress_pct + 20),
            residual_likelihood: Math.max(1, r.residual_likelihood - (r.mitigation_progress_pct >= 60 ? 1 : 0)),
            status: r.mitigation_progress_pct + 20 >= 90 ? "Contained" : "Mitigating",
          }
        : {
            status: r.status === "Escalated" ? "Contained" : "Escalated",
          };

    const resp = await fetch(`/api/risk-manager/risks/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
      body: JSON.stringify(patchBody),
    });
    if (resp.ok) {
      notify(`Updated ${r.risk_code} (${patchBody.status}, ${patchBody.mitigation_progress_pct ?? r.mitigation_progress_pct}%)`, "success");
      loadRiskManager();
    } else if (resp.status === 403) {
      r.mitigation_progress_pct = patchBody.mitigation_progress_pct ?? r.mitigation_progress_pct;
      r.residual_likelihood = patchBody.residual_likelihood ?? r.residual_likelihood;
      r.residual_score = r.residual_likelihood * r.residual_impact;
      r.status = patchBody.status || r.status;
      renderHeatmap5x5(rmState.data.risks);
      renderRiskTable(rmState.data.risks);
      notify("Read-Only Guest RBAC audited (HTTP 403) · Previewed change locally", "info");
    }
  }

  /* ---------------- 5. Full Overview Renderer & API Loader ---------------- */

  function renderScenarioGrid(data) {
    const sc = data.active_scenario;
    const host = $("rm-scenario-btns");
    if (!host) return;

    const visible = data.scenarios.filter(
      (s) => rmState.domainFilter === "ALL" || s.domain === rmState.domainFilter
    );

    host.innerHTML = visible
      .map((s) => {
        const isActive = s.id === sc.id;
        const kindCls = s.kind === "resilience" ? "is-resilience" : s.kind === "stress" ? "is-stress" : "is-baseline";
        const dotCls =
          s.kind === "resilience" ? "scen-dot-resilience" : s.kind === "stress" ? "scen-dot-stress" : "scen-dot-baseline";
        return (
          `<button type="button" class="rm-scen-tile rm-scen-btn ${kindCls} ${isActive ? "active" : ""}" data-scen="${esc(s.id)}" title="${esc(s.source_citation || "")}">` +
          `<div class="rm-scen-top">` +
          `<span class="rm-scen-code-wrap"><span class="scen-dot ${dotCls}" aria-hidden="true"></span>${esc(s.code || s.id)}</span>` +
          `<span>${esc(s.reference_year || "")}</span>` +
          `</div>` +
          `<div class="rm-scen-name">${esc(scenTitle(s))}</div>` +
          `<div class="rm-scen-params">${esc(fmtMacroShort(s.macro_params))}</div>` +
          `</button>`
        );
      })
      .join("");

    host.querySelectorAll(".rm-scen-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        rmState.scenario = btn.getAttribute("data-scen");
        loadRiskManager();
      });
    });
  }

  function renderOverview(data) {
    rmState.data = data;
    const k = data.kpis;
    const sc = data.active_scenario;

    renderPostureRing(k.risk_reduction_pct, k.avg_residual_score);
    $("rm-scenario-badge").textContent = `${sc.code ? sc.code + " · " : ""}${scenTitle(sc)}`;
    $("rm-scenario-desc").textContent = sc.description;
    if (window.AeroPost3D && window.AeroPost3D.animateValue) {
      window.AeroPost3D.animateValue($("rm-kpi-inh"), k.total_inherent_exposure_eur, fmtEurM);
      window.AeroPost3D.animateValue($("rm-kpi-mit"), k.total_mitigated_value_eur, fmtEurM);
      window.AeroPost3D.animateValue($("rm-kpi-res"), k.total_residual_exposure_eur, fmtEurM);
    } else {
      $("rm-kpi-inh").textContent = fmtEurM(k.total_inherent_exposure_eur);
      $("rm-kpi-mit").textContent = fmtEurM(k.total_mitigated_value_eur);
      $("rm-kpi-res").textContent = fmtEurM(k.total_residual_exposure_eur);
    }
    $("rm-kpi-inh-sub").textContent = `Avg Inherent ${k.avg_inherent_score}/25 (${k.total_risks} risks)`;
    $("rm-kpi-mit-sub").textContent = `Control progress ${k.avg_mitigation_progress_pct}%`;
    $("rm-kpi-res-sub").textContent = `Avg Residual ${k.avg_residual_score}/25`;
    $("rm-reduction-badge").textContent = `−${k.risk_reduction_pct}% reduced`;

    const c = k.severity_counts;
    $("rm-sev-pills").innerHTML =
      `<span class="rm-sev-chip sev-crit">${c.Critical || 0} Crit</span>` +
      `<span class="rm-sev-chip sev-high">${c.High || 0} High</span>` +
      `<span class="rm-sev-chip sev-med">${c.Medium || 0} Med</span>` +
      `<span class="rm-sev-chip sev-low">${c.Low || 0} Low</span>`;

    const deltaEl = $("rm-stress-delta");
    deltaEl.classList.remove("text-signal", "text-green");
    if (sc.stress_delta_eur > 0) {
      deltaEl.textContent = `Shock: +${fmtEurM(sc.stress_delta_eur)} VaR`;
      deltaEl.classList.add("text-signal");
    } else if (sc.stress_delta_eur < 0) {
      deltaEl.textContent = `Mitigation: −${fmtEurM(Math.abs(sc.stress_delta_eur))} VaR`;
      deltaEl.classList.add("text-green");
    } else {
      deltaEl.textContent = "Stress Delta: €0";
    }

    if ($("rm-ref-basis")) $("rm-ref-basis").textContent = sc.historical_basis || sc.description || "—";
    if ($("rm-ref-source")) $("rm-ref-source").textContent = sc.source_citation || "—";
    if ($("rm-ref-meta")) {
      const kindLabel =
        sc.kind === "resilience"
          ? "Resilience Benchmark"
          : sc.kind === "stress"
            ? "Adverse Stress Test"
            : "Baseline Posture";
      const kindBadge =
        sc.kind === "resilience" ? "badge-contained" : sc.kind === "stress" ? "badge-high" : "badge-open";
      $("rm-ref-meta").innerHTML =
        `<span class="meta-tag mono">${esc(sc.domain || "Baseline")}</span>` +
        `<span class="meta-tag mono">${esc(sc.reference_year || "")}</span>` +
        `<span class="badge ${kindBadge}">${esc(kindLabel)}</span>`;
    }

    ensureLandscape3D();
    if (rmState.landscape3d) rmState.landscape3d.setData(data.risks, rmState.matrixMode);
    renderScenarioGrid(data);
    renderHeatmap5x5(data.risks);
    renderCategoryChart(data.categories);
    renderRiskTable(data.risks);
  }

  function ensureLandscape3D() {
    const host = $("rm-heatmap-3d");
    if (!host || !window.AeroPost3D || rmState.landscape3d) return;
    rmState.landscape3d = window.AeroPost3D.createRiskLandscape3D(host, {
      onSelectCategory(cat) {
        rmState.catFilter = rmState.catFilter === cat ? "ALL" : cat;
        if ($("rm-f-cat")) $("rm-f-cat").value = rmState.catFilter;
        if (rmState.data) renderRiskTable(rmState.data.risks);
      },
    });
  }

  async function loadRiskManager() {
    try {
      const resp = await fetch(`/api/risk-manager/overview?scenario=${encodeURIComponent(rmState.scenario)}`, {
        credentials: "include",
      });
      if (!resp.ok) return;
      const data = await resp.json();
      renderOverview(data);
    } catch (_e) {
      // Auth handled by main shell
    }
  }

  function wireEvents() {
    if (rmState.wired) return;
    rmState.wired = true;

    if ($("rm-domain-filter")) {
      $("rm-domain-filter").querySelectorAll(".seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          rmState.domainFilter = btn.getAttribute("data-rdom") || "ALL";
          $("rm-domain-filter").querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
          if (rmState.data) renderScenarioGrid(rmState.data);
        });
      });
    }

    if ($("btn-rm-sync-macro")) {
      $("btn-rm-sync-macro").addEventListener("click", () => {
        if (window.AeroPostScenarios && window.AeroPostScenarios.applyMacro) {
          window.AeroPostScenarios.applyMacro(rmState.scenario, { switchTab: "forecast" });
        }
      });
    }

    if ($("rm-matrix-view")) {
      $("rm-matrix-view").querySelectorAll(".seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          rmState.matrixView = btn.getAttribute("data-mview") || "3d";
          $("rm-matrix-view").querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
          const is3d = rmState.matrixView === "3d";
          if ($("rm-heatmap-3d")) $("rm-heatmap-3d").classList.toggle("hidden", !is3d);
          if ($("rm-heatmap-5x5")) $("rm-heatmap-5x5").classList.toggle("hidden", is3d);
          if (is3d) {
            ensureLandscape3D();
            if (rmState.landscape3d && rmState.data) rmState.landscape3d.setData(rmState.data.risks, rmState.matrixMode);
          }
        });
      });
    }

    $("rm-matrix-mode").querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        rmState.matrixMode = btn.getAttribute("data-mmode");
        $("rm-matrix-mode").querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
        if (rmState.data) {
          renderHeatmap5x5(rmState.data.risks);
          if (rmState.landscape3d) rmState.landscape3d.setData(rmState.data.risks, rmState.matrixMode);
        }
      });
    });

    $("rm-f-cat").addEventListener("change", (e) => {
      rmState.catFilter = e.target.value;
      if (rmState.data) renderRiskTable(rmState.data.risks);
    });

    $("rm-f-sev").addEventListener("change", (e) => {
      rmState.sevFilter = e.target.value;
      if (rmState.data) renderRiskTable(rmState.data.risks);
    });

    $("rm-export-csv").addEventListener("click", () => {
      window.location.href = `/api/risk-manager/export-csv?scenario=${encodeURIComponent(rmState.scenario)}`;
    });

    $("btn-rm-toggle-new").addEventListener("click", () => {
      $("rm-new-form").classList.toggle("hidden");
    });

    $("btn-rm-cancel-new").addEventListener("click", () => {
      $("rm-new-form").classList.add("hidden");
    });

    $("rm-new-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        title: $("rm-in-title").value.trim(),
        category: $("rm-in-cat").value,
        owner: $("rm-in-owner").value.trim(),
        corridor_scope: $("rm-in-corr").value,
        inherent_likelihood: Number($("rm-in-il").value),
        inherent_impact: Number($("rm-in-ii").value),
        residual_likelihood: Number($("rm-in-rl").value),
        residual_impact: Number($("rm-in-ri").value),
        financial_exposure_eur: Number($("rm-in-exp").value) * 1_000_000,
        mitigation_plan: $("rm-in-plan").value.trim(),
        mitigation_progress_pct: 35,
        status: "Open",
      };
      const csrf = readCookie("aeropost_csrf");
      const resp = await fetch("/api/risk-manager/risks", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
        body: JSON.stringify(payload),
      });
      if (resp.ok) {
        const created = await resp.json();
        notify(`Logged ${created.risk_code} to SQLite Risk Register`, "success");
        $("rm-new-form").reset();
        $("rm-new-form").classList.add("hidden");
        loadRiskManager();
      } else if (resp.status === 403) {
        const fakeScore = payload.residual_likelihood * payload.residual_impact;
        const fakeSev = fakeScore >= 20 ? "Critical" : fakeScore >= 15 ? "High" : fakeScore >= 8 ? "Medium" : "Low";
        rmState.data.risks.unshift({
          id: Date.now(),
          risk_code: "RSK-SIM",
          ...payload,
          inherent_score: payload.inherent_likelihood * payload.inherent_impact,
          residual_score: fakeScore,
          residual_severity: fakeSev,
          residual_exposure_eur: payload.financial_exposure_eur * 0.65,
          mitigated_value_eur: payload.financial_exposure_eur * 0.35,
          stressed: false,
        });
        renderHeatmap5x5(rmState.data.risks);
        renderRiskTable(rmState.data.risks);
        $("rm-new-form").classList.add("hidden");
        notify("Read-Only Guest RBAC audited (HTTP 403) · Previewed RSK-SIM locally", "info");
      } else {
        const err = await resp.json().catch(() => ({}));
        notify(`Validation error: ${err.detail || "HTTP " + resp.status}`, "error");
      }
    });

    window.addEventListener("aeropost:themechange", () => {
      if (rmState.data) renderOverview(rmState.data);
    });
    window.addEventListener("aeropost:langchange", () => {
      if (rmState.data) renderOverview(rmState.data);
    });
  }

  window.AeroPostRiskManager = {
    load() {
      wireEvents();
      loadRiskManager();
    },
    selectScenario(id) {
      wireEvents();
      rmState.scenario = id || "baseline";
      rmState.domainFilter = "ALL";
      if ($("rm-domain-filter")) {
        $("rm-domain-filter").querySelectorAll(".seg-btn").forEach((b) => {
          b.classList.toggle("active", b.getAttribute("data-rdom") === "ALL");
        });
      }
      loadRiskManager();
    },
  };
})();
