/* AeroPost AI v2.7 — 50,000-Row Global Command Center Interactive SVG Engine
 * Theme-aware Cartographic Route Map, Heatmap & True-Wedge Donut · Zero inline style="..." (100% CSP safe).
 */

(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const bdState = {
    filters: {
      year: "",
      corridor: "ALL",
      mode: "ALL",
      commodity: "ALL",
      posti_hub: "ALL",
      route_code: "ALL",
      sla_status: "ALL",
      search: "",
    },
    sortBy: "date",
    sortDir: "desc",
    routeSort: "tons",
    mapView: "3d",
    globe3d: null,
    timelapseTimer: null,
    timelapseIdx: 0,
    lastRows: [],
    selectedAwb: "",
    page: 1,
    pageSize: 15,
    overview: null,
    searchTimer: null,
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

  function fmtInt(v) {
    return Math.round(Number(v || 0)).toLocaleString("en-US");
  }

  function fmtNum(v, d = 1) {
    return Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function fmtMoney(v) {
    const n = Number(v || 0);
    if (n >= 1e9) return "€" + (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return "€" + (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return "€" + (n / 1e3).toFixed(1) + "K";
    return "€" + Math.round(n).toLocaleString("en-US");
  }

  function buildQueryParams(extra = {}) {
    const p = new URLSearchParams();
    if (bdState.filters.year) p.set("year", bdState.filters.year);
    if (bdState.filters.corridor !== "ALL") p.set("corridor", bdState.filters.corridor);
    if (bdState.filters.mode !== "ALL") p.set("mode", bdState.filters.mode);
    if (bdState.filters.commodity !== "ALL") p.set("commodity", bdState.filters.commodity);
    if (bdState.filters.posti_hub !== "ALL") p.set("posti_hub", bdState.filters.posti_hub);
    if (bdState.filters.route_code !== "ALL") p.set("route_code", bdState.filters.route_code);
    if (bdState.filters.sla_status !== "ALL") p.set("sla_status", bdState.filters.sla_status);
    Object.keys(extra).forEach((k) => {
      if (extra[k] !== "" && extra[k] != null) p.set(k, String(extra[k]));
    });
    return p.toString();
  }

  async function apiGet(url) {
    const resp = await fetch(url, { credentials: "include" });
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    return resp.json();
  }

  function createSvgTip(svg) {
    const p = pal();
    const g = svgEl("g", { visibility: "hidden", "pointer-events": "none" });
    const bg = svgEl("rect", {
      x: 0, y: 0, width: 200, height: 70, rx: 6, ry: 6,
      fill: p.tipBg, "fill-opacity": "0.97", stroke: p.tipBorder, "stroke-width": "1",
    });
    g.appendChild(bg);
    const heading = svgEl("text", { x: 11, y: 18, fill: p.tipTitle, "font-size": "11", "font-weight": "600", "font-family": p.fontSans });
    g.appendChild(heading);
    const lines = [];
    for (let i = 0; i < 4; i++) {
      const ln = svgEl("text", { x: 11, y: 34 + i * 14, fill: p.tipText, "font-size": "10", "font-family": p.fontMono });
      g.appendChild(ln);
      lines.push(ln);
    }
    svg.appendChild(g);
    return {
      show(x, y, svgW, svgH, title, rows) {
        heading.textContent = title;
        let maxLen = title.length;
        lines.forEach((ln, idx) => {
          if (idx < rows.length) {
            ln.textContent = rows[idx].text;
            ln.setAttribute("fill", rows[idx].color || p.tipText);
            maxLen = Math.max(maxLen, rows[idx].text.length);
          } else {
            ln.textContent = "";
          }
        });
        const boxW = Math.max(170, Math.min(280, maxLen * 6.3 + 24));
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

  /* ---------------- 1. Compact Theme-Aware Radial Ring Gauges ---------------- */

  function renderGauge(hostId, pct, color) {
    const host = $(hostId);
    if (!host) return;
    const p = pal();
    const clamped = Math.max(0, Math.min(100, Number(pct || 0)));
    const r = 21;
    const circ = 2 * Math.PI * r;
    const offset = circ * (1 - clamped / 100);
    host.innerHTML =
      `<svg viewBox="0 0 54 54" font-family=${p.fontMono}>` +
      `<circle cx="27" cy="27" r="${r}" fill="none" stroke="${p.ringTrack}" stroke-width="4.5"/>` +
      `<circle cx="27" cy="27" r="${r}" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round" ` +
      `stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 27 27)" class="gauge-ring-fg"/>` +
      `<text x="27" y="30.5" text-anchor="middle" font-size="10" font-weight="600" fill="${p.ink}">${clamped.toFixed(1)}%</text>` +
      `</svg>`;
  }

  /* ---------------- 2. Cartographic Helsinki-Vantaa Route Flow Map ---------------- */

  function renderRouteMap(routes, helHub) {
    const host = $("bd-route-map");
    if (!host) return;
    const p = pal();
    const W = 960, H = 375;
    const maxTons = Math.max(...routes.map((r) => r.tons), 1);

    const corridorColor = (c) =>
      c === "Asia" ? p.signal : c === "North Atlantic" ? p.accent : p.teal;

    let grid = "";
    for (let x = 80; x < W; x += 80) {
      grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${p.mapGrid}" stroke-width="1"/>`;
    }
    for (let y = 65; y < H; y += 65) {
      grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${p.mapGrid}" stroke-width="1"/>`;
    }

    const landmasses = `
      <g fill="${p.mapLand}" stroke="${p.mapLandStroke}" stroke-width="1">
        <path d="M 65 78 L 155 62 L 240 68 L 285 112 L 265 162 L 222 198 L 190 226 L 155 215 L 122 195 L 92 145 L 62 118 Z"/>
        <path d="M 315 36 L 372 30 L 385 68 L 348 86 L 318 68 Z"/>
        <path d="M 218 258 L 288 265 L 320 315 L 286 372 L 245 372 L 220 322 Z"/>
        <path d="M 452 114 L 468 112 L 470 134 L 452 135 Z"/>
        <path d="M 468 148 L 476 118 L 502 82 L 538 66 L 566 86 L 568 128 L 548 164 L 505 178 L 462 174 L 456 158 Z"/>
        <path d="M 455 192 L 538 190 L 585 224 L 592 292 L 552 365 L 498 360 L 474 282 L 444 238 Z"/>
        <path d="M 566 84 L 680 62 L 805 68 L 892 98 L 876 146 L 835 172 L 826 218 L 788 260 L 758 286 L 716 254 L 682 266 L 642 224 L 590 202 L 566 155 Z"/>
        <path d="M 852 156 L 870 162 L 864 190 L 848 186 Z"/>
        <path d="M 758 296 L 795 304 L 842 318 L 828 332 L 774 316 Z"/>
        <path d="M 796 346 L 882 344 L 908 375 L 806 375 Z"/>
      </g>`;

    let arcsSvg = "";
    let nodesSvg = "";

    routes.forEach((r, idx) => {
      const col = corridorColor(r.corridor);
      const ratio = r.tons / maxTons;
      const strokeW = (1.2 + ratio * 2.5).toFixed(2);
      const isSelected = bdState.filters.route_code === r.route_code;

      const mx = (helHub.x + r.x) / 2;
      const my = (helHub.y + r.y) / 2;
      const dx = Math.abs(r.x - helHub.x);
      const lift = Math.min(110, 20 + dx * 0.23);
      const cx = mx;
      const cy = Math.max(16, my - lift);
      const pathD = `M ${helHub.x} ${helHub.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${r.x} ${r.y}`;

      arcsSvg += `<path class="arc-base" data-idx="${idx}" d="${pathD}" fill="none" stroke="${col}" stroke-width="${isSelected ? 3.5 : strokeW}" stroke-opacity="${isSelected ? 0.95 : 0.40}" stroke-linecap="round"/>`;
      arcsSvg += `<path class="arc-flow" d="${pathD}" fill="none" stroke="${col}" stroke-width="${Math.max(1.2, Number(strokeW) * 0.65).toFixed(2)}" stroke-opacity="0.85" stroke-linecap="round"/>`;

      const dotR = (3.2 + ratio * 3.4).toFixed(1);
      nodesSvg += `<g class="map-node-group" data-idx="${idx}">`;
      if (isSelected) {
        nodesSvg += `<circle cx="${r.x}" cy="${r.y}" r="${dotR}" fill="none" stroke="${col}" stroke-width="1.5" class="map-hub-pulse"/>`;
      }
      nodesSvg += `<circle class="map-node-hit" cx="${r.x}" cy="${r.y}" r="${dotR}" fill="${col}" stroke="${p.strokeOnFill}" stroke-width="${isSelected ? 2 : 1.3}"/>`;
      // Calibrated per-city label placement with crisp cartographic halo to prevent European cluster overlap
      const EU_LABEL_OFFSETS = {
        "HEL-ARN": [-8, -6, "end"],
        "HEL-CPH": [-9, -1, "end"],
        "HEL-AMS": [-9, -4, "end"],
        "HEL-LHR": [-10, 3, "end"],
        "HEL-CDG": [-9, 10, "end"],
        "HEL-FRA": [8, 4, "start"],
        "HEL-MUC": [2, 13, "middle"],
        "HEL-WAW": [10, 8, "start"],
        "HEL-TLL": [10, 7, "start"],
      };
      const custom = EU_LABEL_OFFSETS[r.route_code];
      const labelDx = custom ? custom[0] : (r.x < helHub.x ? -9 : 9);
      const labelDy = custom ? custom[1] : 3.5;
      const anchor = custom ? custom[2] : (r.x < helHub.x ? "end" : "start");
      const iata = r.route_code.split("-")[1] || r.route_code;
      nodesSvg += `<text x="${r.x + labelDx}" y="${r.y + labelDy}" text-anchor="${anchor}" font-family=${p.fontMono} font-size="8.8" font-weight="600" fill="${p.mapLabel}" stroke="${p.mapLand}" stroke-width="3.2" stroke-linejoin="round" paint-order="stroke" pointer-events="none">${esc(iata)}</text>`;
      nodesSvg += `</g>`;
    });

    const helBeacon = `
      <circle cx="${helHub.x}" cy="${helHub.y}" r="7.5" fill="none" stroke="${p.signal}" stroke-width="1.5" class="map-hub-pulse"/>
      <circle cx="${helHub.x}" cy="${helHub.y}" r="5.5" fill="${p.helFill}" stroke="${p.strokeOnFill}" stroke-width="1.8"/>
      <rect x="${helHub.x - 19}" y="${helHub.y - 23}" width="38" height="14" rx="3" fill="${p.helFill}"/>
      <text x="${helHub.x}" y="${helHub.y - 13}" text-anchor="middle" font-family=${p.fontMono} font-size="8.5" font-weight="600" fill="${p.helText}">HEL</text>
    `;

    host.innerHTML =
      `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>` +
      `<rect width="${W}" height="${H}" fill="${p.mapOcean}"/>` +
      grid +
      landmasses +
      arcsSvg +
      nodesSvg +
      helBeacon +
      `</svg>`;

    const svg = host.querySelector("svg");
    const tip = createSvgTip(svg);

    svg.querySelectorAll(".arc-base, .map-node-group").forEach((el) => {
      const idx = Number(el.getAttribute("data-idx"));
      const r = routes[idx];
      if (!r) return;
      el.addEventListener("mouseenter", () => {
        tip.show(r.x, r.y, W, H, `${r.route_code} · ${r.dest_city} (${r.corridor})`, [
          { text: `Manifests ${fmtInt(r.shipments)} · ${fmtNum(r.tons)} t`, color: "#ffffff" },
          { text: `Rev ${fmtMoney(r.revenue_eur)} · ${fmtInt(r.dist_km)} km`, color: "#fdba74" },
          { text: `LF ${r.avg_load_factor_pct}% · SLA ${r.sla_pct}%`, color: "#6ee7b7" },
          { text: `CO₂e ${fmtNum(r.co2_tons)} t · Click to cross-filter`, color: "#93c5fd" },
        ]);
      });
      el.addEventListener("mouseleave", () => tip.hide());
      el.addEventListener("click", () => {
        bdState.filters.route_code = bdState.filters.route_code === r.route_code ? "ALL" : r.route_code;
        bdState.page = 1;
        loadBigDataAll();
      });
    });
  }

  /* ---------------- 3. 6-Year x 12-Month Calendar Intensity Heatmap ---------------- */

  function heatColor(ratio, stops) {
    const clamped = Math.max(0, Math.min(1, ratio));
    const scaled = clamped * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(scaled));
    const t = scaled - i;
    const r = Math.round(stops[i][0] + (stops[i + 1][0] - stops[i][0]) * t);
    const g = Math.round(stops[i][1] + (stops[i + 1][1] - stops[i][1]) * t);
    const b = Math.round(stops[i][2] + (stops[i + 1][2] - stops[i][2]) * t);
    return `rgb(${r},${g},${b})`;
  }

  function renderHeatmap(cells) {
    const host = $("bd-heatmap");
    if (!host) return;
    if (!cells.length) {
      host.innerHTML = "<p class='muted small'>No monthly observations match the active filter combination.</p>";
      return;
    }
    const p = pal();
    const years = [2021, 2022, 2023, 2024, 2025, 2026];
    const lookup = {};
    let minT = Infinity, maxT = 0;
    cells.forEach((c) => {
      lookup[`${c.year}-${c.month}`] = c;
      if (c.tons < minT) minT = c.tons;
      if (c.tons > maxT) maxT = c.tons;
    });
    const span = Math.max(1, maxT - minT);

    const W = 560, H = 248, padL = 46, padT = 24, padR = 10, padB = 34;
    const cw = (W - padL - padR) / 12;
    const ch = (H - padT - padB) / years.length;

    let html = `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>`;
    MONTHS.forEach((m, mi) => {
      html += `<text x="${(padL + mi * cw + cw / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="9.5" font-weight="500" fill="${p.axis}">${m}</text>`;
    });

    years.forEach((yr, yi) => {
      const y = padT + yi * ch;
      html += `<text x="${padL - 8}" y="${(y + ch / 2 + 3.5).toFixed(1)}" text-anchor="end" font-family=${p.fontMono} font-size="10" font-weight="600" fill="${p.ink}">${yr}</text>`;
      for (let m = 1; m <= 12; m++) {
        const x = padL + (m - 1) * cw;
        const c = lookup[`${yr}-${m}`];
        if (!c) {
          html += `<rect x="${(x + 2).toFixed(1)}" y="${(y + 2).toFixed(1)}" width="${(cw - 4).toFixed(1)}" height="${(ch - 4).toFixed(1)}" rx="4" fill="${p.heatEmpty}"/>`;
        } else {
          const ratio = (c.tons - minT) / span;
          const fill = heatColor(ratio, p.heatStops);
          const txtCol = p.dark ? "#f0f2f5" : (ratio > 0.42 ? "#ffffff" : "#111318");
          html += `<rect class="heat-cell" data-yr="${yr}" data-mo="${m}" x="${(x + 2).toFixed(1)}" y="${(y + 2).toFixed(1)}" width="${(cw - 4).toFixed(1)}" height="${(ch - 4).toFixed(1)}" rx="4" fill="${fill}"/>`;
          html += `<text x="${(x + cw / 2).toFixed(1)}" y="${(y + ch / 2 + 3.2).toFixed(1)}" text-anchor="middle" font-family=${p.fontMono} font-size="8" font-weight="600" fill="${txtCol}" pointer-events="none">${(c.tons / 1000).toFixed(1)}k</text>`;
        }
      }
    });

    const s0 = `rgb(${p.heatStops[0].join(",")})`;
    const s1 = `rgb(${p.heatStops[1].join(",")})`;
    const s2 = `rgb(${p.heatStops[2].join(",")})`;
    const s3 = `rgb(${p.heatStops[3].join(",")})`;
    html += `<defs><linearGradient id="heatLegGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${s0}"/><stop offset="35%" stop-color="${s1}"/><stop offset="70%" stop-color="${s2}"/><stop offset="100%" stop-color="${s3}"/></linearGradient></defs>`;
    html += `<text x="${padL}" y="${H - 10}" font-size="9.5" fill="${p.axis}">Lower</text>`;
    html += `<rect x="${padL + 38}" y="${H - 17}" width="128" height="7" rx="3.5" fill="url(#heatLegGrad)"/>`;
    html += `<text x="${padL + 174}" y="${H - 10}" font-size="9.5" fill="${p.axis}">Q4 Peak (tons)</text>`;
    html += `</svg>`;
    host.innerHTML = html;

    const svg = host.querySelector("svg");
    const tip = createSvgTip(svg);

    svg.querySelectorAll(".heat-cell").forEach((rect) => {
      const yr = Number(rect.getAttribute("data-yr"));
      const mo = Number(rect.getAttribute("data-mo"));
      const c = lookup[`${yr}-${mo}`];
      rect.addEventListener("mouseenter", () => {
        const cx = Number(rect.getAttribute("x")) + Number(rect.getAttribute("width")) / 2;
        const cy = Number(rect.getAttribute("y")) + Number(rect.getAttribute("height")) / 2;
        tip.show(cx, cy, W, H, `${yr} · ${MONTHS[mo - 1]}`, [
          { text: `Cargo: ${fmtNum(c.tons)} t (${fmtInt(c.shipments)} rows)`, color: "#ffffff" },
          { text: `Revenue: ${fmtMoney(c.revenue_eur)}`, color: "#fdba74" },
          { text: `SLA ${c.sla_pct}% · Delay ${c.avg_delay_min} min`, color: c.sla_pct < 82 ? "#fca5a5" : "#6ee7b7" },
          { text: "Click tile to filter by year", color: "#93c5fd" },
        ]);
      });
      rect.addEventListener("mouseleave", () => tip.hide());
      rect.addEventListener("click", () => {
        bdState.filters.year = String(bdState.filters.year) === String(yr) ? "" : String(yr);
        $("bd-f-year").value = bdState.filters.year;
        bdState.page = 1;
        loadBigDataAll();
      });
    });
  }

  /* ---------------- 4. Interactive True-Wedge Commodity Donut ---------------- */

  function donutArcPath(cx, cy, rOuter, rInner, startDeg, endDeg) {
    const span = endDeg - startDeg;
    const safeEnd = span >= 359.5 ? startDeg + 359.4 : endDeg;
    const toRad = (deg) => ((deg - 90) * Math.PI) / 180;
    const x1 = cx + rOuter * Math.cos(toRad(startDeg));
    const y1 = cy + rOuter * Math.sin(toRad(startDeg));
    const x2 = cx + rOuter * Math.cos(toRad(safeEnd));
    const y2 = cy + rOuter * Math.sin(toRad(safeEnd));
    const x3 = cx + rInner * Math.cos(toRad(safeEnd));
    const y3 = cy + rInner * Math.sin(toRad(safeEnd));
    const x4 = cx + rInner * Math.cos(toRad(startDeg));
    const y4 = cy + rInner * Math.sin(toRad(startDeg));
    const largeArc = safeEnd - startDeg > 180 ? 1 : 0;
    return [
      `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
      `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
      `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
      `A ${rInner} ${rInner} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
      "Z",
    ].join(" ");
  }

  function renderDonut(commodities, totalTons, totalRev) {
    const host = $("bd-donut");
    const legHost = $("bd-donut-legend");
    if (!host || !legHost) return;
    if (!commodities.length) {
      host.innerHTML = "";
      legHost.innerHTML = "<p class='muted small'>No data.</p>";
      return;
    }

    const p = pal();
    const cx = 104, cy = 104, rOuter = 90, rInner = 62;
    let angle = 0;

    let slicesSvg = `<circle cx="${cx}" cy="${cy}" r="76" fill="none" stroke="${p.ringTrack}" stroke-width="28"/>`;
    commodities.forEach((c, idx) => {
      const deg = Math.max(2, (c.tons / Math.max(1, totalTons)) * 360);
      const pad = commodities.length > 1 ? 1.2 : 0;
      const d = donutArcPath(cx, cy, rOuter, rInner, angle + pad / 2, angle + deg - pad / 2);
      angle += deg;
      const col = p.donutColors[idx % p.donutColors.length];
      slicesSvg += `<path class="donut-slice" data-idx="${idx}" d="${d}" fill="${col}" stroke="${p.strokeOnFill}" stroke-width="1.2"/>`;
    });

    host.innerHTML =
      `<svg viewBox="0 0 208 208" font-family=${p.fontSans}>` +
      slicesSvg +
      `<text id="donut-center-top" x="${cx}" y="${cy - 10}" text-anchor="middle" font-family=${p.fontMono} font-size="8.5" font-weight="600" fill="${p.inkMuted}">TOTAL CARGO</text>` +
      `<text id="donut-center-val" x="${cx}" y="${cy + 10}" text-anchor="middle" font-family=${p.fontMono} font-size="16" font-weight="600" fill="${p.ink}">${(totalTons / 1000).toFixed(1)}k t</text>` +
      `<text id="donut-center-sub" x="${cx}" y="${cy + 26}" text-anchor="middle" font-family=${p.fontMono} font-size="10.5" font-weight="500" fill="${p.signal}">${fmtMoney(totalRev)}</text>` +
      `</svg>`;

    legHost.innerHTML = commodities
      .map((c, idx) => {
        const active = bdState.filters.commodity === c.commodity ? "active" : "";
        return `<div class="donut-leg-item ${active}" data-idx="${idx}">
          <div class="donut-leg-left">
            <span class="donut-swatch dc-${idx % 6}"></span>
            <span>${esc(c.commodity)}</span>
          </div>
          <span class="mono"><strong>${c.share_pct}%</strong> · ${fmtMoney(c.revenue_eur)}</span>
        </div>`;
      })
      .join("");

    const setCenter = (idx) => {
      const top = $("donut-center-top"), val = $("donut-center-val"), sub = $("donut-center-sub");
      if (!top || !val || !sub) return;
      if (idx == null) {
        top.textContent = "TOTAL CARGO";
        val.textContent = (totalTons / 1000).toFixed(1) + "k t";
        sub.textContent = fmtMoney(totalRev);
      } else {
        const c = commodities[idx];
        top.textContent = c.commodity.length > 18 ? c.commodity.slice(0, 17) + "…" : c.commodity.toUpperCase();
        val.textContent = c.share_pct + "%";
        sub.textContent = fmtNum(c.tons, 0) + " t · " + fmtMoney(c.revenue_eur);
      }
    };

    const toggleCommodity = (idx) => {
      const name = commodities[idx].commodity;
      bdState.filters.commodity = bdState.filters.commodity === name ? "ALL" : name;
      $("bd-f-commodity").value = bdState.filters.commodity;
      bdState.page = 1;
      loadBigDataAll();
    };

    host.querySelectorAll(".donut-slice").forEach((el) => {
      const idx = Number(el.getAttribute("data-idx"));
      el.addEventListener("mouseenter", () => setCenter(idx));
      el.addEventListener("mouseleave", () => setCenter(null));
      el.addEventListener("click", () => toggleCommodity(idx));
    });

    legHost.querySelectorAll(".donut-leg-item").forEach((el) => {
      const idx = Number(el.getAttribute("data-idx"));
      el.addEventListener("mouseenter", () => setCenter(idx));
      el.addEventListener("mouseleave", () => setCenter(null));
      el.addEventListener("click", () => toggleCommodity(idx));
    });
  }

  /* ---------------- 5. Leaderboards ---------------- */

  function svgProgressBar(pct, fillColor) {
    const p = pal();
    const w = Math.max(2, Math.min(100, Number(pct || 0)));
    return `<svg class="svg-bar-track" viewBox="0 0 100 5" preserveAspectRatio="none">` +
      `<rect x="0" y="0" width="100" height="5" rx="2.5" fill="${p.barTrack}"/>` +
      `<rect x="0" y="0" width="${w.toFixed(1)}" height="5" rx="2.5" fill="${fillColor}"/>` +
      `</svg>`;
  }

  function renderTopRoutes(routes) {
    const host = $("bd-top-routes");
    if (!host) return;
    const p = pal();
    const key = bdState.routeSort;
    const sorted = routes.slice().sort((a, b) => b[key] - a[key]).slice(0, 7);
    const maxV = Math.max(...sorted.map((r) => r[key]), 1);

    host.innerHTML = sorted
      .map((r) => {
        const pct = (r[key] / maxV) * 100;
        const barCol = r.corridor === "Asia" ? p.signal : r.corridor === "North Atlantic" ? p.accent : p.teal;
        const active = bdState.filters.route_code === r.route_code ? "active" : "";
        const valText = key === "revenue_eur" ? fmtMoney(r.revenue_eur) : fmtNum(r.tons, 0) + " t";
        return `<div class="rank-item clickable ${active}" data-route="${esc(r.route_code)}">
          <div class="rank-head">
            <span><strong class="mono">${esc(r.route_code)}</strong> ${esc(r.dest_city)}</span>
            <strong class="mono">${valText}</strong>
          </div>
          ${svgProgressBar(pct, barCol)}
          <div class="rank-sub">
            <span>${fmtInt(r.shipments)} flights · LF ${r.avg_load_factor_pct}%</span>
            <span>SLA ${r.sla_pct}%</span>
          </div>
        </div>`;
      })
      .join("");

    host.querySelectorAll(".rank-item").forEach((item) => {
      item.addEventListener("click", () => {
        const rc = item.getAttribute("data-route");
        bdState.filters.route_code = bdState.filters.route_code === rc ? "ALL" : rc;
        if (bdState.globe3d && bdState.filters.route_code !== "ALL") {
          bdState.globe3d.flyToRoute(bdState.filters.route_code);
        }
        bdState.page = 1;
        loadBigDataAll();
      });
    });
  }

  function renderFleetMatrix(fleet) {
    const host = $("bd-fleet-list");
    if (!host) return;
    const p = pal();
    const maxCo2 = Math.max(...fleet.map((f) => f.kg_co2_per_ton), 1);

    host.innerHTML = fleet
      .map((f) => {
        const pct = (f.kg_co2_per_ton / maxCo2) * 100;
        const isGreen = f.mode === "RFS Truck";
        const col = f.aircraft_type === "RFS-Electric-HGV" ? p.green : isGreen ? p.teal : p.accent;
        return `<div class="rank-item">
          <div class="rank-head">
            <span><strong class="mono">${esc(f.aircraft_type)}</strong> <span class="muted">(${esc(f.mode)})</span></span>
            <strong class="mono">${fmtInt(f.kg_co2_per_ton)} kg/t</strong>
          </div>
          ${svgProgressBar(pct, col)}
          <div class="rank-sub">
            <span>${fmtInt(f.shipments)} trips · ${fmtNum(f.tons, 0)} t</span>
            <span>LF ${f.avg_load_factor_pct}% · SLA ${f.sla_pct}%</span>
          </div>
        </div>`;
      })
      .join("");
  }

  function renderPostiHubsAndSla(hubs, slaList) {
    const p = pal();
    const hubHost = $("bd-hub-list");
    const slaHost = $("bd-sla-chips");
    if (hubHost) {
      const maxP = Math.max(...hubs.map((h) => h.parcels), 1);
      hubHost.innerHTML = hubs
        .map((h) => {
          const pct = (h.parcels / maxP) * 100;
          const active = bdState.filters.posti_hub === h.posti_hub ? "active" : "";
          return `<div class="rank-item clickable ${active}" data-hub="${esc(h.posti_hub)}">
            <div class="rank-head">
              <strong>${esc(h.posti_hub)}</strong>
              <strong class="mono">${(h.parcels / 1e6).toFixed(2)}M</strong>
            </div>
            ${svgProgressBar(pct, p.signal)}
            <div class="rank-sub">
              <span>${fmtInt(h.shipments)} rows · ${fmtNum(h.tons, 0)} t</span>
              <span>SLA ${h.sla_pct}%</span>
            </div>
          </div>`;
        })
        .join("");

      hubHost.querySelectorAll(".rank-item").forEach((el) => {
        el.addEventListener("click", () => {
          const hb = el.getAttribute("data-hub");
          bdState.filters.posti_hub = bdState.filters.posti_hub === hb ? "ALL" : hb;
          $("bd-f-hub").value = bdState.filters.posti_hub;
          bdState.page = 1;
          loadBigDataAll();
        });
      });
    }

    if (slaHost) {
      slaHost.innerHTML = slaList
        .map((s) => {
          const cls = s.status === "On-Time" ? "badge-pass" : s.status === "Delayed" ? "badge-medium" : "badge-high";
          return `<button type="button" class="btn-subtle" data-sla="${esc(s.status)}">` +
            `<span class="badge ${cls}">${esc(s.status)}</span> <span class="mono">${s.share_pct}%</span></button>`;
        })
        .join("");

      slaHost.querySelectorAll("[data-sla]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const st = btn.getAttribute("data-sla");
          bdState.filters.sla_status = bdState.filters.sla_status === st ? "ALL" : st;
          bdState.page = 1;
          loadBigDataAll();
        });
      });
    }
  }

  /* ---------------- 6. Active Cross-Filter Chips & Manifest Table ---------------- */

  function renderActiveChips() {
    const host = $("bd-active-chips");
    if (!host) return;
    const active = [];
    if (bdState.filters.year) active.push(["year", "Year: " + bdState.filters.year]);
    if (bdState.filters.corridor !== "ALL") active.push(["corridor", "Corridor: " + bdState.filters.corridor]);
    if (bdState.filters.mode !== "ALL") active.push(["mode", "Mode: " + bdState.filters.mode]);
    if (bdState.filters.commodity !== "ALL") active.push(["commodity", "Commodity: " + bdState.filters.commodity]);
    if (bdState.filters.posti_hub !== "ALL") active.push(["posti_hub", "Hub: " + bdState.filters.posti_hub]);
    if (bdState.filters.route_code !== "ALL") active.push(["route_code", "Route: " + bdState.filters.route_code]);
    if (bdState.filters.sla_status !== "ALL") active.push(["sla_status", "SLA: " + bdState.filters.sla_status]);

    if (!active.length) {
      host.classList.add("hidden");
      host.innerHTML = "";
      return;
    }
    host.classList.remove("hidden");
    host.innerHTML =
      "<span class='tiny muted'>Filters:</span>" +
      active.map(([k, lbl]) => `<button type="button" class="cmd-chip" data-clear="${k}">${esc(lbl)} ×</button>`).join("");

    host.querySelectorAll(".cmd-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.getAttribute("data-clear");
        bdState.filters[k] = k === "year" ? "" : "ALL";
        syncDropdowns();
        bdState.page = 1;
        loadBigDataAll();
      });
    });
  }

  function syncDropdowns() {
    if ($("bd-f-year")) $("bd-f-year").value = bdState.filters.year;
    if ($("bd-f-corridor")) $("bd-f-corridor").value = bdState.filters.corridor;
    if ($("bd-f-mode")) $("bd-f-mode").value = bdState.filters.mode;
    if ($("bd-f-commodity")) $("bd-f-commodity").value = bdState.filters.commodity;
    if ($("bd-f-hub")) $("bd-f-hub").value = bdState.filters.posti_hub;
    if ($("bd-year-scrubber")) {
      $("bd-year-scrubber").querySelectorAll(".seg-btn").forEach((b) => {
        b.classList.toggle("active", (b.getAttribute("data-tyear") || "") === String(bdState.filters.year || ""));
      });
    }
  }

  function stopTimelapse() {
    if (bdState.timelapseTimer) {
      clearInterval(bdState.timelapseTimer);
      bdState.timelapseTimer = null;
    }
    const btn = $("btn-bd-timelapse");
    if (btn) {
      btn.classList.remove("playing");
      btn.textContent = "Play 2021–2026";
    }
  }

  function ensureGlobe3D() {
    const host = $("bd-route-globe");
    if (!host || !window.AeroPost3D || bdState.globe3d) return;
    bdState.globe3d = window.AeroPost3D.createGlobe3D(host, {
      onSelectRoute(rc) {
        bdState.filters.route_code = bdState.filters.route_code === rc ? "ALL" : rc;
        if (bdState.filters.route_code !== "ALL") {
          bdState.globe3d.flyToRoute(rc);
        } else {
          bdState.globe3d.flyToPreset("hel");
        }
        bdState.page = 1;
        loadBigDataAll();
      },
      onAutoSpinChange(spinning) {
        if ($("btn-globe-spin")) $("btn-globe-spin").classList.toggle("active", Boolean(spinning));
      },
    });
  }

  function renderRowInspector(row) {
    const host = $("bd-row-inspector");
    if (!host) return;
    if (!row) {
      host.classList.add("hidden");
      host.innerHTML = "";
      return;
    }
    const yieldPerTon = Math.round(Number(row.revenue_eur || 0) / Math.max(0.01, Number(row.weight_tons || 1)));
    host.classList.remove("hidden");
    host.innerHTML =
      `<div class="row-inspector-meta">` +
      `<div class="row-inspector-line">` +
      `<code>${esc(row.awb_id)}</code>` +
      `<strong>${esc(row.route_code)} (${esc(row.dest_city)})</strong>` +
      `<span class="meta-tag mono">${esc(row.date)}</span>` +
      `<span class="meta-tag mono">${esc(row.aircraft_type)} · ${esc(row.mode)}</span>` +
      `</div>` +
      `<div class="row-inspector-line muted">` +
      `<span>Commodity: <strong>${esc(row.commodity)}</strong></span>` +
      `<span>· Hub: <strong>${esc(row.posti_hub)}</strong></span>` +
      `<span>· ${fmtNum(row.weight_tons, 2)} t · LF ${row.load_factor_pct}% · €${fmtInt(yieldPerTon)}/t · ${fmtInt(row.co2_kg)} kg CO₂e</span>` +
      `</div>` +
      `</div>` +
      `<div class="row-gap">` +
      `<button type="button" id="btn-insp-globe" class="btn btn-outline small-btn">Fly 3D Globe</button>` +
      `<button type="button" id="btn-insp-ml" class="btn btn-primary small-btn">Simulate in AI ML Strategy →</button>` +
      `<button type="button" id="btn-insp-close" class="btn btn-outline small-btn" aria-label="Close inspector">×</button>` +
      `</div>`;

    $("btn-insp-globe").addEventListener("click", () => {
      if (bdState.mapView !== "3d") {
        const b = document.querySelector('#bd-map-mode [data-bmap="3d"]');
        if (b) b.click();
      }
      if (bdState.globe3d) bdState.globe3d.flyToRoute(row.route_code);
      const card = $("bd-route-globe");
      if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    $("btn-insp-ml").addEventListener("click", () => {
      if (window.AeroPostMLStrategy && window.AeroPostMLStrategy.simulateManifest) {
        window.AeroPostMLStrategy.simulateManifest(row);
      }
    });

    $("btn-insp-close").addEventListener("click", () => {
      bdState.selectedAwb = "";
      renderRowInspector(null);
      $("bd-table-body").querySelectorAll("tr").forEach((tr) => tr.classList.remove("row-selected"));
    });
  }

  function renderOverview(data) {
    bdState.overview = data;
    const p = pal();
    const m = data.meta;
    const k = data.kpis;

    $("bd-query-pill").textContent = `${fmtInt(m.filtered_records)} / ${fmtInt(m.total_records_in_db)} rows · ${m.query_ms} ms`;
    if (window.AeroPost3D && window.AeroPost3D.animateValue) {
      window.AeroPost3D.animateValue($("bd-kpi-shipments"), k.shipments, (v) => fmtInt(v));
      window.AeroPost3D.animateValue($("bd-kpi-tons"), k.total_tons, (v) => fmtNum(v, 0) + " t");
      window.AeroPost3D.animateValue($("bd-kpi-rev"), k.total_revenue_eur, (v) => fmtMoney(v));
    } else {
      $("bd-kpi-shipments").textContent = fmtInt(k.shipments);
      $("bd-kpi-tons").textContent = fmtNum(k.total_tons, 0) + " t";
      $("bd-kpi-rev").textContent = fmtMoney(k.total_revenue_eur);
    }
    $("bd-kpi-parcels").textContent = `${(k.total_parcels / 1e6).toFixed(2)}M parcels`;
    $("bd-kpi-co2").textContent = `${fmtNum(k.total_co2_tons, 0)} t CO₂e`;
    const avgYield = k.total_revenue_eur / Math.max(1, k.total_tons);
    $("bd-kpi-yield").textContent = `€${fmtInt(avgYield)}/ton avg`;

    renderGauge("bd-gauge-lf", k.avg_load_factor_pct, p.accent);
    $("bd-gauge-lf-sub").textContent = "18 corridors";
    renderGauge("bd-gauge-sla", k.on_time_sla_pct, k.on_time_sla_pct >= 85 ? p.green : p.signal);
    $("bd-gauge-sla-sub").textContent = `Delay ${k.avg_delay_min}m`;
    renderGauge("bd-gauge-rfs", k.rfs_green_share_pct, p.teal);
    $("bd-gauge-rfs-sub").textContent = `EV ${fmtNum(k.electric_rfs_tons, 0)} t`;

    renderActiveChips();
    ensureGlobe3D();
    if (bdState.globe3d) bdState.globe3d.setData(data.routes, bdState.filters.route_code);
    renderRouteMap(data.routes, m.hel_hub);
    renderHeatmap(data.heatmap);
    renderDonut(data.commodities, k.total_tons, k.total_revenue_eur);
    renderTopRoutes(data.routes);
    renderFleetMatrix(data.fleet);
    renderPostiHubsAndSla(data.posti_hubs, data.sla_breakdown);
  }

  function renderShipmentsTable(pg) {
    bdState.lastRows = pg.rows || [];
    const start = pg.total_rows ? (pg.page - 1) * pg.page_size + 1 : 0;
    const end = Math.min(pg.total_rows, pg.page * pg.page_size);
    $("bd-table-meta").textContent = `Showing ${fmtInt(start)}–${fmtInt(end)} of ${fmtInt(pg.total_rows)} manifests · Click any row to inspect or simulate`;
    $("bd-pager-info").textContent = `Page ${fmtInt(pg.page)} of ${fmtInt(pg.total_pages)}`;
    $("bd-prev-page").disabled = pg.page <= 1;
    $("bd-next-page").disabled = pg.page >= pg.total_pages;

    $("bd-table-body").innerHTML = pg.rows.length
      ? pg.rows
          .map((r, idx) => {
            const slaCls = r.sla_status === "On-Time" ? "badge-pass" : r.sla_status === "Delayed" ? "badge-medium" : "badge-high";
            const delayTag = r.delay_minutes > 15 ? ` (${r.delay_minutes}m)` : "";
            const selCls = bdState.selectedAwb === r.awb_id ? " row-selected" : "";
            return `<tr class="clickable-row${selCls}" data-ridx="${idx}">
              <td><code>${esc(r.awb_id)}</code></td>
              <td class="mono">${esc(r.date)}</td>
              <td><strong class="mono">${esc(r.route_code)}</strong> <span class="muted">${esc(r.dest_city)}</span></td>
              <td>${esc(r.aircraft_type)} <span class="muted">(${esc(r.mode)})</span></td>
              <td>${esc(r.commodity)}</td>
              <td>${esc(r.posti_hub)}</td>
              <td class="mono"><strong>${fmtNum(r.weight_tons, 2)}</strong></td>
              <td class="mono">${r.load_factor_pct}%</td>
              <td class="mono"><strong>€${fmtInt(r.revenue_eur)}</strong></td>
              <td class="mono">${fmtInt(r.co2_kg)}</td>
              <td><span class="badge ${slaCls}">${esc(r.sla_status)}${delayTag}</span></td>
            </tr>`;
          })
          .join("")
      : "<tr><td colspan='11' class='muted'>No shipments match your search or filter selection.</td></tr>";

    $("bd-table-body").querySelectorAll("tr.clickable-row").forEach((tr) => {
      tr.addEventListener("click", () => {
        const idx = Number(tr.getAttribute("data-ridx"));
        const row = bdState.lastRows[idx];
        if (!row) return;
        bdState.selectedAwb = row.awb_id;
        $("bd-table-body").querySelectorAll("tr").forEach((rEl) => rEl.classList.toggle("row-selected", rEl === tr));
        renderRowInspector(row);
        if (bdState.globe3d) bdState.globe3d.flyToRoute(row.route_code);
      });
    });
  }

  async function loadOverview() {
    const qs = buildQueryParams();
    const data = await apiGet("/api/big-data/overview" + (qs ? "?" + qs : ""));
    renderOverview(data);
  }

  async function loadShipments() {
    const qs = buildQueryParams({
      page: bdState.page,
      page_size: bdState.pageSize,
      sort_by: bdState.sortBy,
      sort_dir: bdState.sortDir,
      search: bdState.filters.search,
    });
    const pg = await apiGet("/api/big-data/shipments?" + qs);
    renderShipmentsTable(pg);
  }

  async function loadBigDataAll() {
    try {
      await Promise.all([loadOverview(), loadShipments()]);
    } catch (_err) {
      // Auth handled by main shell
    }
  }

  function wireEvents() {
    if (bdState.wired) return;
    bdState.wired = true;

    const bindSelect = (id, key) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("change", () => {
        bdState.filters[key] = el.value;
        bdState.page = 1;
        loadBigDataAll();
      });
    };
    bindSelect("bd-f-year", "year");
    bindSelect("bd-f-corridor", "corridor");
    bindSelect("bd-f-mode", "mode");
    bindSelect("bd-f-commodity", "commodity");
    bindSelect("bd-f-hub", "posti_hub");

    $("bd-reset-filters").addEventListener("click", () => {
      stopTimelapse();
      bdState.filters = {
        year: "", corridor: "ALL", mode: "ALL", commodity: "ALL",
        posti_hub: "ALL", route_code: "ALL", sla_status: "ALL", search: "",
      };
      bdState.selectedAwb = "";
      renderRowInspector(null);
      if ($("bd-search")) $("bd-search").value = "";
      if (bdState.globe3d) bdState.globe3d.flyToPreset("hel");
      bdState.page = 1;
      syncDropdowns();
      loadBigDataAll();
    });

    // 3D Globe vs 2D Map toggle
    if ($("bd-map-mode")) {
      $("bd-map-mode").querySelectorAll(".seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          bdState.mapView = btn.getAttribute("data-bmap") || "3d";
          $("bd-map-mode").querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
          const is3d = bdState.mapView === "3d";
          if ($("bd-route-globe")) $("bd-route-globe").classList.toggle("hidden", !is3d);
          if ($("bd-route-map")) $("bd-route-map").classList.toggle("hidden", is3d);
          if ($("bd-globe-cam-ctrls")) $("bd-globe-cam-ctrls").classList.toggle("hidden", !is3d);
          if (is3d) ensureGlobe3D();
        });
      });
    }

    // 3D Globe Camera Presets, Auto-Spin & Zoom
    if ($("bd-globe-presets")) {
      $("bd-globe-presets").querySelectorAll(".seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          ensureGlobe3D();
          if (bdState.globe3d) bdState.globe3d.flyToPreset(btn.getAttribute("data-gcam"));
        });
      });
    }
    if ($("btn-globe-spin")) {
      $("btn-globe-spin").addEventListener("click", () => {
        ensureGlobe3D();
        if (bdState.globe3d) {
          const on = bdState.globe3d.toggleAutoSpin();
          $("btn-globe-spin").classList.toggle("active", on);
        }
      });
    }
    if ($("btn-globe-zoom-in")) {
      $("btn-globe-zoom-in").addEventListener("click", () => {
        ensureGlobe3D();
        if (bdState.globe3d) bdState.globe3d.zoomBy(0.2);
      });
    }
    if ($("btn-globe-zoom-out")) {
      $("btn-globe-zoom-out").addEventListener("click", () => {
        ensureGlobe3D();
        if (bdState.globe3d) bdState.globe3d.zoomBy(-0.2);
      });
    }

    // Interactive 2021-2026 Year Scrubber & Animated Time-Lapse
    if ($("bd-year-scrubber")) {
      $("bd-year-scrubber").querySelectorAll(".seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          stopTimelapse();
          bdState.filters.year = btn.getAttribute("data-tyear") || "";
          syncDropdowns();
          bdState.page = 1;
          loadBigDataAll();
        });
      });
    }
    if ($("btn-bd-timelapse")) {
      $("btn-bd-timelapse").addEventListener("click", () => {
        if (bdState.timelapseTimer) {
          stopTimelapse();
          return;
        }
        const years = ["2021", "2022", "2023", "2024", "2025", "2026", ""];
        bdState.timelapseIdx = 0;
        const btn = $("btn-bd-timelapse");
        btn.classList.add("playing");
        btn.textContent = "Pause Time-Lapse";
        const stepYear = () => {
          const y = years[bdState.timelapseIdx % years.length];
          bdState.filters.year = y;
          syncDropdowns();
          bdState.page = 1;
          loadBigDataAll();
          bdState.timelapseIdx += 1;
        };
        stepYear();
        bdState.timelapseTimer = setInterval(stepYear, 2000);
      });
    }

    $("bd-export-csv").addEventListener("click", () => {
      const qs = buildQueryParams({ search: bdState.filters.search });
      window.location.href = "/api/big-data/export-csv" + (qs ? "?" + qs : "");
    });

    $("bd-route-sort").querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        bdState.routeSort = btn.getAttribute("data-rsort");
        $("bd-route-sort").querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
        if (bdState.overview) renderTopRoutes(bdState.overview.routes);
      });
    });

    $("bd-search").addEventListener("input", (e) => {
      clearTimeout(bdState.searchTimer);
      bdState.filters.search = e.target.value.trim();
      bdState.page = 1;
      bdState.searchTimer = setTimeout(loadShipments, 180);
    });

    $("bd-sort").addEventListener("change", (e) => {
      const parts = e.target.value.split(":");
      bdState.sortBy = parts[0] || "date";
      bdState.sortDir = parts[1] || "desc";
      bdState.page = 1;
      loadShipments();
    });

    $("bd-prev-page").addEventListener("click", () => {
      if (bdState.page > 1) {
        bdState.page -= 1;
        loadShipments();
      }
    });

    $("bd-next-page").addEventListener("click", () => {
      bdState.page += 1;
      loadShipments();
    });

    window.addEventListener("aeropost:themechange", () => {
      if (bdState.overview) renderOverview(bdState.overview);
    });
  }

  window.AeroPostBigData = {
    init() { wireEvents(); },
    load() {
      wireEvents();
      loadBigDataAll();
    },
  };
})();
