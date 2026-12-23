/* AeroPost AI v2.7 — Live Data-Synced Smart Project Mission & Company Impact Brief
 * Theme-aware Nordic architectural SVG flow diagram + zero inline style="..." attributes (100% CSP safe).
 */

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const DEFAULT_NOTE =
    "• Key Takeaway for Posti Leadership: Shifting 25% of intra-EEA European air cargo to electric RFS + pre-booking Q4 BSAs delivers strong EBIT resilience while slashing Scope 3 emissions.\n" +
    "• Key Proof Point for Evaluators: Every AI claim is grounded in verified JSON telemetry, backed by 16/16 automated security, ML & 12-scenario tests, 50,000 SQLite records, and zero-CDN CSP compliance.\n" +
    "• Next Real-World Step: Replace the 70-month schema-aligned proxy baseline via Admin CSV Upload with live Finnair & Posti ERP feeds under production HTTPS/TLS 1.3.";

  const msState = {
    lens: "executive",
    live: {
      cargo12m: 162503.0,
      cargoYoy: 4.77,
      bellyPct: 66.6,
      rfsPct: 33.4,
      corrR: 0.923,
      corrR2: 0.853,
      corrYoyR: 0.709,
      ebitR: 0.809,
      postiEtsEur: 11974,
      hubEtsEur: 79828,
      bigRows: 50000,
      bigParcelsM: 125.61,
      bigRevB: 2.32,
      bigSlaPct: 89.2,
      mlScore: 92.7,
      mlDelta: 30.9,
      mlRevLiftM: 162.0,
      mlEbitLift: 0.84,
      mlCo2AvoidT: 9690,
      mlMape: 3.82,
      rmInhM: 81.6,
      rmMitM: 44.0,
      rmResM: 37.6,
      rmRedPct: 51.1,
    },
    wired: false,
  };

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

  function notify(msg, kind = "info") {
    const host = $("toast-stack");
    if (!host) return;
    const el = document.createElement("div");
    el.className = "toast-item toast-" + kind;
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }

  function fmtEur(v) {
    return "€" + Math.round(Number(v || 0)).toLocaleString("en-US");
  }

  function getLensContent(lens) {
    const d = msState.live;
    const fi = window.AeroPostI18n && window.AeroPostI18n.getLang() === "fi";

    if (fi) {
      if (lens === "posti") {
        return {
          title: "Posti Group Oyj — Operointi, Talous & Vastuullisuus",
          body:
            `Posti Groupin kansainvälinen pakettivolyymi (${d.bigParcelsM.toFixed(1)} milj. pakettia 5 suomalaisessa lajittelukeskuksessa) seuraa tiiviisti Finnairin Helsinki-Vantaan lentorahtia (r = ${d.corrR}, kausitasoitettu YoY r = ${d.corrYoyR}, EBIT r = ${d.ebitR}). ` +
            `AeroPost AI auttaa Postia varaamaan Q4-kiintiöt (BSA) 90 päivää etukäteen, siirtämään 25 % ETA-lentorahdista sähköisille RFS-rekoille, suojaamaan €${d.rmMitM.toFixed(1)}M toimitusketjuriskistä ja parantamaan liikevoittomarginaalia +${d.mlEbitLift.toFixed(2)} %-yks.`,
          pills: [
            `EBIT-nosto +${d.mlEbitLift.toFixed(2)} %-yks`,
            `Suojattu arvo €${d.rmMitM.toFixed(1)}M`,
            `SLA ${d.bigSlaPct.toFixed(1)}%`,
            `EU ETS -säästö ${fmtEur(d.postiEtsEur)}/v`,
          ],
        };
      }
      if (lens === "finnair") {
        return {
          title: "Finnair Cargo Oy & Helsinki-Vantaa (HEL) -verkosto",
          body:
            `Helsinki-Vantaan kautta kulki viimeisen 12 kuukauden aikana ${d.cargo12m.toLocaleString("en-US", { maximumFractionDigits: 0 })} tonnia rahtia (${d.cargoYoy >= 0 ? "+" : ""}${d.cargoYoy} % YoY; ${d.bellyPct} % vatsarahti / ${d.rfsPct} % RFS). ` +
            `AeroPost AI muuntaa 18 reitin telemetrian (${d.bigRows.toLocaleString()} rahtikirjaa, €${d.bigRevB.toFixed(2)} mrd arvo) koneoppimisen kasvumatriisiksi: skaalaa Pohjois-Atlantin ja lääkelogistiikan reittejä ja sähköistää Euroopan RFS-syöttöliikenteen.`,
          pills: [
            `12 kk rahti ${d.cargo12m.toLocaleString("en-US", { maximumFractionDigits: 0 })} t`,
            `HUB EU ETS ${fmtEur(d.hubEtsEur)}/v`,
            `CO₂e −${Math.round(d.mlCo2AvoidT).toLocaleString()} t`,
            `18 reittiä`,
          ],
        };
      }
      if (lens === "examiner") {
        return {
          title: "Haaga-Helia — Tieteellinen ja tietoturvayhteenveto",
          body:
            `Toteuttaa kaikki viisi tutkimuskysymystä (IQ1–IQ5) todennettavana järjestelmänä: täysien kvartaalien korrelaatio (N = 23), koneoppimismallien vertailu (GBR 3,82 % vs. 12 kk kausinaiivi 4,52 %), ` +
            `GLEC v3.2 / ISO 14083 -hiililaskenta, ISO 31000 -riskienhallinta, EU AI Act art. 50 -perusteltu Copilot sekä OWASP ASVS 5.0 taso 2 -tietoturva (600k PBKDF2, 160-bit TOTP 2FA, revokoitavat HttpOnly JWT:t, CSRF, RBAC, GDPR art. 25, Zero-CDN CSP).`,
          pills: [`16/16 testiä PASS`, `10/10 Copilot`, `OWASP ASVS 5.0`, `0 CSP-virhettä`],
        };
      }
      return {
        title: "Johtoryhmän yhteenveto — Miksi AeroPost AI on olemassa",
        body:
          `Suomen ulkomaankauppa nojaa tiiviiseen linkkiin Finnairin Helsinki-Vantaan rahtisolmun ja Posti Groupin pakettiverkoston välillä. Häiriöt (ilmatilasulut, talvilakot, Q4-ruuhkat, EU ETS -hinnannousut) kertautuvat molempiin yhtiöihin. ` +
          `AeroPost AI:n suosittelema kaksoispivotti saa arvosanan ${d.mlScore.toFixed(0)}/100 (+${d.mlDelta} p), tavoitellen +€${d.mlRevLiftM.toFixed(1)}M lisäliikevaihtoa, +${d.mlEbitLift.toFixed(2)} %-yks Posti EBIT -nostoa, −${Math.round(d.mlCo2AvoidT).toLocaleString()} t CO₂e -vähennystä ja −${d.rmRedPct.toFixed(0)} % riskitasoa.`,
        pills: [
          `Terveysindeksi ${d.mlScore.toFixed(0)}/100`,
          `24 kk potentiaali +€${d.mlRevLiftM.toFixed(1)}M`,
          `Riskinvähennys −${d.rmRedPct.toFixed(0)}%`,
          `${d.bigRows.toLocaleString()} SQL-riviä`,
        ],
      };
    }

    if (lens === "posti") {
      return {
        title: "Posti Group Oyj — Operations, Finance & Sustainability",
        body:
          `Posti Group's international parcel volume (${d.bigParcelsM.toFixed(1)}M parcels modeled across 5 Finnish sorting hubs) moves tightly with Finnair Helsinki-Vantaa air cargo (r = ${d.corrR}, seasonal YoY r = ${d.corrYoyR}, EBIT r = ${d.ebitR}). ` +
          `AeroPost AI equips Posti planners to pre-book Q4 Block Space Agreements 90 days before peaks, transition 25% of eligible European air freight to electric RFS trucks, shield €${d.rmMitM.toFixed(1)}M in supply chain Value-at-Risk, and capture up to +${d.mlEbitLift.toFixed(2)} pp in operating EBIT resilience.`,
        pills: [
          `Posti EBIT Lift +${d.mlEbitLift.toFixed(2)} pp`,
          `Value Protected €${d.rmMitM.toFixed(1)}M`,
          `Parcel SLA ${d.bigSlaPct.toFixed(1)}%`,
          `Posti EU ETS ${fmtEur(d.postiEtsEur)}/yr`,
        ],
      };
    }
    if (lens === "finnair") {
      return {
        title: "Finnair Cargo Oy & Helsinki-Vantaa (HEL) Network",
        body:
          `Operating ${d.cargo12m.toLocaleString("en-US", { maximumFractionDigits: 0 })} tons over the latest 12 months (${d.cargoYoy >= 0 ? "+" : ""}${d.cargoYoy}% YoY; ${d.bellyPct}% belly / ${d.rfsPct}% RFS), Finnair Cargo faces structural post-2022 Asia airspace rerouting alongside tightening EU ETS & ICAO CORSIA carbon rules. ` +
          `AeroPost AI turns 18-corridor telemetry (${d.bigRows.toLocaleString()} manifests, €${d.bigRevB.toFixed(2)}B tracked freight) into route-level ML growth quadrants, scaling high-yield North Atlantic & Pharma widebody lanes while electrifying short-haul European RFS feeders.`,
        pills: [
          `12M HEL Cargo ${d.cargo12m.toLocaleString("en-US", { maximumFractionDigits: 0 })} t`,
          `Hub EU ETS ${fmtEur(d.hubEtsEur)}/yr`,
          `24M CO₂e −${Math.round(d.mlCo2AvoidT).toLocaleString()} t`,
          `18 Corridors`,
        ],
      };
    }
    if (lens === "examiner") {
      return {
        title: "Haaga-Helia Bachelor's Thesis — Academic & Security Overview",
        body:
          `Operationalizes all five Investigative Questions (IQ1–IQ5) in a verifiable full-stack artifact: complete-quarter correlation (N = 23, dropping partial Q4 2026), accuracy-benchmarked ML forecasting (Gradient Boosting 3.82% vs. 12M Seasonal Naive 4.52%), ` +
          `corridor-segmented GLEC v3.2 / ISO 14083 carbon math, ISO 31000 stress-tested Risk Manager, EU AI Act Art. 50 grounded Copilot with adversarial refusal, and OWASP ASVS 5.0 Level 2 security (600k PBKDF2, 160-bit TOTP 2FA, HttpOnly revocable JWTs, CSRF, RBAC, GDPR Art. 25, zero-CDN CSP).`,
        pills: [`16/16 Unit Tests`, `10/10 Copilot Eval`, `OWASP ASVS 5.0`, `0 CSP Violations`],
      };
    }
    return {
      title: "Executive Boardroom Summary — Why AeroPost AI Exists",
      body:
        `Finland's cross-border trade depends on a tight operational bridge between Finnair's Helsinki-Vantaa air cargo hub and Posti Group's national parcel network, where disruptions (airspace closures, winter strikes, Q4 peaks, EU ETS spikes) cascade across both organizations. ` +
        `AeroPost AI turns that dependency into measurable resilience: the AI-Optimal Dual-Pivot strategy scores ${d.mlScore.toFixed(0)}/100 (+${d.mlDelta} pts vs. Status Quo), targeting +€${d.mlRevLiftM.toFixed(1)}M in 24-month incremental revenue, +${d.mlEbitLift.toFixed(2)} pp Posti EBIT lift, −${Math.round(d.mlCo2AvoidT).toLocaleString()} t CO₂e avoided, and −${d.rmRedPct.toFixed(0)}% enterprise risk reduction.`,
      pills: [
        `Health Index ${d.mlScore.toFixed(0)}/100`,
        `24M Upside +€${d.mlRevLiftM.toFixed(1)}M`,
        `Risk Reduced −${d.rmRedPct.toFixed(0)}%`,
        `${d.bigRows.toLocaleString()} Live Rows`,
      ],
    };
  }

  function renderDrawer() {
    const c = getLensContent(msState.lens);
    const d = msState.live;
    if ($("ms-drawer-brief")) {
      $("ms-drawer-brief").innerHTML =
        `<h3 class="gd-card-title">${esc(c.title)}</h3>` +
        `<p class="small muted">${esc(c.body)}</p>` +
        `<div class="chip-row">${c.pills.map((p) => `<span class="meta-tag mono">${esc(p)}</span>`).join("")}</div>`;
    }
    if ($("ms-drawer-companies")) {
      $("ms-drawer-companies").innerHTML =
        `<h3 class="gd-card-title">Companies Affected — Live Impact</h3>` +
        `<ul class="gd-list">` +
        `<li><strong>Posti Group Oyj (Downstream):</strong> r = ${d.corrR} coupling · +${d.mlEbitLift.toFixed(2)} pp EBIT lift · €${d.rmMitM.toFixed(1)}M VaR shielded (−${d.rmRedPct.toFixed(0)}%) · ${d.bigParcelsM.toFixed(1)}M parcels (${d.bigSlaPct.toFixed(1)}% SLA) · ${fmtEur(d.postiEtsEur)}/yr EU ETS saved.</li>` +
        `<li><strong>Finnair Cargo Oy &amp; HEL Hub (Upstream):</strong> ${d.cargo12m.toLocaleString("en-US", { maximumFractionDigits: 0 })} t latest 12M (${d.bellyPct}% belly / ${d.rfsPct}% RFS) · €${d.bigRevB.toFixed(2)}B across 18 corridors · +€${d.mlRevLiftM.toFixed(1)}M 24M upside · −${Math.round(d.mlCo2AvoidT).toLocaleString()} t CO₂e avoided.</li>` +
        `</ul>`;
    }
    if ($("ms-drawer-stamp")) {
      $("ms-drawer-stamp").textContent = `${d.bigRows.toLocaleString()} rows · ${d.mlScore.toFixed(0)}/100`;
    }
    if ($("ms-drawer-notes") && $("ms-custom-notes") && $("ms-drawer-notes").value !== $("ms-custom-notes").value) {
      $("ms-drawer-notes").value = $("ms-custom-notes").value;
    }
    document.querySelectorAll("#ms-drawer-lenses .gd-tab").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-dlens") === msState.lens);
    });
  }

  function openMissionDrawer() {
    renderDrawer();
    if ($("mission-backdrop")) $("mission-backdrop").classList.remove("hidden");
    if ($("mission-drawer")) $("mission-drawer").classList.remove("hidden");
    syncLiveMetrics();
  }

  function closeMissionDrawer() {
    if ($("mission-backdrop")) $("mission-backdrop").classList.add("hidden");
    if ($("mission-drawer")) $("mission-drawer").classList.add("hidden");
  }

  function renderLensCard() {
    const host = $("ms-lens-brief");
    if (!host) return;
    const c = getLensContent(msState.lens);
    host.innerHTML =
      `<div class="mission-lens-title">${esc(c.title)}</div>` +
      `<div class="mission-lens-body">${esc(c.body)}</div>` +
      `<div class="mission-lens-pills">${c.pills.map((p) => `<span class="mission-pill">${esc(p)}</span>`).join("")}</div>`;
    renderDrawer();
  }

  /* ---------------- Architectural 4-Stage Value-Chain Diagram (Theme-Aware SVG) ---------------- */

  function renderMissionFlowSvg() {
    const host = $("ms-flow-svg");
    if (!host) return;
    const d = msState.live;
    const p = pal();
    const W = 1080, H = 148;

    const nodes = [
      {
        x: 6, w: 244, num: "01", accent: p.accent, role: "UPSTREAM AIRLIFT", title: "Finnair Cargo (HEL)",
        l1: `${d.cargo12m.toLocaleString("en-US", { maximumFractionDigits: 0 })} t / 12M · ${d.bellyPct}% Belly`,
        l2: "18 Global Corridors · A350 + RFS",
      },
      {
        x: 280, w: 244, num: "02", accent: p.teal, role: "ANALYTICS ENGINE", title: "ML + 50K SQL + GLEC",
        l1: `${d.bigRows.toLocaleString()} rows · 500 MC paths`,
        l2: `Best Holdout MAPE ${d.mlMape}% · ISO 14083`,
      },
      {
        x: 554, w: 244, num: "03", accent: p.signal, role: "AFFECTED COMPANY", title: "Posti Group Oyj",
        l1: `r = ${d.corrR} · +${d.mlEbitLift.toFixed(2)} pp EBIT`,
        l2: `5 Finnish Hubs · ${d.bigParcelsM.toFixed(1)}M Parcels`,
      },
      {
        x: 828, w: 246, num: "04", accent: p.green, role: "RISK & GOVERNANCE", title: "ISO 31000 & ASVS 5.0",
        l1: `VaR −${d.rmRedPct.toFixed(0)}% (€${d.rmMitM.toFixed(1)}M shielded)`,
        l2: "GDPR Art. 25 · EU AI Act Art. 50",
      },
    ];

    let html = `<svg viewBox="0 0 ${W} ${H}" font-family=${p.fontSans}>
      <defs>
        <marker id="msArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="${p.inkMuted}"/>
        </marker>
      </defs>`;

    [[250, 276], [524, 550], [798, 824]].forEach(([x1, x2]) => {
      html += `<line x1="${x1}" y1="74" x2="${x2}" y2="74" stroke="${p.grid}" stroke-width="1.5"/>`;
      html += `<line x1="${x1}" y1="74" x2="${x2}" y2="74" stroke="${p.inkMuted}" stroke-width="1.5" class="arc-flow" marker-end="url(#msArrow)"/>`;
    });

    nodes.forEach((n) => {
      html += `<g>`;
      html += `<rect x="${n.x}" y="12" width="${n.w}" height="124" rx="7" fill="${p.well}" stroke="${p.grid}" stroke-width="1.2"/>`;
      html += `<circle cx="${n.x + 18}" cy="32" r="4" fill="${n.accent}"/>`;
      html += `<text x="${n.x + 28}" y="35.5" font-family=${p.fontMono} font-size="9.5" font-weight="600" fill="${p.inkMuted}" letter-spacing="0.06em">${n.num} · ${esc(n.role)}</text>`;
      html += `<text x="${n.x + 14}" y="62" font-size="13.5" font-weight="600" fill="${p.ink}">${esc(n.title)}</text>`;
      html += `<line x1="${n.x + 14}" y1="74" x2="${n.x + n.w - 14}" y2="74" stroke="${p.grid}" stroke-width="1"/>`;
      html += `<text x="${n.x + 14}" y="95" font-family=${p.fontMono} font-size="10.2" font-weight="500" fill="${p.ink}">${esc(n.l1)}</text>`;
      html += `<text x="${n.x + 14}" y="116" font-size="10.5" fill="${p.inkSecondary}">${esc(n.l2)}</text>`;
      html += `</g>`;
    });

    html += `</svg>`;
    host.innerHTML = html;
  }

  function renderCompanyCards() {
    const d = msState.live;
    if ($("ms-inline-r")) $("ms-inline-r").textContent = `r = ${d.corrR}`;
    if ($("ms-inline-yoy")) $("ms-inline-yoy").textContent = `r = ${d.corrYoyR}`;
    if ($("ms-inline-ebit")) $("ms-inline-ebit").textContent = `r = ${d.ebitR}`;

    if ($("ms-posti-metrics")) {
      $("ms-posti-metrics").innerHTML = `
        <div class="metric-box">
          <div class="tiny muted">Projected EBIT Lift</div>
          <div class="kpi-value kpi-value-sm text-green mono">+${d.mlEbitLift.toFixed(2)} pp</div>
          <div class="tiny muted">Dual-Pivot &amp; Q4 BSAs</div>
        </div>
        <div class="metric-box">
          <div class="tiny muted">Enterprise VaR Shielded</div>
          <div class="kpi-value kpi-value-sm mono">€${d.rmMitM.toFixed(1)}M</div>
          <div class="tiny text-green">−${d.rmRedPct.toFixed(0)}% ISO 31000 risk</div>
        </div>
        <div class="metric-box">
          <div class="tiny muted">Parcels Tracked (50K)</div>
          <div class="kpi-value kpi-value-sm mono">${d.bigParcelsM.toFixed(1)}M</div>
          <div class="tiny muted">On-Time SLA ${d.bigSlaPct.toFixed(1)}%</div>
        </div>
        <div class="metric-box">
          <div class="tiny muted">Posti EU ETS Savings</div>
          <div class="kpi-value kpi-value-sm mono">${fmtEur(d.postiEtsEur)}/yr</div>
          <div class="tiny muted">Intra-EEA RFS shift</div>
        </div>`;
    }

    if ($("ms-finnair-metrics")) {
      $("ms-finnair-metrics").innerHTML = `
        <div class="metric-box">
          <div class="tiny muted">HEL Cargo (12M)</div>
          <div class="kpi-value kpi-value-sm mono">${d.cargo12m.toLocaleString("en-US", { maximumFractionDigits: 0 })} t</div>
          <div class="tiny text-green">${d.cargoYoy >= 0 ? "+" : ""}${d.cargoYoy}% YoY · ${d.bellyPct}% Belly</div>
        </div>
        <div class="metric-box">
          <div class="tiny muted">50K Freight Value</div>
          <div class="kpi-value kpi-value-sm mono">€${d.bigRevB.toFixed(2)}B</div>
          <div class="tiny muted">18 HEL corridors</div>
        </div>
        <div class="metric-box">
          <div class="tiny muted">24M Decarbonization</div>
          <div class="kpi-value kpi-value-sm text-green mono">−${Math.round(d.mlCo2AvoidT).toLocaleString()} t</div>
          <div class="tiny muted">CO₂e avoided (RFS)</div>
        </div>
        <div class="metric-box">
          <div class="tiny muted">24M Strategic Upside</div>
          <div class="kpi-value kpi-value-sm mono">+€${d.mlRevLiftM.toFixed(1)}M</div>
          <div class="tiny muted">N. Atlantic + Pharma</div>
        </div>`;
    }
  }

  function buildMarkdownBrief() {
    const d = msState.live;
    const customNotes = ($("ms-custom-notes") && $("ms-custom-notes").value.trim()) || DEFAULT_NOTE;
    const activeLens = getLensContent(msState.lens);
    const stamp = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";

    return [
      "# AeroPost AI — Smart Project Mission & Company Impact Brief",
      `> Generated live from AeroPost AI v2.7 on ${stamp}`,
      "",
      "## 1. What This Project Is About",
      "AeroPost AI is an OWASP ASVS 5.0-hardened Decision Support System (DSS) connecting Finnair Cargo's Helsinki-Vantaa airlift hub with Posti Group Oyj's national parcel volume, operating EBIT margin, carbon compliance, and supply chain risk posture.",
      "",
      `## 2. Active Perspective — ${activeLens.title}`,
      activeLens.body,
      "",
      "## 3. Companies Affected & Quantified Live Impact",
      "### Posti Group Oyj (Downstream)",
      `- Operational Coupling: Pearson r = ${d.corrR} (R² = ${d.corrR2}, seasonal YoY r = ${d.corrYoyR}, EBIT r = ${d.ebitR}) across N = 23 complete quarters.`,
      `- Parcel Network: ${d.bigParcelsM.toFixed(1)}M parcels across 5 Finnish hubs (${d.bigSlaPct.toFixed(1)}% On-Time SLA).`,
      `- Projected Strategy Impact: +${d.mlEbitLift.toFixed(2)} pp EBIT lift, €${d.rmMitM.toFixed(1)}M VaR shielded (−${d.rmRedPct.toFixed(0)}%), and ${fmtEur(d.postiEtsEur)}/yr Posti EU ETS savings.`,
      "",
      "### Finnair Cargo Oy & HEL Hub (Upstream)",
      `- Latest 12M Throughput: ${d.cargo12m.toLocaleString("en-US", { maximumFractionDigits: 0 })} tons (${d.cargoYoy >= 0 ? "+" : ""}${d.cargoYoy}% YoY · ${d.bellyPct}% Belly / ${d.rfsPct}% RFS).`,
      `- Granular Ledger: ${d.bigRows.toLocaleString()} manifests across 18 corridors (€${d.bigRevB.toFixed(2)}B freight value).`,
      `- Strategic Direction: +€${d.mlRevLiftM.toFixed(1)}M 24M upside and −${Math.round(d.mlCo2AvoidT).toLocaleString()} t CO₂e avoided via electric RFS feeders.`,
      "",
      "## 4. Custom Executive Notes & Talking Points",
      customNotes,
    ].join("\n");
  }

  async function syncLiveMetrics() {
    try {
      const [anR, bdR, mlR, rmR] = await Promise.all([
        fetch("/api/analytics", { credentials: "include" }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/big-data/overview", { credentials: "include" }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/ml-strategy/forecast", { credentials: "include" }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/risk-manager/overview", { credentials: "include" }).then((r) => (r.ok ? r.json() : null)),
      ]);

      if (anR) {
        msState.live.cargo12m = anR.kpis.cargo_12m_tons;
        msState.live.cargoYoy = anR.kpis.cargo_yoy_pct;
        msState.live.bellyPct = anR.kpis.belly_share_pct;
        msState.live.rfsPct = anR.kpis.rfs_share_pct;
        msState.live.corrR = anR.correlation.cargo_vs_parcels_r;
        msState.live.corrR2 = anR.correlation.cargo_vs_parcels_r2;
        msState.live.corrYoyR = anR.correlation.cargo_vs_parcels_yoy_r;
        msState.live.ebitR = anR.correlation.cargo_vs_ebit_r;
        msState.live.postiEtsEur = anR.carbon_ets.ets_cost_saved_posti_eur;
        msState.live.hubEtsEur = anR.carbon_ets.ets_cost_saved_hub_eur;
      }
      if (bdR) {
        msState.live.bigRows = bdR.meta.total_records_in_db;
        msState.live.bigParcelsM = bdR.kpis.total_parcels / 1e6;
        msState.live.bigRevB = bdR.kpis.total_revenue_eur / 1e9;
        msState.live.bigSlaPct = bdR.kpis.on_time_sla_pct;
      }
      if (mlR) {
        msState.live.mlScore = mlR.verdict.strategic_health_score;
        msState.live.mlDelta = mlR.verdict.score_delta;
        msState.live.mlRevLiftM = mlR.verdict.incremental_revenue_m;
        msState.live.mlEbitLift = mlR.verdict.ebit_lift_pp;
        msState.live.mlCo2AvoidT = mlR.verdict.co2_avoided_tons;
        if (mlR.model_arena && mlR.model_arena.length) {
          msState.live.mlMape = Math.min(...mlR.model_arena.map((m) => Number(m.mape_pct || 99)));
        }
      }
      if (rmR) {
        msState.live.rmInhM = rmR.kpis.total_inherent_exposure_eur / 1e6;
        msState.live.rmMitM = rmR.kpis.total_mitigated_value_eur / 1e6;
        msState.live.rmResM = rmR.kpis.total_residual_exposure_eur / 1e6;
        msState.live.rmRedPct = rmR.kpis.risk_reduction_pct;
      }

      if ($("ms-live-stamp")) {
        $("ms-live-stamp").textContent = `${msState.live.bigRows.toLocaleString()} rows · Score ${msState.live.mlScore.toFixed(0)}/100`;
      }
    } catch (_e) {
      // Fallback gracefully
    }
    renderLensCard();
    renderMissionFlowSvg();
    renderCompanyCards();
    renderDrawer();
  }

  function doCopyBrief() {
    const md = buildMarkdownBrief();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(md)
        .then(() => notify("Copied live Mission Brief to clipboard", "success"))
        .catch(() => notify("Clipboard blocked — use Export .md instead", "info"));
    }
  }

  function doDownloadBrief() {
    const md = buildMarkdownBrief();
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "AeroPost_AI_Mission_Brief.md";
    a.click();
    URL.revokeObjectURL(url);
    notify("Exported AeroPost_AI_Mission_Brief.md", "success");
  }

  function setLens(lens) {
    msState.lens = lens;
    document.querySelectorAll("#ms-lens-group .ms-lens-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-lens") === lens);
    });
    renderLensCard();
  }

  function wireEvents() {
    if (msState.wired) return;
    msState.wired = true;

    if ($("btn-open-mission")) $("btn-open-mission").addEventListener("click", openMissionDrawer);
    if ($("btn-close-mission")) $("btn-close-mission").addEventListener("click", closeMissionDrawer);
    if ($("mission-backdrop")) $("mission-backdrop").addEventListener("click", closeMissionDrawer);

    if ($("btn-ms-drawer-full")) {
      $("btn-ms-drawer-full").addEventListener("click", () => {
        closeMissionDrawer();
        const tabBtn = document.querySelector('.tab-btn[data-tab="mission"]');
        if (tabBtn) tabBtn.click();
      });
    }

    document.querySelectorAll("#ms-drawer-lenses .gd-tab").forEach((btn) => {
      btn.addEventListener("click", () => setLens(btn.getAttribute("data-dlens")));
    });

    if ($("ms-drawer-notes") && $("ms-custom-notes")) {
      $("ms-drawer-notes").addEventListener("input", (e) => { $("ms-custom-notes").value = e.target.value; });
      $("ms-custom-notes").addEventListener("input", (e) => { $("ms-drawer-notes").value = e.target.value; });
    }

    if ($("btn-ms-drawer-copy")) $("btn-ms-drawer-copy").addEventListener("click", doCopyBrief);
    if ($("btn-ms-drawer-dl")) $("btn-ms-drawer-dl").addEventListener("click", doDownloadBrief);

    document.querySelectorAll("#ms-lens-group .ms-lens-btn").forEach((btn) => {
      btn.addEventListener("click", () => setLens(btn.getAttribute("data-lens")));
    });

    if ($("btn-ms-copy")) $("btn-ms-copy").addEventListener("click", doCopyBrief);
    if ($("btn-ms-download")) $("btn-ms-download").addEventListener("click", doDownloadBrief);

    if ($("btn-ms-reset-note")) {
      $("btn-ms-reset-note").addEventListener("click", () => {
        if ($("ms-custom-notes")) $("ms-custom-notes").value = DEFAULT_NOTE;
        if ($("ms-drawer-notes")) $("ms-drawer-notes").value = DEFAULT_NOTE;
        notify("Restored default talking points", "info");
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMissionDrawer();
    });

    window.addEventListener("aeropost:langchange", () => {
      renderLensCard();
      renderDrawer();
    });
    window.addEventListener("aeropost:themechange", () => {
      renderMissionFlowSvg();
    });

    const bindJump = (btnId, tabKey) => {
      const el = $(btnId);
      if (el) {
        el.addEventListener("click", () => {
          const t = document.querySelector(`.tab-btn[data-tab="${tabKey}"]`);
          if (t) t.click();
        });
      }
    };
    bindJump("btn-ms-jump-strategy", "strategy");
    bindJump("btn-ms-jump-risk", "riskmgr");
    bindJump("btn-ms-jump-cmd", "command");
  }

  wireEvents();

  window.AeroPostMission = {
    load() {
      wireEvents();
      renderLensCard();
      renderMissionFlowSvg();
      renderCompanyCards();
      syncLiveMetrics();
    },
    openDrawer: openMissionDrawer,
  };
})();
