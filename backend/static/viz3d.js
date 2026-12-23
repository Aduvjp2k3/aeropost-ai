/* AeroPost AI v2.7 — Zero-CDN 60fps Interactive 3D Canvas Visualization Engine
 * Pure Canvas 2D + 3D perspective camera projection (0 external CDNs, 0 inline styles, 100% CSP safe).
 * Provides:
 *   1. createGlobe3D        — Orbitable 3D Helsinki-Vantaa Global Cargo Globe with animated great-circle packets
 *   2. createRiskLandscape3D — Orbitable 3D ISO 31000 5x5 VaR Tower Landscape with smooth scenario morphing
 *   3. createStrategySpace3D — Orbitable 3D 18-Route ML Strategy Cube (CAGR x Yield x CO2e)
 */

(function () {
  "use strict";

  const DEG = Math.PI / 180;
  const REDUCED_MOTION =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function pal() {
    return window.AeroPostTheme
      ? window.AeroPostTheme.palette()
      : {
          dark: false,
          fontSans: '"IBM Plex Sans", sans-serif',
          fontMono: '"IBM Plex Mono", monospace',
          bg: "#ffffff",
          surface: "#ffffff",
          grid: "#e6e6e0",
          axis: "#6c7485",
          ink: "#111318",
          inkSecondary: "#484f5e",
          inkMuted: "#737b8c",
          accent: "#16337a",
          accentAlt: "#3b6fd4",
          signal: "#c2530a",
          teal: "#0f6b64",
          green: "#157347",
          red: "#b42318",
          amber: "#9a5b00",
          slate: "#64748b",
          tipBg: "#14171d",
          tipBorder: "#2c3240",
          tipTitle: "#ffffff",
          tipText: "#cbd5e1",
          mapOcean: "#eef2f8",
          mapLand: "#d3dce9",
          mapLandStroke: "#9eb0c8",
          helFill: "#16337a",
          helText: "#ffffff",
        };
  }

  function isVisible(el) {
    return Boolean(el && el.offsetParent !== null && !document.hidden);
  }

  function syncCanvasSize(canvas) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(220, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || "#16337a").replace("#", "");
    if (clean.length !== 6) return `rgba(22,51,122,${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function shadeHex(hex, factor) {
    const clean = String(hex || "#16337a").replace("#", "");
    if (clean.length !== 6) return hex;
    const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
    const r = clamp(parseInt(clean.slice(0, 2), 16) * factor);
    const g = clamp(parseInt(clean.slice(2, 4), 16) * factor);
    const b = clamp(parseInt(clean.slice(4, 6), 16) * factor);
    return `rgb(${r},${g},${b})`;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCanvasTooltip(ctx, x, y, W, H, heading, rows, p) {
    ctx.save();
    ctx.font = `600 11.5px ${p.fontSans}`;
    let maxW = ctx.measureText(heading).width;
    ctx.font = `500 10.5px ${p.fontMono}`;
    rows.forEach((r) => {
      maxW = Math.max(maxW, ctx.measureText(r.text).width);
    });
    const boxW = Math.min(315, Math.max(185, maxW + 24));
    const boxH = 28 + rows.length * 15;
    let tx = x + 16;
    if (tx + boxW > W - 10) tx = x - boxW - 16;
    tx = Math.max(10, tx);
    let ty = y - boxH / 2;
    ty = Math.max(10, Math.min(H - boxH - 10, ty));

    roundRectPath(ctx, tx, ty, boxW, boxH, 7);
    ctx.fillStyle = hexToRgba(p.tipBg, 0.96);
    ctx.fill();
    ctx.strokeStyle = p.tipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = p.tipTitle;
    ctx.font = `600 11.5px ${p.fontSans}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(heading, tx + 11, ty + 14);

    ctx.font = `500 10.5px ${p.fontMono}`;
    rows.forEach((r, idx) => {
      ctx.fillStyle = r.color || p.tipText;
      ctx.fillText(r.text, tx + 11, ty + 30 + idx * 15);
    });
    ctx.restore();
  }

  /* ============================================================================
   * 1. INTERACTIVE 3D HELSINKI-VANTAA GLOBAL AIR-CARGO GLOBE
   * ============================================================================ */

  const HEL_GEO = { code: "HEL", city: "Helsinki-Vantaa", lat: 60.317, lon: 24.963 };

  const ROUTE_COORDS = {
    "HEL-NRT": [35.77, 140.39],
    "HEL-ICN": [37.46, 126.44],
    "HEL-HKG": [22.31, 113.92],
    "HEL-SIN": [1.36, 103.99],
    "HEL-PVG": [31.14, 121.81],
    "HEL-JFK": [40.64, -73.78],
    "HEL-ORD": [41.97, -87.91],
    "HEL-DFW": [32.9, -97.04],
    "HEL-LAX": [33.94, -118.41],
    "HEL-FRA": [50.04, 8.56],
    "HEL-LHR": [51.47, -0.45],
    "HEL-AMS": [52.31, 4.76],
    "HEL-ARN": [59.65, 17.92],
    "HEL-CDG": [49.01, 2.55],
    "HEL-CPH": [55.62, 12.66],
    "HEL-TLL": [59.41, 24.83],
    "HEL-MUC": [48.35, 11.79],
    "HEL-WAW": [52.17, 20.97],
  };

  // Simplified geographic continent polygons [lat, lon] for clean cartographic 3D projection
  const WORLD_POLYS = [
    // North America
    [[70,-162],[71,-135],[68,-100],[62,-78],[54,-56],[44,-64],[39,-74],[30,-81],[25,-81],[29,-90],[25,-98],[19,-96],[15,-85],[9,-80],[16,-94],[23,-107],[32,-117],[40,-124],[49,-126],[59,-139],[61,-152],[65,-166]],
    // Greenland
    [[82,-35],[81,-18],[70,-22],[60,-44],[68,-54],[78,-68]],
    // South America
    [[11,-74],[10,-62],[2,-50],[-6,-35],[-22,-41],[-35,-53],[-52,-68],[-54,-72],[-40,-74],[-18,-71],[-4,-81],[6,-77]],
    // UK & Ireland
    [[58,-5],[57,-2],[51,1],[50,-5],[54,-6]],
    // Europe + Scandinavia
    [[36,-9],[43,-9],[44,-2],[48,-4],[51,2],[54,8],[57,10],[56,12],[59,11],[62,5],[69,16],[71,26],[70,31],[66,29],[60,29],[60,22],[55,21],[54,14],[47,16],[44,13],[40,18],[38,15],[43,9],[43,3],[37,-2]],
    // Africa
    [[35,-6],[37,10],[32,15],[31,32],[22,37],[12,44],[11,51],[2,45],[-11,40],[-26,33],[-34,25],[-34,18],[-18,12],[-6,12],[4,9],[5,-4],[14,-17],[28,-13]],
    // Eurasia / Asia
    [[70,31],[68,44],[73,72],[75,105],[72,140],[66,170],[60,164],[52,141],[43,132],[38,129],[35,127],[39,122],[31,122],[22,114],[20,106],[10,105],[1,104],[7,99],[16,97],[22,90],[15,80],[8,77],[22,69],[25,62],[27,50],[30,48],[36,36],[41,29],[46,31],[46,40],[55,38],[60,30]],
    // Japan
    [[44,145],[41,141],[35,140],[31,131],[34,130],[38,139],[42,140]],
    // SE Asia / Sumatra / Borneo
    [[5,96],[-5,105],[-7,114],[-5,106],[2,99]],
    [[6,117],[1,118],[-3,115],[-2,110],[3,112]],
    // Australia
    [[-12,131],[-12,142],[-20,149],[-34,151],[-38,145],[-34,135],[-32,126],[-34,115],[-22,114],[-15,125]],
  ];

  function latLonToVec3(lat, lon, r = 1) {
    const phi = lat * DEG;
    const lam = lon * DEG;
    const cp = Math.cos(phi);
    return [r * cp * Math.sin(lam), r * Math.sin(phi), r * cp * Math.cos(lam)];
  }

  function rotateGlobePt(v, rotLon, rotLat) {
    const cy = Math.cos(rotLon), sy = Math.sin(rotLon);
    const x1 = v[0] * cy - v[2] * sy;
    const z1 = v[0] * sy + v[2] * cy;
    const y1 = v[1];
    const cp = Math.cos(rotLat), sp = Math.sin(rotLat);
    const y2 = y1 * cp - z1 * sp;
    const z2 = y1 * sp + z1 * cp;
    return [x1, y2, z2];
  }

  function slerpVec(a, b, t) {
    let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    dot = Math.max(-1, Math.min(1, dot));
    const omega = Math.acos(dot);
    if (omega < 1e-4) {
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    const sinO = Math.sin(omega);
    const s0 = Math.sin((1 - t) * omega) / sinO;
    const s1 = Math.sin(t * omega) / sinO;
    return [a[0] * s0 + b[0] * s1, a[1] * s0 + b[1] * s1, a[2] * s0 + b[2] * s1];
  }

  function createGlobe3D(container, callbacks = {}) {
    container.innerHTML = "";
    const canvas = document.createElement("canvas");
    canvas.className = "viz3d-canvas";
    canvas.setAttribute("aria-label", "Interactive 3D Helsinki-Vantaa Air Cargo Globe");
    container.appendChild(canvas);

    const g = {
      rotLon: -28 * DEG,
      rotLat: 42 * DEG,
      targetLon: null,
      targetLat: null,
      velLon: 0,
      velLat: 0,
      zoom: 1.08,
      targetZoom: 1.08,
      autoSpin: !REDUCED_MOTION,
      dragging: false,
      dragDist: 0,
      lastX: 0,
      lastY: 0,
      mouseX: -999,
      mouseY: -999,
      hoverRoute: null,
      hoverHel: false,
      routes: [],
      selectedRoute: "ALL",
      phase: 0,
      lastTime: performance.now(),
      projectedNodes: [],
      helProj: null,
      destroyed: false,
    };

    const helVec = latLonToVec3(HEL_GEO.lat, HEL_GEO.lon, 1);

    // Precompute continent 3D unit vectors once
    const polyVecs = WORLD_POLYS.map((poly) => poly.map(([lat, lon]) => latLonToVec3(lat, lon, 1)));

    // Precompute graticule curves
    const gratLines = [];
    for (let lat = -60; lat <= 60; lat += 30) {
      const pts = [];
      for (let lon = -180; lon <= 180; lon += 6) pts.push(latLonToVec3(lat, lon, 1));
      gratLines.push(pts);
    }
    for (let lon = -180; lon < 180; lon += 30) {
      const pts = [];
      for (let lat = -84; lat <= 84; lat += 6) pts.push(latLonToVec3(lat, lon, 1));
      gratLines.push(pts);
    }

    function buildArcs(routes) {
      const maxTons = Math.max(...routes.map((r) => Number(r.tons || 0)), 1);
      return routes.map((r, idx) => {
        const ll = ROUTE_COORDS[r.route_code] || [50, 10];
        const dst = latLonToVec3(ll[0], ll[1], 1);
        const dot = Math.max(-1, Math.min(1, helVec[0] * dst[0] + helVec[1] * dst[1] + helVec[2] * dst[2]));
        const angle = Math.acos(dot);
        const lift = Math.min(0.32, 0.055 + (angle / Math.PI) * 0.36);
        const steps = angle > 0.7 ? 32 : 18;
        const pts = [];
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const base = slerpVec(helVec, dst, t);
          const h = 1 + lift * Math.sin(Math.PI * t);
          pts.push([base[0] * h, base[1] * h, base[2] * h]);
        }
        return {
          ...r,
          lat: ll[0],
          lon: ll[1],
          vec: dst,
          arcPts: pts,
          ratio: Number(r.tons || 0) / maxTons,
          seedOffset: (idx * 0.173) % 1,
          packetCount: Math.max(1, Math.min(3, Math.round(1 + (Number(r.tons || 0) / maxTons) * 2))),
        };
      });
    }

    function setData(routes, selectedRoute = "ALL") {
      g.routes = buildArcs(routes || []);
      g.selectedRoute = selectedRoute || "ALL";
    }

    function flyToLatLon(lat, lon, zoom = 1.15) {
      g.autoSpin = false;
      g.targetLon = -lon * DEG;
      g.targetLat = Math.max(-1.08, Math.min(1.12, lat * DEG));
      g.targetZoom = Math.max(0.85, Math.min(2.2, zoom));
      g.velLon = 0;
      g.velLat = 0;
      if (callbacks.onAutoSpinChange) callbacks.onAutoSpinChange(false);
    }

    function flyToPreset(preset) {
      if (preset === "hel") {
        flyToLatLon(48, 28, 1.08);
      } else if (preset === "asia") {
        flyToLatLon(46, 92, 1.18);
      } else if (preset === "atlantic") {
        flyToLatLon(49, -38, 1.18);
      } else if (preset === "europe") {
        flyToLatLon(54, 15, 1.88);
      }
    }

    function flyToRoute(routeCode) {
      const ll = ROUTE_COORDS[routeCode];
      if (!ll) return;
      const midLat = (HEL_GEO.lat + ll[0]) * 0.5;
      let dLon = ll[1] - HEL_GEO.lon;
      if (dLon > 180) dLon -= 360;
      if (dLon < -180) dLon += 360;
      const midLon = HEL_GEO.lon + dLon * 0.45;
      const isShort = Math.abs(dLon) < 25 && Math.abs(HEL_GEO.lat - ll[0]) < 15;
      flyToLatLon(midLat, midLon, isShort ? 1.85 : 1.2);
    }

    function zoomBy(delta) {
      g.targetZoom = Math.max(0.82, Math.min(2.35, g.targetZoom + delta));
    }

    function toggleAutoSpin() {
      g.autoSpin = !g.autoSpin;
      if (g.autoSpin) {
        g.targetLon = null;
        g.targetLat = null;
      }
      if (callbacks.onAutoSpinChange) callbacks.onAutoSpinChange(g.autoSpin);
      return g.autoSpin;
    }

    // Pointer Events
    canvas.addEventListener("pointerdown", (e) => {
      g.dragging = true;
      g.dragDist = 0;
      g.lastX = e.clientX;
      g.lastY = e.clientY;
      g.targetLon = null;
      g.targetLat = null;
      g.velLon = 0;
      g.velLat = 0;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      g.mouseX = e.clientX - rect.left;
      g.mouseY = e.clientY - rect.top;
      if (g.dragging) {
        const dx = e.clientX - g.lastX;
        const dy = e.clientY - g.lastY;
        g.dragDist += Math.hypot(dx, dy);
        const sens = 0.0062 / Math.max(0.75, g.zoom * 0.85);
        g.rotLon += dx * sens;
        g.rotLat = Math.max(-1.12, Math.min(1.15, g.rotLat + dy * sens));
        g.velLon = dx * sens * 0.35;
        g.velLat = dy * sens * 0.35;
        g.lastX = e.clientX;
        g.lastY = e.clientY;
        if (g.dragDist > 4 && g.autoSpin) {
          g.autoSpin = false;
          if (callbacks.onAutoSpinChange) callbacks.onAutoSpinChange(false);
        }
      }
    });

    canvas.addEventListener("pointerup", (e) => {
      if (g.dragging && g.dragDist < 6) {
        // Click hit-test against projected destination nodes
        let best = null;
        let bestD = 18;
        for (const n of g.projectedNodes) {
          if (n.z < -0.05) continue;
          const d = Math.hypot(n.sx - g.mouseX, n.sy - g.mouseY);
          if (d < bestD) {
            bestD = d;
            best = n;
          }
        }
        if (best && callbacks.onSelectRoute) {
          callbacks.onSelectRoute(best.route.route_code);
        }
      }
      g.dragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch (_e) {}
    });

    canvas.addEventListener("pointerleave", () => {
      g.mouseX = -999;
      g.mouseY = -999;
      g.hoverRoute = null;
      g.hoverHel = false;
    });

    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const step = e.deltaY < 0 ? 0.14 : -0.14;
        zoomBy(step);
      },
      { passive: false }
    );

    function draw(now) {
      if (g.destroyed) return;
      requestAnimationFrame(draw);
      if (!isVisible(canvas)) {
        g.lastTime = now;
        return;
      }

      const dt = Math.min(0.05, (now - g.lastTime) / 1000);
      g.lastTime = now;
      g.phase = (g.phase + dt * 0.32) % 1;

      // Smooth camera motion
      if (g.targetLon !== null && g.targetLat !== null) {
        let diff = g.targetLon - g.rotLon;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        g.rotLon += diff * Math.min(1, dt * 6.5);
        g.rotLat += (g.targetLat - g.rotLat) * Math.min(1, dt * 6.5);
        if (Math.abs(diff) < 0.002 && Math.abs(g.targetLat - g.rotLat) < 0.002) {
          g.targetLon = null;
          g.targetLat = null;
        }
      } else if (!g.dragging) {
        if (g.autoSpin && !g.hoverRoute) {
          g.rotLon -= dt * 0.11;
        } else {
          g.rotLon += g.velLon;
          g.rotLat = Math.max(-1.12, Math.min(1.15, g.rotLat + g.velLat));
          g.velLon *= 0.92;
          g.velLat *= 0.92;
        }
      }
      g.zoom += (g.targetZoom - g.zoom) * Math.min(1, dt * 8);

      const { ctx, w, h } = syncCanvasSize(canvas);
      const p = pal();
      const dark = Boolean(p.dark);

      // Background subtle instrument plate
      ctx.fillStyle = dark ? "#0c0f16" : "#f5f7fa";
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural backdrop grid
      ctx.strokeStyle = dark ? "rgba(255,255,255,0.025)" : "rgba(22,51,122,0.035)";
      ctx.lineWidth = 1;
      for (let gx = 48; gx < w; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 48; gy < h; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const cx = w * 0.5;
      const cy = h * 0.51;
      const baseR = Math.min(w, h) * 0.42;
      const R = baseR * g.zoom;

      // Outer atmospheric rim halo
      const halo = ctx.createRadialGradient(cx, cy, R * 0.94, cx, cy, R * 1.15);
      if (dark) {
        halo.addColorStop(0, "rgba(108,155,255,0.16)");
        halo.addColorStop(0.55, "rgba(108,155,255,0.04)");
        halo.addColorStop(1, "rgba(108,155,255,0)");
      } else {
        halo.addColorStop(0, "rgba(22,51,122,0.10)");
        halo.addColorStop(0.6, "rgba(22,51,122,0.02)");
        halo.addColorStop(1, "rgba(22,51,122,0)");
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Globe sphere base with 3D directional lighting
      const sphereGrad = ctx.createRadialGradient(cx - R * 0.32, cy - R * 0.34, R * 0.08, cx, cy, R);
      if (dark) {
        sphereGrad.addColorStop(0, "#192234");
        sphereGrad.addColorStop(0.62, "#101623");
        sphereGrad.addColorStop(1, "#080b12");
      } else {
        sphereGrad.addColorStop(0, "#ffffff");
        sphereGrad.addColorStop(0.58, "#e9eff7");
        sphereGrad.addColorStop(1, "#cdd9e9");
      }
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = sphereGrad;
      ctx.fill();
      ctx.clip();

      // Graticule grid on visible hemisphere
      ctx.strokeStyle = dark ? "rgba(148,163,184,0.10)" : "rgba(22,51,122,0.08)";
      ctx.lineWidth = 0.8;
      for (const line of gratLines) {
        let drawing = false;
        ctx.beginPath();
        for (const v of line) {
          const rv = rotateGlobePt(v, g.rotLon, g.rotLat);
          if (rv[2] > -0.02) {
            const sx = cx + rv[0] * R;
            const sy = cy - rv[1] * R;
            if (!drawing) {
              ctx.moveTo(sx, sy);
              drawing = true;
            } else {
              ctx.lineTo(sx, sy);
            }
          } else {
            drawing = false;
          }
        }
        ctx.stroke();
      }

      // Continents projected onto visible hemisphere (limb-clamped cleanly)
      ctx.fillStyle = dark ? "#1f2a3e" : "#cfd9e7";
      ctx.strokeStyle = dark ? "#334666" : "#9db0c9";
      ctx.lineWidth = 1;
      for (const poly of polyVecs) {
        let anyFront = false;
        const pts = [];
        for (const v of poly) {
          const rv = rotateGlobePt(v, g.rotLon, g.rotLat);
          if (rv[2] > 0) anyFront = true;
          let px = rv[0], py = rv[1];
          if (rv[2] < 0) {
            const mag = Math.hypot(px, py) || 1;
            px /= mag;
            py /= mag;
          }
          pts.push([cx + px * R, cy - py * R]);
        }
        if (!anyFront) continue;
        ctx.beginPath();
        pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Crisp sphere border rim
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = dark ? "rgba(108,155,255,0.28)" : "rgba(22,51,122,0.22)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Corridor color helper
      const corrColor = (c) => (c === "Asia" ? p.signal : c === "North Atlantic" ? p.accent : p.teal);

      // Project HEL Hub
      const helRot = rotateGlobePt(helVec, g.rotLon, g.rotLat);
      g.helProj = { sx: cx + helRot[0] * R, sy: cy - helRot[1] * R, z: helRot[2] };

      // Project all route nodes & check hover
      g.projectedNodes = g.routes.map((r) => {
        const rv = rotateGlobePt(r.vec, g.rotLon, g.rotLat);
        return { route: r, sx: cx + rv[0] * R, sy: cy - rv[1] * R, z: rv[2] };
      });

      g.hoverRoute = null;
      g.hoverHel = false;
      let bestDist = 16;
      for (const n of g.projectedNodes) {
        if (n.z < -0.05) continue;
        const d = Math.hypot(n.sx - g.mouseX, n.sy - g.mouseY);
        if (d < bestDist) {
          bestDist = d;
          g.hoverRoute = n;
        }
      }
      if (!g.hoverRoute && g.helProj.z > -0.05 && Math.hypot(g.helProj.sx - g.mouseX, g.helProj.sy - g.mouseY) < 16) {
        g.hoverHel = true;
      }
      canvas.classList.toggle("is-pointer", Boolean(g.hoverRoute || g.hoverHel));

      // Draw 3D Great-Circle Flight Arcs & Animated Cargo Packets
      const hasSel = g.selectedRoute && g.selectedRoute !== "ALL";
      for (const r of g.routes) {
        const isSel = g.selectedRoute === r.route_code;
        const isHov = g.hoverRoute && g.hoverRoute.route.route_code === r.route_code;
        const col = corrColor(r.corridor);
        const alpha = isSel || isHov ? 0.96 : hasSel ? 0.18 : 0.56;
        const lw = isSel || isHov ? 2.8 : 1.1 + r.ratio * 1.9;

        // Draw arc segments where point is outside/in-front of globe horizon
        ctx.beginPath();
        let started = false;
        const rotPts = r.arcPts.map((pt) => {
          const rv = rotateGlobePt(pt, g.rotLon, g.rotLat);
          const radial2 = rv[0] * rv[0] + rv[1] * rv[1];
          const visible = rv[2] > -0.04 || radial2 > 0.995;
          return { sx: cx + rv[0] * R, sy: cy - rv[1] * R, z: rv[2], visible };
        });

        for (const pt of rotPts) {
          if (pt.visible) {
            if (!started) {
              ctx.moveTo(pt.sx, pt.sy);
              started = true;
            } else {
              ctx.lineTo(pt.sx, pt.sy);
            }
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = hexToRgba(col, alpha);
        ctx.lineWidth = lw;
        ctx.lineCap = "round";
        ctx.stroke();

        // Animated 60fps cargo pulses flying along the 3D great-circle arc
        if (!hasSel || isSel || isHov) {
          const nPts = rotPts.length - 1;
          for (let pk = 0; pk < r.packetCount; pk++) {
            const t = (g.phase + r.seedOffset + pk / r.packetCount) % 1;
            const fIdx = t * nPts;
            const i0 = Math.floor(fIdx);
            const i1 = Math.min(nPts, i0 + 1);
            const frac = fIdx - i0;
            const p0 = rotPts[i0];
            const p1 = rotPts[i1];
            if (!p0 || !p1 || (!p0.visible && !p1.visible)) continue;
            const px = p0.sx + (p1.sx - p0.sx) * frac;
            const py = p0.sy + (p1.sy - p0.sy) * frac;

            // Glowing cargo packet + crisp core
            ctx.beginPath();
            ctx.arc(px, py, isSel || isHov ? 5.2 : 3.8, 0, Math.PI * 2);
            ctx.fillStyle = hexToRgba(col, dark ? 0.34 : 0.28);
            ctx.fill();

            ctx.beginPath();
            ctx.arc(px, py, isSel || isHov ? 2.6 : 2.0, 0, Math.PI * 2);
            ctx.fillStyle = dark ? "#ffffff" : col;
            ctx.fill();
          }
        }
      }

      // Draw destination hubs depth-sorted back-to-front
      const sortedNodes = g.projectedNodes.slice().sort((a, b) => a.z - b.z);
      for (const n of sortedNodes) {
        if (n.z < -0.04) continue;
        const r = n.route;
        const col = corrColor(r.corridor);
        const isSel = g.selectedRoute === r.route_code;
        const isHov = g.hoverRoute && g.hoverRoute.route.route_code === r.route_code;
        const fade = Math.min(1, (n.z + 0.08) * 3.5);
        const dotR = (isSel || isHov ? 5.8 : 3.2 + r.ratio * 2.8) * (0.85 + 0.15 * Math.max(0, n.z));

        if (isSel || isHov) {
          const pulseR = dotR + 3 + ((now * 0.012) % 7);
          ctx.beginPath();
          ctx.arc(n.sx, n.sy, pulseR, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(col, Math.max(0, 0.7 - ((now * 0.012) % 7) / 10));
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(n.sx, n.sy, dotR, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(col, fade);
        ctx.fill();
        ctx.strokeStyle = p.strokeOnFill || "#ffffff";
        ctx.lineWidth = isSel || isHov ? 2 : 1.3;
        ctx.stroke();

        // Crisp IATA code label (prevent clutter when zoomed out on dense Europe cluster)
        const showLabel =
          isSel ||
          isHov ||
          r.corridor !== "Europe" ||
          g.zoom >= 1.32 ||
          ["HEL-FRA", "HEL-LHR", "HEL-ARN", "HEL-WAW"].includes(r.route_code);
        if (showLabel && n.z > 0.08) {
          const iata = r.route_code.split("-")[1] || r.route_code;
          ctx.font = `600 9.5px ${p.fontMono}`;
          ctx.textAlign = n.sx < cx ? "right" : "left";
          ctx.textBaseline = "middle";
          const lx = n.sx + (n.sx < cx ? -(dotR + 4) : dotR + 4);
          const ly = n.sy;
          ctx.lineWidth = 3;
          ctx.strokeStyle = dark ? "rgba(12,15,22,0.88)" : "rgba(245,247,250,0.92)";
          ctx.strokeText(iata, lx, ly);
          ctx.fillStyle = isSel || isHov ? col : p.mapLabel || p.ink;
          ctx.fillText(iata, lx, ly);
        }
      }

      // Draw Helsinki-Vantaa (HEL) Primary Origin Beacon
      if (g.helProj && g.helProj.z > -0.05) {
        const hx = g.helProj.sx, hy = g.helProj.sy;
        const pRing = 7 + ((now * 0.01) % 10);
        ctx.beginPath();
        ctx.arc(hx, hy, pRing, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(p.signal, Math.max(0, 0.72 - ((now * 0.01) % 10) / 14));
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(hx, hy, 5.8, 0, Math.PI * 2);
        ctx.fillStyle = p.helFill;
        ctx.fill();
        ctx.strokeStyle = p.strokeOnFill || "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();

        roundRectPath(ctx, hx - 18, hy - 24, 36, 15, 3.5);
        ctx.fillStyle = p.helFill;
        ctx.fill();
        ctx.font = `600 9px ${p.fontMono}`;
        ctx.fillStyle = p.helText;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("HEL", hx, hy - 16.5);
      }

      // Subtle telemetry HUD watermark (bottom-left)
      ctx.font = `500 10px ${p.fontMono}`;
      ctx.fillStyle = p.inkMuted;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      const lonDeg = (((-g.rotLon / DEG) % 360) + 540) % 360 - 180;
      const latDeg = g.rotLat / DEG;
      ctx.fillText(
        `3D EARTH · LAT ${latDeg.toFixed(1)}°  LON ${lonDeg.toFixed(1)}°  ZOOM ${g.zoom.toFixed(2)}×  ·  DRAG ORBIT · SCROLL ZOOM · CLICK HUB`,
        14,
        h - 10
      );

      // In-Canvas Tooltip on hover
      if (g.hoverRoute) {
        const r = g.hoverRoute.route;
        const revM = r.revenue_eur >= 1e6 ? `€${(r.revenue_eur / 1e6).toFixed(1)}M` : `€${Math.round(r.revenue_eur / 1e3)}K`;
        drawCanvasTooltip(
          ctx,
          g.hoverRoute.sx,
          g.hoverRoute.sy,
          w,
          h,
          `${r.route_code} · ${r.dest_city} (${r.corridor})`,
          [
            { text: `Cargo: ${Math.round(r.tons).toLocaleString("en-US")} t · ${r.shipments.toLocaleString("en-US")} flights`, color: "#ffffff" },
            { text: `Revenue: ${revM} · Load Factor ${r.avg_load_factor_pct}%`, color: "#fdba74" },
            { text: `On-Time SLA: ${r.sla_pct}%`, color: "#6ee7b7" },
            { text: "Click hub to cross-filter 50,000 SQL rows", color: "#93c5fd" },
          ],
          p
        );
      } else if (g.hoverHel) {
        drawCanvasTooltip(
          ctx,
          g.helProj.sx,
          g.helProj.sy,
          w,
          h,
          "EFHK · Helsinki-Vantaa (HEL) Primary Hub",
          [
            { text: "60.3172° N, 24.9633° E · COOL Nordic Cargo Hub", color: "#ffffff" },
            { text: `Active Corridors: ${g.routes.length} global & RFS routes`, color: "#93c5fd" },
            { text: "Click any destination hub to filter ledger", color: "#6ee7b7" },
          ],
          p
        );
      }
    }

    requestAnimationFrame(draw);

    return {
      setData,
      flyToPreset,
      flyToRoute,
      zoomBy,
      toggleAutoSpin,
      isAutoSpin: () => g.autoSpin,
      destroy() {
        g.destroyed = true;
      },
    };
  }

  /* ============================================================================
   * 2. INTERACTIVE 3D ISO 31000 RISK VaR TOWER LANDSCAPE
   * ============================================================================ */

  function createRiskLandscape3D(container, callbacks = {}) {
    container.innerHTML = "";
    const canvas = document.createElement("canvas");
    canvas.className = "viz3d-canvas viz3d-canvas-md";
    canvas.setAttribute("aria-label", "Interactive 3D ISO 31000 Risk Value-at-Risk Tower Landscape");
    container.appendChild(canvas);

    const st = {
      yaw: -0.66,
      pitch: 0.56,
      zoom: 1.0,
      dragging: false,
      dragDist: 0,
      lastX: 0,
      lastY: 0,
      mouseX: -999,
      mouseY: -999,
      risks: [],
      mode: "residual", // "residual" | "inherent"
      animH: {}, // smooth morph heights by risk_code
      animGhostH: {},
      hoverRisk: null,
      hitBoxes: [],
      destroyed: false,
      lastTime: performance.now(),
    };

    function setData(risks, mode = "residual") {
      st.risks = risks || [];
      st.mode = mode;
    }

    function project3D(x, y, z, cx, cy, scale) {
      // Rotate around Y (yaw), then X (pitch)
      const cyw = Math.cos(st.yaw), syw = Math.sin(st.yaw);
      const x1 = x * cyw - z * syw;
      const z1 = x * syw + z * cyw;
      const cp = Math.cos(st.pitch), sp = Math.sin(st.pitch);
      const y2 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;
      const persp = 9.5 / (9.5 - z2);
      return { sx: cx + x1 * scale * persp, sy: cy - y2 * scale * persp, depth: z2 };
    }

    function sevColor(score, p) {
      if (score >= 20) return p.red;
      if (score >= 15) return p.signal;
      if (score >= 8) return p.amber;
      return p.green;
    }

    function fmtEurM(v) {
      const n = Number(v || 0);
      return Math.abs(n) >= 1e6 ? `€${(n / 1e6).toFixed(1)}M` : `€${Math.round(n / 1e3)}K`;
    }

    canvas.addEventListener("pointerdown", (e) => {
      st.dragging = true;
      st.dragDist = 0;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      st.mouseX = e.clientX - rect.left;
      st.mouseY = e.clientY - rect.top;
      if (st.dragging) {
        const dx = e.clientX - st.lastX;
        const dy = e.clientY - st.lastY;
        st.dragDist += Math.hypot(dx, dy);
        st.yaw += dx * 0.009;
        st.pitch = Math.max(0.22, Math.min(1.18, st.pitch + dy * 0.008));
        st.lastX = e.clientX;
        st.lastY = e.clientY;
      }
    });

    canvas.addEventListener("pointerup", (e) => {
      if (st.dragging && st.dragDist < 6 && st.hoverRisk && callbacks.onSelectCategory) {
        callbacks.onSelectCategory(st.hoverRisk.risk.category);
      }
      st.dragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch (_e) {}
    });

    canvas.addEventListener("pointerleave", () => {
      st.mouseX = -999;
      st.mouseY = -999;
      st.hoverRisk = null;
    });

    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        st.zoom = Math.max(0.76, Math.min(1.55, st.zoom + (e.deltaY < 0 ? 0.08 : -0.08)));
      },
      { passive: false }
    );

    function drawBox(ctx, cx, cy, scale, x0, z0, hw, hVal, color, alpha, wireframeOnly) {
      const y0 = 0;
      const y1 = Math.max(0.06, hVal);
      const c = [
        project3D(x0 - hw, y0, z0 - hw, cx, cy, scale),
        project3D(x0 + hw, y0, z0 - hw, cx, cy, scale),
        project3D(x0 + hw, y0, z0 + hw, cx, cy, scale),
        project3D(x0 - hw, y0, z0 + hw, cx, cy, scale),
        project3D(x0 - hw, y1, z0 - hw, cx, cy, scale),
        project3D(x0 + hw, y1, z0 - hw, cx, cy, scale),
        project3D(x0 + hw, y1, z0 + hw, cx, cy, scale),
        project3D(x0 - hw, y1, z0 + hw, cx, cy, scale),
      ];

      if (wireframeOnly) {
        ctx.save();
        ctx.strokeStyle = hexToRgba(color, 0.42);
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        const edges = [
          [4, 5], [5, 6], [6, 7], [7, 4],
          [0, 4], [1, 5], [2, 6], [3, 7],
        ];
        ctx.beginPath();
        edges.forEach(([a, b]) => {
          ctx.moveTo(c[a].sx, c[a].sy);
          ctx.lineTo(c[b].sx, c[b].sy);
        });
        ctx.stroke();
        ctx.restore();
        return c;
      }

      const faces = [
        { pts: [0, 1, 5, 4], shade: 0.78 },
        { pts: [1, 2, 6, 5], shade: 0.92 },
        { pts: [2, 3, 7, 6], shade: 0.72 },
        { pts: [3, 0, 4, 7], shade: 0.86 },
        { pts: [4, 5, 6, 7], shade: 1.12 }, // top cap
      ];
      faces.forEach((f) => {
        f.depth = f.pts.reduce((acc, idx) => acc + c[idx].depth, 0) / 4;
      });
      faces.sort((a, b) => a.depth - b.depth);

      for (const f of faces) {
        ctx.beginPath();
        f.pts.forEach((idx, i) => (i === 0 ? ctx.moveTo(c[idx].sx, c[idx].sy) : ctx.lineTo(c[idx].sx, c[idx].sy)));
        ctx.closePath();
        ctx.fillStyle = alpha < 0.99 ? hexToRgba(color, alpha) : shadeHex(color, f.shade);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      return c;
    }

    function draw(now) {
      if (st.destroyed) return;
      requestAnimationFrame(draw);
      if (!isVisible(canvas)) {
        st.lastTime = now;
        return;
      }

      const dt = Math.min(0.05, (now - st.lastTime) / 1000);
      st.lastTime = now;
      const { ctx, w, h } = syncCanvasSize(canvas);
      const p = pal();
      const dark = Boolean(p.dark);
      const isInh = st.mode === "inherent";

      ctx.fillStyle = dark ? "#12161f" : "#fafaf8";
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.55;
      const scale = Math.min(w, h) * 0.14 * st.zoom;

      // Draw 5x5 ISO 31000 Floor Tiles
      for (let l = 1; l <= 5; l++) {
        for (let imp = 1; imp <= 5; imp++) {
          const x0 = imp - 3.5;
          const z0 = 2.5 - l;
          const tl = project3D(x0, 0, z0, cx, cy, scale);
          const tr = project3D(x0 + 1, 0, z0, cx, cy, scale);
          const br = project3D(x0 + 1, 0, z0 + 1, cx, cy, scale);
          const bl = project3D(x0, 0, z0 + 1, cx, cy, scale);
          const col = sevColor(l * imp, p);

          ctx.beginPath();
          ctx.moveTo(tl.sx, tl.sy);
          ctx.lineTo(tr.sx, tr.sy);
          ctx.lineTo(br.sx, br.sy);
          ctx.lineTo(bl.sx, bl.sy);
          ctx.closePath();
          ctx.fillStyle = hexToRgba(col, dark ? 0.16 : 0.11);
          ctx.fill();
          ctx.strokeStyle = hexToRgba(col, dark ? 0.34 : 0.28);
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
      }

      // 3D Floor Axis Labels
      ctx.font = `600 9px ${p.fontMono}`;
      ctx.fillStyle = p.axis;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 1; i <= 5; i++) {
        const pt = project3D(i - 3, 0, 2.92, cx, cy, scale);
        ctx.fillText(`I${i}`, pt.sx, pt.sy);
      }
      for (let l = 1; l <= 5; l++) {
        const pt = project3D(-2.95, 0, 3 - l, cx, cy, scale);
        ctx.fillText(`L${l}`, pt.sx, pt.sy);
      }
      const axImp = project3D(0, 0, 3.45, cx, cy, scale);
      ctx.fillText("IMPACT SEVERITY →", axImp.sx, axImp.sy);

      // Group risks sharing a cell and compute target tower heights
      const maxEur = Math.max(...st.risks.map((r) => Number(r.financial_exposure_eur || 0)), 1);
      const cellMap = {};
      st.risks.forEach((r) => {
        const l = isInh ? r.inherent_likelihood : r.residual_likelihood;
        const imp = isInh ? r.inherent_impact : r.residual_impact;
        const key = `${l}-${imp}`;
        (cellMap[key] = cellMap[key] || []).push({ r, l, imp });
      });

      const towers = [];
      Object.values(cellMap).forEach((grp) => {
        grp.forEach((entry, k) => {
          const r = entry.r;
          let ox = 0, oz = 0;
          if (grp.length === 2) {
            ox = k === 0 ? -0.22 : 0.22;
          } else if (grp.length >= 3) {
            const ang = (k / grp.length) * Math.PI * 2;
            ox = Math.cos(ang) * 0.24;
            oz = Math.sin(ang) * 0.24;
          }
          const x = entry.imp - 3 + ox;
          const z = 3 - entry.l + oz;
          const activeEur = isInh ? r.financial_exposure_eur : r.residual_exposure_eur;
          const targetH = 0.28 + (activeEur / maxEur) * 2.55;
          const targetGhost = 0.28 + (r.financial_exposure_eur / maxEur) * 2.55;

          const prevH = st.animH[r.risk_code] ?? 0.1;
          const prevG = st.animGhostH[r.risk_code] ?? targetGhost;
          const curH = prevH + (targetH - prevH) * Math.min(1, dt * 7.5);
          const curG = prevG + (targetGhost - prevG) * Math.min(1, dt * 7.5);
          st.animH[r.risk_code] = curH;
          st.animGhostH[r.risk_code] = curG;

          const centerProj = project3D(x, curH * 0.5, z, cx, cy, scale);
          towers.push({ r, x, z, curH, curG, l: entry.l, imp: entry.imp, depth: centerProj.depth });
        });
      });

      // Painter's algorithm back-to-front
      towers.sort((a, b) => a.depth - b.depth);
      st.hitBoxes = [];

      for (const tw of towers) {
        const r = tw.r;
        const col = sevColor(tw.l * tw.imp, p);
        const isHov = st.hoverRisk && st.hoverRisk.risk.risk_code === r.risk_code;
        const hw = isHov ? 0.22 : 0.18;

        // Wireframe Inherent Exposure ghost above Residual tower
        if (!isInh && tw.curG > tw.curH + 0.08) {
          drawBox(ctx, cx, cy, scale, tw.x, tw.z, hw, tw.curG, col, 0.35, true);
        }

        const corners = drawBox(ctx, cx, cy, scale, tw.x, tw.z, hw, tw.curH, col, isHov ? 0.99 : 0.94, false);
        const topCenter = project3D(tw.x, tw.curH + 0.16, tw.z, cx, cy, scale);
        const baseCenter = project3D(tw.x, 0, tw.z, cx, cy, scale);

        // Stressed pulsing beacon or Mitigated emerald ring
        if (!isInh && r.stressed) {
          const pr = 5 + ((now * 0.014) % 9);
          ctx.beginPath();
          ctx.arc(topCenter.sx, topCenter.sy + 4, pr, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(p.red, Math.max(0, 0.78 - ((now * 0.014) % 9) / 11));
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else if (!isInh && r.mitigated) {
          ctx.beginPath();
          ctx.arc(topCenter.sx, topCenter.sy + 4, 9, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(p.green, 0.85);
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }

        // Crisp tower label (R1..R8)
        const shortCode = r.risk_code.replace(/^RSK-0*/, "R");
        ctx.font = `600 9.5px ${p.fontMono}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillStyle = isHov ? col : p.ink;
        ctx.fillText(shortCode, topCenter.sx, topCenter.sy - 2);

        const minX = Math.min(...corners.map((c) => c.sx)) - 4;
        const maxX = Math.max(...corners.map((c) => c.sx)) + 4;
        const minY = Math.min(...corners.map((c) => c.sy)) - 12;
        const maxY = Math.max(...corners.map((c) => c.sy)) + 4;
        st.hitBoxes.push({ risk: r, minX, maxX, minY, maxY, sx: topCenter.sx, sy: (topCenter.sy + baseCenter.sy) * 0.5 });
      }

      // Hover hit-test front-to-back
      st.hoverRisk = null;
      for (let i = st.hitBoxes.length - 1; i >= 0; i--) {
        const hb = st.hitBoxes[i];
        if (st.mouseX >= hb.minX && st.mouseX <= hb.maxX && st.mouseY >= hb.minY && st.mouseY <= hb.maxY) {
          st.hoverRisk = hb;
          break;
        }
      }
      canvas.classList.toggle("is-pointer", Boolean(st.hoverRisk));

      // Legend & drag hint (centered, concise so never clipped at narrow widths)
      ctx.font = `500 8.8px ${p.fontMono}`;
      ctx.fillStyle = p.inkMuted;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(
        isInh
          ? "3D INHERENT VaR TOWERS · DRAG ORBIT · CLICK TOWER TO FILTER"
          : "3D VaR TOWERS (WIREFRAME = INHERENT) · DRAG ORBIT · CLICK TO FILTER",
        w * 0.5,
        h - 8
      );

      if (st.hoverRisk) {
        const r = st.hoverRisk.risk;
        const tag = r.stressed ? " [STRESSED]" : r.mitigated ? " [MITIGATED]" : "";
        drawCanvasTooltip(
          ctx,
          st.hoverRisk.sx,
          st.hoverRisk.sy,
          w,
          h,
          `${r.risk_code} · ${r.title.slice(0, 30)}${r.title.length > 30 ? "…" : ""}${tag}`,
          [
            { text: `Score: ${r.inherent_score}/25 → ${r.residual_score}/25 (${r.residual_severity})`, color: "#fca5a5" },
            { text: `VaR: ${fmtEurM(r.financial_exposure_eur)} → ${fmtEurM(r.residual_exposure_eur)}`, color: "#fdba74" },
            { text: `Owner: ${r.owner} · Control ${r.mitigation_progress_pct}%`, color: "#6ee7b7" },
            { text: `Click 3D tower to filter (${r.category})`, color: "#93c5fd" },
          ],
          p
        );
      }
    }

    requestAnimationFrame(draw);

    return {
      setData,
      resetView() {
        st.yaw = -0.66;
        st.pitch = 0.56;
        st.zoom = 1.0;
      },
      destroy() {
        st.destroyed = true;
      },
    };
  }

  /* ============================================================================
   * 3. INTERACTIVE 3D 18-ROUTE ML STRATEGY CUBE (CAGR x YIELD x CO2e)
   * ============================================================================ */

  function createStrategySpace3D(container, callbacks = {}) {
    container.innerHTML = "";
    const canvas = document.createElement("canvas");
    canvas.className = "viz3d-canvas viz3d-canvas-sm";
    canvas.setAttribute("aria-label", "Interactive 3D 18-Route ML Strategy Cube");
    container.appendChild(canvas);

    const st = {
      yaw: -0.58,
      pitch: 0.42,
      zoom: 1.0,
      autoSpin: !REDUCED_MOTION,
      dragging: false,
      dragDist: 0,
      lastX: 0,
      lastY: 0,
      mouseX: -999,
      mouseY: -999,
      routes: [],
      animPos: {},
      hoverNode: null,
      projected: [],
      destroyed: false,
      lastTime: performance.now(),
    };

    function setData(routes) {
      st.routes = routes || [];
    }

    function project3D(x, y, z, cx, cy, scale) {
      const cyw = Math.cos(st.yaw), syw = Math.sin(st.yaw);
      const x1 = x * cyw - z * syw;
      const z1 = x * syw + z * cyw;
      const cp = Math.cos(st.pitch), sp = Math.sin(st.pitch);
      const y2 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;
      const persp = 8.5 / (8.5 - z2);
      return { sx: cx + x1 * scale * persp, sy: cy - y2 * scale * persp, depth: z2, persp };
    }

    function qColor(q, p) {
      if (q === "SCALE UP") return p.accent;
      if (q === "ELECTRIFY RFS") return p.green;
      if (q === "PROTECT & HEDGE") return p.signal;
      return p.slate;
    }

    canvas.addEventListener("pointerdown", (e) => {
      st.dragging = true;
      st.dragDist = 0;
      st.autoSpin = false;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      st.mouseX = e.clientX - rect.left;
      st.mouseY = e.clientY - rect.top;
      if (st.dragging) {
        const dx = e.clientX - st.lastX;
        const dy = e.clientY - st.lastY;
        st.dragDist += Math.hypot(dx, dy);
        st.yaw += dx * 0.009;
        st.pitch = Math.max(0.14, Math.min(1.15, st.pitch + dy * 0.008));
        st.lastX = e.clientX;
        st.lastY = e.clientY;
      }
    });

    canvas.addEventListener("pointerup", (e) => {
      if (st.dragging && st.dragDist < 6 && st.hoverNode && callbacks.onSelectRoute) {
        callbacks.onSelectRoute(st.hoverNode.route);
      }
      st.dragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch (_e) {}
    });

    canvas.addEventListener("pointerleave", () => {
      st.mouseX = -999;
      st.mouseY = -999;
      st.hoverNode = null;
    });

    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        st.zoom = Math.max(0.75, Math.min(1.6, st.zoom + (e.deltaY < 0 ? 0.08 : -0.08)));
      },
      { passive: false }
    );

    function draw(now) {
      if (st.destroyed) return;
      requestAnimationFrame(draw);
      if (!isVisible(canvas)) {
        st.lastTime = now;
        return;
      }

      const dt = Math.min(0.05, (now - st.lastTime) / 1000);
      st.lastTime = now;
      if (st.autoSpin && !st.dragging && !st.hoverNode) {
        st.yaw += dt * 0.14;
      }

      const { ctx, w, h } = syncCanvasSize(canvas);
      const p = pal();
      const dark = Boolean(p.dark);

      ctx.fillStyle = dark ? "#12161f" : "#fafaf8";
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.54;
      const scale = Math.min(w, h) * 0.25 * st.zoom;
      const B = 1.15;

      // 3D Wireframe Floor Grid (y = -B * 0.72)
      const fy = -B * 0.72;
      ctx.strokeStyle = dark ? "rgba(148,163,184,0.16)" : "rgba(22,51,122,0.12)";
      ctx.lineWidth = 0.9;
      for (let i = -2; i <= 2; i++) {
        const v = (i / 2) * B;
        const a = project3D(v, fy, -B, cx, cy, scale);
        const b = project3D(v, fy, B, cx, cy, scale);
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();

        const c = project3D(-B, fy, v, cx, cy, scale);
        const d = project3D(B, fy, v, cx, cy, scale);
        ctx.beginPath();
        ctx.moveTo(c.sx, c.sy);
        ctx.lineTo(d.sx, d.sy);
        ctx.stroke();
      }

      // Vertical Cube Back Pillars
      const topY = B * 0.88;
      ctx.strokeStyle = dark ? "rgba(148,163,184,0.14)" : "rgba(22,51,122,0.10)";
      [
        [-B, -B],
        [B, -B],
        [B, B],
        [-B, B],
      ].forEach(([px, pz]) => {
        const btm = project3D(px, fy, pz, cx, cy, scale);
        const top = project3D(px, topY, pz, cx, cy, scale);
        ctx.beginPath();
        ctx.moveTo(btm.sx, btm.sy);
        ctx.lineTo(top.sx, top.sy);
        ctx.stroke();
      });

      // Axis Titles
      ctx.font = `600 9px ${p.fontMono}`;
      ctx.fillStyle = p.axis;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const axX = project3D(0, fy, B + 0.34, cx, cy, scale);
      const axZ = project3D(-B - 0.34, fy, 0, cx, cy, scale);
      const axY = project3D(-B - 0.14, topY + 0.18, -B, cx, cy, scale);
      ctx.fillText("CAGR GROWTH % →", axX.sx, axX.sy);
      ctx.fillText("← CO₂e INTENSITY", axZ.sx, axZ.sy);
      ctx.fillText("↑ YIELD €/t", axY.sx, axY.sy);

      if (!st.routes.length) return;

      const xs = st.routes.map((r) => r.predicted_cagr_pct);
      const ys = st.routes.map((r) => r.yield_eur_per_ton);
      const zs = st.routes.map((r) => r.co2_kg_per_ton);
      const minX = Math.min(...xs, -4), maxX = Math.max(...xs, 8);
      const minY = Math.min(...ys, 1500), maxY = Math.max(...ys, 4200);
      const minZ = Math.min(...zs, 100), maxZ = Math.max(...zs, 4500);
      const maxRev = Math.max(...st.routes.map((r) => r.annual_revenue_m), 1);

      const nodes = st.routes.map((r) => {
        const tx = ((r.predicted_cagr_pct - minX) / Math.max(0.1, maxX - minX) * 2 - 1) * (B * 0.9);
        const ty = fy + 0.12 + ((r.yield_eur_per_ton - minY) / Math.max(1, maxY - minY)) * (topY - fy - 0.2);
        const tz = ((r.co2_kg_per_ton - minZ) / Math.max(1, maxZ - minZ) * 2 - 1) * (B * 0.9);

        const prev = st.animPos[r.route_code] || { x: tx, y: fy, z: tz };
        const sp = Math.min(1, dt * 7);
        const cur = {
          x: prev.x + (tx - prev.x) * sp,
          y: prev.y + (ty - prev.y) * sp,
          z: prev.z + (tz - prev.z) * sp,
        };
        st.animPos[r.route_code] = cur;

        const pt = project3D(cur.x, cur.y, cur.z, cx, cy, scale);
        const floor = project3D(cur.x, fy, cur.z, cx, cy, scale);
        const rad = (5.5 + Math.sqrt(r.annual_revenue_m / maxRev) * 8.5) * pt.persp;
        return { route: r, pt, floor, rad };
      });

      nodes.sort((a, b) => a.pt.depth - b.pt.depth);
      st.projected = nodes;

      // Hover hit test front-to-back
      st.hoverNode = null;
      for (let i = nodes.length - 1; i >= 0; i--) {
        const n = nodes[i];
        if (Math.hypot(n.pt.sx - st.mouseX, n.pt.sy - st.mouseY) <= n.rad + 5) {
          st.hoverNode = n;
          break;
        }
      }
      canvas.classList.toggle("is-pointer", Boolean(st.hoverNode));

      for (const n of nodes) {
        const r = n.route;
        const col = qColor(r.quadrant, p);
        const isHov = st.hoverNode && st.hoverNode.route.route_code === r.route_code;

        // Vertical drop-line to 3D floor + subtle floor shadow
        ctx.beginPath();
        ctx.moveTo(n.floor.sx, n.floor.sy);
        ctx.lineTo(n.pt.sx, n.pt.sy);
        ctx.strokeStyle = hexToRgba(col, isHov ? 0.72 : 0.28);
        ctx.lineWidth = isHov ? 1.5 : 0.9;
        ctx.setLineDash([2, 2]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.ellipse(n.floor.sx, n.floor.sy, n.rad * 0.55, n.rad * 0.28, 0, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(col, 0.22);
        ctx.fill();

        // 3D shaded sphere
        const sg = ctx.createRadialGradient(
          n.pt.sx - n.rad * 0.32,
          n.pt.sy - n.rad * 0.34,
          n.rad * 0.1,
          n.pt.sx,
          n.pt.sy,
          n.rad
        );
        sg.addColorStop(0, shadeHex(col, 1.38));
        sg.addColorStop(0.65, col);
        sg.addColorStop(1, shadeHex(col, 0.65));

        ctx.beginPath();
        ctx.arc(n.pt.sx, n.pt.sy, isHov ? n.rad + 2 : n.rad, 0, Math.PI * 2);
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.strokeStyle = isHov ? "#ffffff" : p.strokeOnFill || "#ffffff";
        ctx.lineWidth = isHov ? 2 : 1.1;
        ctx.stroke();

        // IATA code centered on sphere
        const iata = r.route_code.split("-")[1] || r.route_code;
        ctx.font = `600 7.8px ${p.fontMono}`;
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(iata, n.pt.sx, n.pt.sy + 0.5);
      }

      ctx.font = `500 8.8px ${p.fontMono}`;
      ctx.fillStyle = p.inkMuted;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("3D ROUTE SPACE · DRAG ORBIT · CLICK SPHERE TO SIMULATE", w * 0.5, h - 8);

      if (st.hoverNode) {
        const r = st.hoverNode.route;
        drawCanvasTooltip(
          ctx,
          st.hoverNode.pt.sx,
          st.hoverNode.pt.sy,
          w,
          h,
          `${r.route_code} · ${r.dest_city} [${r.quadrant}]`,
          [
            { text: `CAGR ${r.predicted_cagr_pct >= 0 ? "+" : ""}${r.predicted_cagr_pct}%/yr · Yield €${Math.round(r.yield_eur_per_ton).toLocaleString()}/t`, color: "#ffffff" },
            { text: `Annual Rev €${r.annual_revenue_m}M · CO₂ ${r.co2_kg_per_ton} kg/t`, color: "#fdba74" },
            { text: `Load ${r.avg_load_factor_pct}% · SLA ${r.sla_pct}%`, color: "#6ee7b7" },
            { text: "Click sphere to run Live 50K ML Inference ↓", color: "#93c5fd" },
          ],
          p
        );
      }
    }

    requestAnimationFrame(draw);

    return {
      setData,
      resetView() {
        st.yaw = -0.58;
        st.pitch = 0.42;
        st.zoom = 1.0;
        st.autoSpin = !REDUCED_MOTION;
      },
      destroy() {
        st.destroyed = true;
      },
    };
  }

  /* ============================================================================
   * 4. SMOOTH KPI NUMBER COUNT-UP ANIMATOR
   * ============================================================================ */

  const activeCounters = new WeakMap();

  function animateValue(el, targetNum, formatter, durationMs = 420) {
    if (!el) return;
    const end = Number(targetNum);
    if (!Number.isFinite(end) || REDUCED_MOTION) {
      el.textContent = formatter(end);
      el.dataset.animVal = String(end);
      return;
    }
    const start = Number.isFinite(Number(el.dataset.animVal)) ? Number(el.dataset.animVal) : end;
    if (Math.abs(end - start) < 1e-6) {
      el.textContent = formatter(end);
      el.dataset.animVal = String(end);
      return;
    }
    const prevRaf = activeCounters.get(el);
    if (prevRaf) cancelAnimationFrame(prevRaf);
    const t0 = performance.now();

    function step(now) {
      const p = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = start + (end - start) * eased;
      el.textContent = formatter(val);
      if (p < 1) {
        activeCounters.set(el, requestAnimationFrame(step));
      } else {
        el.textContent = formatter(end);
        el.dataset.animVal = String(end);
      }
    }
    activeCounters.set(el, requestAnimationFrame(step));
  }

  window.AeroPost3D = {
    createGlobe3D,
    createRiskLandscape3D,
    createStrategySpace3D,
    animateValue,
  };
})();
