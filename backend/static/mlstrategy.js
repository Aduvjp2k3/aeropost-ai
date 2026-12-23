/* AeroPost AI v2.7 — Real AI/ML Strategic Direction Visualizer & Live Risk Simulator
 * Theme-aware Nordic Alabaster / Obsidian Instrument SVGs · Zero inline style="..." attributes (100% CSP safe).
 */

(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  const mlState = {
    params: {
      horizon_months: 24,
      rfs_electrification_pct: 25,
      atlantic_expansion_pct: 18,
      bsa_prebook_pct: 22,
      yield_optimization_pct: 9,
      eu_ets_price_eur: 95,
    },
    activeRoadmap: "ai_optimal",
    fanMetric: "tons",
    quadView: "3d",
    space3d: null,
    data: null,
    debounce: null,
    wired: false,
  };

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

  function fmtNum(v, d = 1) {
    return Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function createTip(svg) {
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
        const boxW = Math.max(176, Math.min(305, maxLen * 6.3 + 24));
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

  /* ---------------- 1. Compact Theme-Aware Health Index Ring ---------------- */

  function renderHealthRing(score, delta) {
    const host = $("ml-health-gauge");
    if (!host) return;
    const p = pal();
    const clamped = Math.max(0, Math.min(100, Number(score || 0)));
    const r = 24;
    const circ = 2 * Math.PI * r;
    const offset = circ * (1 - clamped / 100);
    const ringCol = clamped >= 82 ? p.green : clamped >= 70 ? p.accent : p.signal;

    host.innerHTML =
      `<svg viewBox="0 0 64 64" font-family=${p.fontMono}>` +
      `<circle cx="32" cy="32" r="${r}" fill="none" stroke="${p.ringTrack}" stroke-width="5"/>` +
      `<circle cx="32" cy="32" r="${r}" fill="none" stroke="${ringCol}" stroke-width="5" stroke-linecap="round" ` +
      `stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 32 32)" class="gauge-ring-fg"/>` +
      `<text x="32" y="31" text-anchor="middle" font-size="13" font-weight="600" fill="${p.ink}">${clamped.toFixed(0)}</text>` +
      `<text x="32" y="42" text-anchor="middle" font-size="8" fill="${p.green}">${delta >= 0 ? "+" : ""}${delta}</text>` +
      `</svg>`;
  }

  /* ---------------- 2. Native Theme-Aware 500-Path Monte Carlo Fan Chart ---------------- */

  function renderFanChart(data) {
    const host = $("ml-fan-chart");
    if (!host || !data) return;
    const p = pal();
    const metric = mlState.fanMetric;
    const hist = data.series.history;
    const fan = data.series.fan_forecast;

    const W = 980, H = 300, padL = 66, padR = 22, padT = 22, padB = 42;
    const plotW = W - padL - padR, plotH = H - padT - padB;

    const allPts = [];
    hist.forEach((h) => {
      const val = metric === "tons" ? h.actual_tons : metric === "ebit" ? h.ebit_pct : Number(((h.actual_tons * 3174) / 1e6).toFixed(2));
      allPts.push({ kind: "hist", date: h.date, val });
    });
    fan.forEach((f) => {
      if (metric === "tons") {
        allPts.push({ kind: "fc", date: f.date, base: f.baseline_tons, p10: f.p10_tons, p25: f.p25_tons, p50: f.p50_tons, p75: f.p75_tons, p90: f.p90_tons, rev: f.strategic_rev_m, ebit: f.strategic_ebit_pct });
      } else if (metric === "rev") {
        const ratioBase = f.strategic_rev_m / Math.max(1, f.p50_tons);
        allPts.push({
          kind: "fc", date: f.date, base: f.baseline_rev_m,
          p10: Number((f.p10_tons * ratioBase).toFixed(2)),
          p25: Number((f.p25_tons * ratioBase).toFixed(2)),
          p50: f.strategic_rev_m,
          p75: Number((f.p75_tons * ratioBase).toFixed(2)),
          p90: Number((f.p90_tons * ratioBase).toFixed(2)),
          rev: f.strategic_rev_m, ebit: f.strategic_ebit_pct,
        });
      } else {
        const spread = 0.45;
        allPts.push({
          kind: "fc", date: f.date, base: f.baseline_ebit_pct,
          p10: Number((f.strategic_ebit_pct - spread * 1.6).toFixed(2)),
          p25: Number((f.strategic_ebit_pct - spread * 0.8).toFixed(2)),
          p50: f.strategic_ebit_pct,
          p75: Number((f.strategic_ebit_pct + spread * 0.8).toFixed(2)),
          p90: Number((f.strategic_ebit_pct + spread * 1.6).toFixed(2)),
          rev: f.strategic_rev_m, ebit: f.strategic_ebit_pct,
        });
      }
    });

    const nums = [];
    allPts.forEach((pt) => {
      if (pt.kind === "hist") nums.push(pt.val);
      else nums.push(pt.base, pt.p10, pt.p90);
    });
    const minY = Math.min(...nums) * 0.92;
    const maxY = Math.max(...nums) * 1.07;
    const xPos = (i) => padL + (i / Math.max(1, allPts.length - 1)) * plotW;
    const yPos = (v) => padT + plotH - ((v - minY) / Math.max(0.01, maxY - minY)) * plotH;

    const fmtAxis = (v) =>
      metric === "tons" ? Math.round(v).toLocaleString() : metric === "rev" ? "€" + v.toFixed(0) + "M" : v.toFixed(1) + "%";

    const outerOp = p.dark ? "0.18" : "0.12";
    const innerOp = p.dark ? "0.30" : "0.22";

    let html = `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>`;

    for (let g = 0; g <= 4; g++) {
      const val = minY + ((maxY - minY) * g) / 4;
      const y = yPos(val);
      html += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${p.grid}" stroke-dasharray="2,3"/>`;
      html += `<text x="${padL - 8}" y="${y + 3.5}" text-anchor="end" font-family=${p.fontMono} font-size="10" fill="${p.axis}">${fmtAxis(val)}</text>`;
    }

    const splitIdx = hist.length - 1;
    const splitX = xPos(splitIdx);
    const lastHistVal = allPts[splitIdx].val;

    html += `<rect x="${splitX.toFixed(1)}" y="${padT}" width="${(W - padR - splitX).toFixed(1)}" height="${plotH}" fill="${p.well}" fill-opacity="0.55"/>`;
    html += `<line x1="${splitX.toFixed(1)}" y1="${padT}" x2="${splitX.toFixed(1)}" y2="${padT + plotH}" stroke="${p.inkMuted}" stroke-opacity="0.6" stroke-dasharray="4,4"/>`;
    html += `<text x="${(splitX + 8).toFixed(1)}" y="${padT + 13}" font-family=${p.fontMono} font-size="9.5" font-weight="600" fill="${p.inkMuted}">MONTE CARLO HORIZON (500 PATHS) →</text>`;

    let dHist = "";
    for (let i = 0; i <= splitIdx; i++) {
      dHist += (i === 0 ? "M " : " L ") + xPos(i).toFixed(1) + " " + yPos(allPts[i].val).toFixed(1);
    }
    html += `<path d="${dHist}" fill="none" stroke="${p.ink}" stroke-width="2" class="svg-draw-line"/>`;

    function buildBand(upperKey, lowerKey) {
      let d = `M ${splitX.toFixed(1)} ${yPos(lastHistVal).toFixed(1)}`;
      for (let i = splitIdx + 1; i < allPts.length; i++) {
        d += ` L ${xPos(i).toFixed(1)} ${yPos(allPts[i][upperKey]).toFixed(1)}`;
      }
      for (let i = allPts.length - 1; i >= splitIdx + 1; i--) {
        d += ` L ${xPos(i).toFixed(1)} ${yPos(allPts[i][lowerKey]).toFixed(1)}`;
      }
      return d + " Z";
    }

    html += `<path d="${buildBand("p90", "p10")}" fill="${p.accent}" fill-opacity="${outerOp}"/>`;
    html += `<path d="${buildBand("p75", "p25")}" fill="${p.accent}" fill-opacity="${innerOp}"/>`;

    let dBase = `M ${splitX.toFixed(1)} ${yPos(lastHistVal).toFixed(1)}`;
    let dP50 = `M ${splitX.toFixed(1)} ${yPos(lastHistVal).toFixed(1)}`;
    for (let i = splitIdx + 1; i < allPts.length; i++) {
      const x = xPos(i).toFixed(1);
      dBase += ` L ${x} ${yPos(allPts[i].base).toFixed(1)}`;
      dP50 += ` L ${x} ${yPos(allPts[i].p50).toFixed(1)}`;
    }
    html += `<path d="${dBase}" fill="none" stroke="${p.slate}" stroke-width="1.6" stroke-dasharray="5,4" class="svg-fade-in"/>`;
    html += `<path d="${dP50}" fill="none" stroke="${p.signal}" stroke-width="2.4" class="svg-draw-line"/>`;

    const step = Math.max(1, Math.floor(allPts.length / 9));
    for (let i = 0; i < allPts.length; i += step) {
      html += `<text x="${xPos(i).toFixed(1)}" y="${H - 22}" text-anchor="middle" font-family=${p.fontMono} font-size="9.5" fill="${p.axis}">${allPts[i].date.slice(0, 7)}</text>`;
    }

    html += `<line x1="${padL}" y1="${H - 7}" x2="${padL + 16}" y2="${H - 7}" stroke="${p.ink}" stroke-width="2"/><text x="${padL + 22}" y="${H - 3}" font-size="10" fill="${p.axis}">Historical Actual</text>`;
    html += `<line x1="${padL + 132}" y1="${H - 7}" x2="${padL + 148}" y2="${H - 7}" stroke="${p.slate}" stroke-width="1.6" stroke-dasharray="5,3"/><text x="${padL + 154}" y="${H - 3}" font-size="10" fill="${p.axis}">Status Quo Baseline</text>`;
    html += `<line x1="${padL + 286}" y1="${H - 7}" x2="${padL + 302}" y2="${H - 7}" stroke="${p.signal}" stroke-width="2.4"/><text x="${padL + 308}" y="${H - 3}" font-size="10" fill="${p.axis}">AI Strategy Median (P50)</text>`;
    html += `<rect x="${padL + 462}" y="${H - 11}" width="14" height="8" rx="1.5" fill="${p.accent}" fill-opacity="0.28"/><text x="${padL + 482}" y="${H - 3}" font-size="10" fill="${p.axis}">P10–P90 Confidence Band</text>`;
    html += `</svg>`;
    host.innerHTML = html;

    const svg = host.querySelector("svg");
    const cross = svgEl("line", { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: p.inkMuted, "stroke-width": "1", "stroke-dasharray": "3,3", visibility: "hidden", "pointer-events": "none" });
    const dotMain = svgEl("circle", { r: 4.8, fill: p.signal, stroke: p.strokeOnFill, "stroke-width": "1.8", visibility: "hidden", "pointer-events": "none" });
    const dotBase = svgEl("circle", { r: 4, fill: p.slate, stroke: p.strokeOnFill, "stroke-width": "1.5", visibility: "hidden", "pointer-events": "none" });
    svg.appendChild(cross);
    svg.appendChild(dotBase);
    svg.appendChild(dotMain);
    const tip = createTip(svg);
    const hoverRect = svgEl("rect", { x: padL, y: padT, width: plotW, height: plotH, fill: "transparent", class: "svg-hover-zone" });
    svg.appendChild(hoverRect);

    hoverRect.addEventListener("mousemove", (evt) => {
      const rect = svg.getBoundingClientRect();
      const relX = ((evt.clientX - rect.left) / rect.width) * W;
      const idx = Math.max(0, Math.min(allPts.length - 1, Math.round(((relX - padL) / plotW) * (allPts.length - 1))));
      const pt = allPts[idx];
      const cx = xPos(idx);
      cross.setAttribute("x1", cx.toFixed(1));
      cross.setAttribute("x2", cx.toFixed(1));
      cross.setAttribute("visibility", "visible");

      if (pt.kind === "hist") {
        const cy = yPos(pt.val);
        dotMain.setAttribute("cx", cx.toFixed(1));
        dotMain.setAttribute("cy", cy.toFixed(1));
        dotMain.setAttribute("fill", p.ink);
        dotMain.setAttribute("visibility", "visible");
        dotBase.setAttribute("visibility", "hidden");
        const unit = metric === "tons" ? fmtNum(pt.val) + " t" : metric === "rev" ? "€" + fmtNum(pt.val, 2) + "M" : pt.val.toFixed(2) + "%";
        tip.show(cx, cy, W, H, `Historical · ${pt.date.slice(0, 7)}`, [
          { text: `Observed: ${unit}`, color: "#ffffff" },
          { text: "Stacked Ensemble training window", color: "#93c5fd" },
        ]);
      } else {
        const y50 = yPos(pt.p50), yb = yPos(pt.base);
        dotMain.setAttribute("cx", cx.toFixed(1));
        dotMain.setAttribute("cy", y50.toFixed(1));
        dotMain.setAttribute("fill", p.signal);
        dotMain.setAttribute("visibility", "visible");
        dotBase.setAttribute("cx", cx.toFixed(1));
        dotBase.setAttribute("cy", yb.toFixed(1));
        dotBase.setAttribute("visibility", "visible");
        const fmtVal = (v) => metric === "tons" ? fmtNum(v) + " t" : metric === "rev" ? "€" + fmtNum(v, 2) + "M" : v.toFixed(2) + "%";
        tip.show(cx, y50, W, H, `Forecast · ${pt.date.slice(0, 7)}`, [
          { text: `Strategy (P50): ${fmtVal(pt.p50)}`, color: "#fdba74" },
          { text: `Baseline: ${fmtVal(pt.base)}`, color: "#cbd5e1" },
          { text: `P10–P90: ${fmtVal(pt.p10)} – ${fmtVal(pt.p90)}`, color: "#93c5fd" },
          { text: `Rev €${pt.rev.toFixed(1)}M · EBIT ${pt.ebit.toFixed(2)}%`, color: "#6ee7b7" },
        ]);
      }
    });

    hoverRect.addEventListener("mouseleave", () => {
      cross.setAttribute("visibility", "hidden");
      dotMain.setAttribute("visibility", "hidden");
      dotBase.setAttribute("visibility", "hidden");
      tip.hide();
    });
  }

  /* ---------------- 3. Clean 5-Axis Strategic Radar ---------------- */

  function renderRadarChart(radar) {
    const host = $("ml-radar-chart");
    if (!host || !radar) return;
    const p = pal();
    const W = 500, H = 286, cx = 250, cy = 148, maxR = 102;
    const axes = radar.axes;
    const n = axes.length;

    const polar = (idx, score) => {
      const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
      const rad = (score / 100) * maxR;
      return [cx + rad * Math.cos(ang), cy + rad * Math.sin(ang)];
    };

    let html = `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>`;

    [25, 50, 75, 100].forEach((lvl) => {
      const pts = axes.map((_, i) => polar(i, lvl).map((v) => v.toFixed(1)).join(",")).join(" ");
      html += `<polygon points="${pts}" fill="none" stroke="${p.grid}" stroke-width="1" stroke-dasharray="${lvl === 100 ? "none" : "2,3"}"/>`;
    });

    axes.forEach((lbl, i) => {
      const [ex, ey] = polar(i, 100);
      const [lx, ly] = polar(i, 121);
      const anchor = Math.abs(lx - cx) < 15 ? "middle" : lx > cx ? "start" : "end";
      html += `<line x1="${cx}" y1="${cy}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${p.grid}" stroke-width="1"/>`;
      html += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="${anchor}" font-size="10.5" font-weight="500" fill="${p.ink}">${esc(lbl)}</text>`;
    });

    const basePts = radar.baseline.map((s, i) => polar(i, s).map((v) => v.toFixed(1)).join(",")).join(" ");
    html += `<polygon points="${basePts}" fill="${p.slate}" fill-opacity="0.12" stroke="${p.slate}" stroke-width="1.6" stroke-dasharray="4,3"/>`;

    const aiPts = radar.ai_strategy.map((s, i) => polar(i, s).map((v) => v.toFixed(1)).join(",")).join(" ");
    html += `<polygon points="${aiPts}" fill="${p.accent}" fill-opacity="0.18" stroke="${p.accent}" stroke-width="2.2"/>`;

    axes.forEach((lbl, i) => {
      const [ax, ay] = polar(i, radar.ai_strategy[i]);
      html += `<circle class="radar-pt svg-dot-interactive" data-idx="${i}" cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="5" fill="${p.signal}" stroke="${p.strokeOnFill}" stroke-width="1.8"/>`;
    });

    html += `<rect x="18" y="${H - 16}" width="11" height="7" rx="1.5" fill="${p.slate}" fill-opacity="0.35" stroke="${p.slate}"/><text x="34" y="${H - 9}" font-size="10" fill="${p.axis}">Status Quo Baseline</text>`;
    html += `<rect x="165" y="${H - 16}" width="11" height="7" rx="1.5" fill="${p.accent}" fill-opacity="0.35" stroke="${p.accent}"/><text x="181" y="${H - 9}" font-size="10" font-weight="600" fill="${p.ink}">AI Strategic Direction</text>`;
    html += `</svg>`;
    host.innerHTML = html;

    const svg = host.querySelector("svg");
    const tip = createTip(svg);
    svg.querySelectorAll(".radar-pt").forEach((dot) => {
      const idx = Number(dot.getAttribute("data-idx"));
      const [ax, ay] = polar(idx, radar.ai_strategy[idx]);
      dot.addEventListener("mouseenter", () => {
        const b = radar.baseline[idx], a = radar.ai_strategy[idx];
        dot.setAttribute("r", "7");
        tip.show(ax, ay, W, H, axes[idx], [
          { text: `AI Strategy: ${a} / 100`, color: "#93c5fd" },
          { text: `Baseline: ${b} / 100`, color: "#cbd5e1" },
          { text: `Uplift: +${(a - b).toFixed(1)} pts`, color: "#6ee7b7" },
        ]);
      });
      dot.addEventListener("mouseleave", () => {
        dot.setAttribute("r", "5");
        tip.hide();
      });
    });
  }

  /* ---------------- 4. 18-Route ML Direction Quadrant ---------------- */

  function renderQuadrantChart(routes) {
    const host = $("ml-quadrant-chart");
    if (!host || !routes || !routes.length) return;
    const p = pal();
    const W = 540, H = 286, padL = 56, padR = 18, padT = 18, padB = 42;
    const plotW = W - padL - padR, plotH = H - padT - padB;

    const xs = routes.map((r) => r.predicted_cagr_pct);
    const ys = routes.map((r) => r.yield_eur_per_ton);
    const minX = Math.min(...xs, -4) - 2.5, maxX = Math.max(...xs, 8) + 2.5;
    const minY = Math.min(...ys, 1500) * 0.9, maxY = Math.max(...ys, 4200) * 1.08;
    const xPos = (v) => padL + ((v - minX) / Math.max(1, maxX - minX)) * plotW;
    const yPos = (v) => padT + plotH - ((v - minY) / Math.max(1, maxY - minY)) * plotH;

    const midX = xPos(2.5);
    const midY = yPos(3000);
    const qColor = (q) =>
      q === "SCALE UP" ? p.accent : q === "ELECTRIFY RFS" ? p.green : q === "PROTECT & HEDGE" ? p.signal : p.slate;

    let html = `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>`;
    html += `<rect x="${midX.toFixed(1)}" y="${padT}" width="${Math.max(0, W - padR - midX).toFixed(1)}" height="${Math.max(0, midY - padT).toFixed(1)}" fill="${p.accent}" fill-opacity="0.05"/>`;
    html += `<rect x="${padL}" y="${midY.toFixed(1)}" width="${Math.max(0, W - padR - padL).toFixed(1)}" height="${Math.max(0, padT + plotH - midY).toFixed(1)}" fill="${p.green}" fill-opacity="0.04"/>`;

    for (let g = 0; g <= 4; g++) {
      const yv = minY + ((maxY - minY) * g) / 4;
      const y = yPos(yv);
      html += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${p.grid}" stroke-dasharray="2,3"/>`;
      html += `<text x="${padL - 7}" y="${y + 3.5}" text-anchor="end" font-family=${p.fontMono} font-size="9.5" fill="${p.axis}">€${Math.round(yv).toLocaleString()}</text>`;
    }
    for (let g = 0; g <= 4; g++) {
      const xv = minX + ((maxX - minX) * g) / 4;
      const x = xPos(xv);
      html += `<text x="${x.toFixed(1)}" y="${H - 24}" text-anchor="middle" font-family=${p.fontMono} font-size="9.5" fill="${p.axis}">${xv >= 0 ? "+" : ""}${xv.toFixed(1)}%</text>`;
    }

    html += `<line x1="${midX.toFixed(1)}" y1="${padT}" x2="${midX.toFixed(1)}" y2="${padT + plotH}" stroke="${p.inkMuted}" stroke-opacity="0.5" stroke-dasharray="4,4"/>`;
    html += `<line x1="${padL}" y1="${midY.toFixed(1)}" x2="${W - padR}" y2="${midY.toFixed(1)}" stroke="${p.inkMuted}" stroke-opacity="0.5" stroke-dasharray="4,4"/>`;
    html += `<text x="${W - padR - 6}" y="${padT + 12}" text-anchor="end" font-family=${p.fontMono} font-size="8.5" font-weight="600" fill="${p.accent}">SCALE UP</text>`;
    html += `<text x="${padL + 6}" y="${padT + 12}" font-family=${p.fontMono} font-size="8.5" font-weight="600" fill="${p.signal}">PROTECT &amp; HEDGE</text>`;
    html += `<text x="${W - padR - 6}" y="${padT + plotH - 6}" text-anchor="end" font-family=${p.fontMono} font-size="8.5" font-weight="600" fill="${p.green}">ELECTRIFY RFS</text>`;

    const maxRev = Math.max(...routes.map((r) => r.annual_revenue_m), 1);
    routes.forEach((r, idx) => {
      const cx = xPos(r.predicted_cagr_pct);
      const cy = yPos(r.yield_eur_per_ton);
      const rad = 6 + Math.sqrt(r.annual_revenue_m / maxRev) * 10.5;
      const col = qColor(r.quadrant);
      const iata = r.route_code.split("-")[1] || r.route_code;
      html += `<circle class="quad-bubble" data-idx="${idx}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" fill="${col}" fill-opacity="0.86" stroke="${p.strokeOnFill}" stroke-width="1.5"/>`;
      html += `<text x="${cx.toFixed(1)}" y="${(cy + 2.8).toFixed(1)}" text-anchor="middle" font-family=${p.fontMono} font-size="7.8" font-weight="600" fill="#ffffff" pointer-events="none">${esc(iata)}</text>`;
    });

    html += `<text x="${W / 2}" y="${H - 7}" text-anchor="middle" font-size="10" fill="${p.axis}">Predicted Annual Tonnage Growth (CAGR %)</text>`;
    html += `</svg>`;
    host.innerHTML = html;

    const svg = host.querySelector("svg");
    const tip = createTip(svg);
    svg.querySelectorAll(".quad-bubble").forEach((el) => {
      const idx = Number(el.getAttribute("data-idx"));
      const r = routes[idx];
      el.addEventListener("mouseenter", () => {
        tip.show(xPos(r.predicted_cagr_pct), yPos(r.yield_eur_per_ton), W, H, `${r.route_code} · ${r.dest_city} [${r.quadrant}]`, [
          { text: `CAGR ${r.predicted_cagr_pct >= 0 ? "+" : ""}${r.predicted_cagr_pct}%/yr · Yield €${Math.round(r.yield_eur_per_ton).toLocaleString()}/t`, color: "#ffffff" },
          { text: `Annual Rev €${r.annual_revenue_m}M · CO₂ ${r.co2_kg_per_ton} kg/t`, color: "#fdba74" },
          { text: `Load ${r.avg_load_factor_pct}% · SLA ${r.sla_pct}%`, color: "#6ee7b7" },
          { text: r.recommended_action.slice(0, 46) + (r.recommended_action.length > 46 ? "…" : ""), color: "#93c5fd" },
        ]);
      });
      el.addEventListener("mouseleave", () => tip.hide());
      el.addEventListener("click", () => loadRouteIntoSimulator(r));
    });
  }

  function ensureStrategySpace3D() {
    const host = $("ml-quadrant-3d");
    if (!host || !window.AeroPost3D || mlState.space3d) return;
    mlState.space3d = window.AeroPost3D.createStrategySpace3D(host, {
      onSelectRoute(route) {
        loadRouteIntoSimulator(route);
      },
    });
  }

  function loadRouteIntoSimulator(route) {
    if (!route || !route.route_code) return;
    const sel = $("sim-route");
    if (sel) {
      const hasOpt = Array.from(sel.options).some((o) => o.value === route.route_code);
      if (!hasOpt) {
        const opt = document.createElement("option");
        opt.value = route.route_code;
        opt.textContent = `${route.route_code} · ${route.dest_city || ""}`;
        sel.appendChild(opt);
      }
      sel.value = route.route_code;
    }
    if (route.quadrant === "ELECTRIFY RFS" && $("sim-fleet")) {
      $("sim-fleet").value = "RFS Truck|RFS-Electric-HGV";
    }
    runShipmentPrediction();
    const form = $("ml-sim-form");
    if (form) form.scrollIntoView({ behavior: "smooth", block: "center" });
    const toastHost = $("toast-stack");
    if (toastHost) {
      const el = document.createElement("div");
      el.className = "toast-item toast-info";
      el.textContent = `Simulated ${route.route_code} (${route.dest_city || route.quadrant}) in 50K ML Predictor`;
      toastHost.appendChild(el);
      setTimeout(() => el.remove(), 3500);
    }
  }

  /* ---------------- 5. Full ML Strategy Renderer ---------------- */

  function svgBar(pct, col) {
    const p = pal();
    const w = Math.max(2, Math.min(100, Number(pct || 0)));
    return `<svg class="svg-bar-track" viewBox="0 0 100 5" preserveAspectRatio="none">` +
      `<rect x="0" y="0" width="100" height="5" rx="2.5" fill="${p.barTrack}"/>` +
      `<rect x="0" y="0" width="${w.toFixed(1)}" height="5" rx="2.5" fill="${col}"/></svg>`;
  }

  function renderAll(data) {
    mlState.data = data;
    const v = data.verdict;
    const m = data.meta;
    const p = pal();

    renderHealthRing(v.strategic_health_score, v.score_delta);
    const titleCased = String(v.headline || "")
      .toLowerCase()
      .replace(/(^|\s|&)(\w)/g, (_, pre, ch) => pre + ch.toUpperCase());
    $("ml-verdict-headline").textContent = titleCased || "Strategic Direction Forecast";
    $("ml-compute-pill").textContent = `${m.monte_carlo_paths} MC paths · ${m.compute_ms} ms`;
    $("ml-verdict-sub").textContent =
      `Strategic Health Index ${v.strategic_health_score}/100 vs. Status Quo ${v.baseline_health_score}/100 (+${v.score_delta} pts) over ${m.horizon_months} months.`;

    if (window.AeroPost3D && window.AeroPost3D.animateValue) {
      window.AeroPost3D.animateValue($("ml-roi-rev"), v.incremental_revenue_m, (val) => `+€${fmtNum(val, 1)}M`);
      window.AeroPost3D.animateValue($("ml-roi-ebit"), v.ebit_lift_pp, (val) => `+${val.toFixed(2)} pp`);
      window.AeroPost3D.animateValue($("ml-roi-co2"), v.co2_avoided_tons, (val) => `−${Math.round(val).toLocaleString()} t`);
      window.AeroPost3D.animateValue($("ml-roi-prob"), v.prob_outperform_baseline_pct, (val) => `${val.toFixed(1)}%`);
    } else {
      $("ml-roi-rev").textContent = `+€${fmtNum(v.incremental_revenue_m, 1)}M`;
      $("ml-roi-ebit").textContent = `+${v.ebit_lift_pp.toFixed(2)} pp`;
      $("ml-roi-co2").textContent = `−${Math.round(v.co2_avoided_tons).toLocaleString()} t`;
      $("ml-roi-prob").textContent = `${v.prob_outperform_baseline_pct.toFixed(1)}%`;
    }
    $("ml-roi-rev-sub").textContent = `Total ${m.horizon_months}M: €${fmtNum(v.total_strategic_revenue_m, 0)}M`;
    $("ml-roi-ebit-sub").textContent = `Avg EBIT: ${v.projected_avg_ebit_pct.toFixed(2)}%`;
    $("ml-roi-co2-sub").textContent = `€${Math.round(v.ets_saved_eur).toLocaleString()} EU ETS avoided`;
    $("ml-radar-delta").textContent = `+${v.score_delta} vs Baseline`;

    $("ml-roadmap-grid").innerHTML = data.roadmaps
      .map((rm) => {
        const active = mlState.activeRoadmap === rm.id ? "active" : "";
        const tagCls = rm.id === "ai_optimal" ? "roadmap-tag roadmap-tag-rec" : "roadmap-tag";
        return `<button type="button" class="roadmap-card ${active}" data-rm="${esc(rm.id)}">
          <div class="roadmap-top">
            <span class="roadmap-name">${esc(rm.name)}</span>
            <span class="${tagCls}">${esc(rm.tag)}</span>
          </div>
          <div class="roadmap-stats">${rm.health_score}/100 · +€${rm.rev_lift_m}M · +${rm.ebit_lift_pp.toFixed(2)} pp</div>
          <div class="roadmap-desc">${esc(rm.summary)}</div>
        </button>`;
      })
      .join("");

    $("ml-roadmap-grid").querySelectorAll(".roadmap-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-rm");
        const rm = data.roadmaps.find((x) => x.id === id);
        if (!rm) return;
        mlState.activeRoadmap = id;
        Object.assign(mlState.params, rm.levers);
        syncLeverSliders();
        loadStrategy();
      });
    });

    renderFanChart(data);
    renderRadarChart(data.radar);
    renderQuadrantChart(data.route_quadrant);
    ensureStrategySpace3D();
    if (mlState.space3d) mlState.space3d.setData(data.route_quadrant);

    $("ml-actions-grid").innerHTML = data.boardroom_actions
      .map(
        (ac) => `<div class="action-card">
          <div class="action-head">
            <span class="action-pri">${esc(ac.priority)}</span>
            <span class="action-conf">Confidence ${ac.confidence_pct}%</span>
          </div>
          <div class="action-title">${esc(ac.title)}</div>
          <div class="action-impact">${esc(ac.impact)}</div>
          <div class="action-rationale">${esc(ac.rationale)}</div>
        </div>`
      )
      .join("");

    const cm = data.classifier_metrics;
    $("ml-clf-meta").textContent =
      `${cm.model_name}: ${cm.train_rows.toLocaleString()} train / ${cm.test_rows.toLocaleString()} holdout · Acc ${cm.accuracy_pct}% · Recall ${cm.recall_pct}%`;
    $("ml-auc-pill").textContent = `ROC-AUC ${cm.roc_auc}`;

    $("ml-arena-body").innerHTML = data.model_arena
      .map(
        (row, idx) => `<tr>
          <td><strong>${esc(row.model)}</strong><div class="muted tiny">${esc(row.role)}</div></td>
          <td class="mono">${row.weight_pct}%</td>
          <td class="mono"><strong class="${idx === 0 ? "text-green" : ""}">${row.mape_pct}%</strong></td>
          <td class="mono">${fmtNum(row.rmse, 1)}</td>
          <td class="mono">${row.mase}</td>
          <td class="mono">${row.r2}</td>
        </tr>`
      )
      .join("");

    const maxImp = Math.max(...data.feature_importances.map((f) => f.importance_pct), 1);
    $("ml-importance-bars").innerHTML = data.feature_importances
      .map(
        (f, i) => `<div class="rank-item">
          <div class="rank-head">
            <strong>${esc(f.feature)}</strong>
            <strong class="mono">${f.importance_pct}%</strong>
          </div>
          ${svgBar((f.importance_pct / maxImp) * 100, i === 0 ? p.signal : i === 1 ? p.accent : p.slate)}
        </div>`
      )
      .join("");
  }

  /* ---------------- 6. Live Single-Shipment ML Inference ---------------- */

  let lastSimProb = null;
  function renderSimGauge(probPct) {
    lastSimProb = probPct;
    const host = $("sim-ring-host");
    if (!host) return;
    const p = pal();
    const val = Math.max(0, Math.min(100, Number(probPct || 0)));
    const r = 22, circ = 2 * Math.PI * r;
    const off = circ * (1 - val / 100);
    const col = val >= 85 ? p.green : val >= 75 ? p.signal : p.red;
    host.innerHTML =
      `<svg viewBox="0 0 56 56" font-family=${p.fontMono}>` +
      `<circle cx="28" cy="28" r="${r}" fill="none" stroke="${p.ringTrack}" stroke-width="5"/>` +
      `<circle cx="28" cy="28" r="${r}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" ` +
      `stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}" transform="rotate(-90 28 28)" class="gauge-ring-fg"/>` +
      `<text x="28" y="31.5" text-anchor="middle" font-size="10.5" font-weight="600" fill="${p.ink}">${val.toFixed(1)}%</text></svg>`;
  }

  async function runShipmentPrediction() {
    const fleetVal = ($("sim-fleet").value || "Belly Air|A350-900").split("|");
    const payload = {
      route_code: $("sim-route").value,
      month: Number($("sim-month").value),
      mode: fleetVal[0],
      aircraft_type: fleetVal[1],
      commodity: $("sim-commodity").value,
      posti_hub: "Vantaa-Hub",
      weight_tons: Number($("sim-weight").value || 20),
      load_factor_pct: Number($("sim-lf").value || 85),
    };
    const csrf = readCookie("aeropost_csrf");
    const resp = await fetch("/api/ml-strategy/predict-shipment", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) return;
    const res = await resp.json();
    renderSimGauge(res.on_time_probability_pct);
    $("sim-res-title").textContent = `${res.route_code} · ${res.dest_city} (${res.on_time_probability_pct}% On-Time)`;
    const badge = $("sim-res-badge");
    badge.textContent = res.risk_band;
    badge.className =
      "badge " + (res.risk_band === "Optimal Dispatch" ? "badge-pass" : res.risk_band === "Elevated Risk" ? "badge-high" : "badge-partial");
    $("sim-res-rec").textContent = res.recommendation;
    $("sim-out-risk").textContent = `${res.disruption_risk_pct}%`;
    $("sim-out-rev").textContent = `€${Math.round(res.predicted_revenue_eur).toLocaleString()}`;
    $("sim-out-co2").textContent = `${Math.round(res.predicted_co2_kg).toLocaleString()} kg`;
  }

  function syncLeverSliders() {
    $("ml-sl-rfs").value = String(mlState.params.rfs_electrification_pct);
    $("ml-v-rfs").textContent = mlState.params.rfs_electrification_pct + "%";
    $("ml-sl-atl").value = String(mlState.params.atlantic_expansion_pct);
    $("ml-v-atl").textContent = mlState.params.atlantic_expansion_pct + "%";
    $("ml-sl-bsa").value = String(mlState.params.bsa_prebook_pct);
    $("ml-v-bsa").textContent = mlState.params.bsa_prebook_pct + "%";
    $("ml-sl-yld").value = String(mlState.params.yield_optimization_pct);
    $("ml-v-yld").textContent = mlState.params.yield_optimization_pct + "%";
    $("ml-sl-hor").value = String(mlState.params.horizon_months);
    $("ml-v-hor").textContent = mlState.params.horizon_months + "M";
  }

  async function loadStrategy() {
    try {
      const qs = new URLSearchParams(mlState.params).toString();
      const resp = await fetch("/api/ml-strategy/forecast?" + qs, { credentials: "include" });
      if (!resp.ok) return;
      const data = await resp.json();
      renderAll(data);
    } catch (_e) {
      // Auth handled by main shell
    }
  }

  function scheduleReload() {
    clearTimeout(mlState.debounce);
    mlState.debounce = setTimeout(loadStrategy, 130);
  }

  function wireEvents() {
    if (mlState.wired) return;
    mlState.wired = true;

    const bindLever = (sliderId, valId, key, suffix) => {
      const sl = $(sliderId);
      if (!sl) return;
      sl.addEventListener("input", (e) => {
        mlState.activeRoadmap = "";
        mlState.params[key] = Number(e.target.value);
        $(valId).textContent = e.target.value + suffix;
        scheduleReload();
      });
    };
    bindLever("ml-sl-rfs", "ml-v-rfs", "rfs_electrification_pct", "%");
    bindLever("ml-sl-atl", "ml-v-atl", "atlantic_expansion_pct", "%");
    bindLever("ml-sl-bsa", "ml-v-bsa", "bsa_prebook_pct", "%");
    bindLever("ml-sl-yld", "ml-v-yld", "yield_optimization_pct", "%");
    bindLever("ml-sl-hor", "ml-v-hor", "horizon_months", "M");

    $("ml-fan-metric").querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        mlState.fanMetric = btn.getAttribute("data-fmetric");
        $("ml-fan-metric").querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
        if (mlState.data) renderFanChart(mlState.data);
      });
    });

    if ($("ml-quad-view")) {
      $("ml-quad-view").querySelectorAll(".seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          mlState.quadView = btn.getAttribute("data-qview") || "3d";
          $("ml-quad-view").querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
          const is3d = mlState.quadView === "3d";
          if ($("ml-quadrant-3d")) $("ml-quadrant-3d").classList.toggle("hidden", !is3d);
          if ($("ml-quadrant-chart")) $("ml-quadrant-chart").classList.toggle("hidden", is3d);
          if (is3d) {
            ensureStrategySpace3D();
            if (mlState.space3d && mlState.data) mlState.space3d.setData(mlState.data.route_quadrant);
          }
        });
      });
    }

    $("ml-sim-form").addEventListener("submit", (e) => {
      e.preventDefault();
      runShipmentPrediction();
    });

    window.addEventListener("aeropost:themechange", () => {
      if (mlState.data) renderAll(mlState.data);
      if (lastSimProb != null) renderSimGauge(lastSimProb);
    });
  }

  window.AeroPostMLStrategy = {
    load() {
      wireEvents();
      syncLeverSliders();
      loadStrategy();
      runShipmentPrediction();
    },
    simulateManifest(row) {
      if (!row) return;
      const tabBtn = document.querySelector('.tab-btn[data-tab="strategy"]');
      if (tabBtn) tabBtn.click();
      wireEvents();
      const setOrAdd = (id, val, label) => {
        const el = $(id);
        if (!el || val == null) return;
        const exists = Array.from(el.options).some((o) => o.value === String(val));
        if (!exists) {
          const opt = document.createElement("option");
          opt.value = String(val);
          opt.textContent = label || String(val);
          el.appendChild(opt);
        }
        el.value = String(val);
      };
      setOrAdd("sim-route", row.route_code, `${row.route_code} · ${row.dest_city || ""}`);
      const m = row.date ? Number(String(row.date).split("-")[1]) : 11;
      const safeMonth = m >= 1 && m <= 12 ? m : 11;
      setOrAdd("sim-month", safeMonth, `Month ${safeMonth}`);
      setOrAdd("sim-fleet", `${row.mode}|${row.aircraft_type}`, `${row.aircraft_type} (${row.mode})`);
      setOrAdd("sim-commodity", row.commodity, row.commodity);
      if ($("sim-weight")) $("sim-weight").value = String(Math.max(1, Math.min(55, Math.round(Number(row.weight_tons || 20)))));
      if ($("sim-lf")) $("sim-lf").value = String(Math.max(40, Math.min(99, Math.round(Number(row.load_factor_pct || 85)))));
      runShipmentPrediction();
      setTimeout(() => {
        const form = $("ml-sim-form");
        if (form) form.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 150);
    },
  };
})();
