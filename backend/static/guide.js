/* AeroPost AI v2.7 — Built-in Contextual Section Guide, Reference Drawer & 9-Step Tour
 * Defaults collapsed to a slim 38px hairline bar so actual analytics lead above the fold.
 * Zero inline style="..." attributes (100% strict zero-CDN CSP safe).
 */

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  const SECTION_GUIDES = {
    mission: {
      title: "Mission Brief",
      purpose: "Live data-synced overview of AeroPost AI's purpose, affected companies (Posti & Finnair), and exportable brief.",
      steps: [
        { head: "1. Switch Stakeholder Perspective", text: "Choose Executive Boardroom, Posti Group Operations, Finnair Cargo Network, or Evaluator to adapt the brief." },
        { head: "2. Review Value Chain & Impact", text: "Inspect live metrics linking Helsinki-Vantaa airlift to Posti parcels, EBIT margin, and ISO 31000 Value-at-Risk." },
        { head: "3. Edit Notes & Export Markdown", text: "Add presenter talking points in the synced scratchpad, then copy or export a formatted .md brief." },
      ],
      tip: "Every metric pulls live from Analytics, 50K SQL Command Center, AI ML Strategy, and Risk Manager.",
      tryLabel: "Try: Switch to Posti Operations",
      tryAction() {
        const btn = document.querySelector('#ms-lens-group .ms-lens-btn[data-lens="posti"]');
        if (btn) btn.click();
      },
    },
    riskmgr: {
      title: "Risk Manager",
      purpose: "Persistent SQLite ISO 31000 register with 12 primary-source-referenced stress & resilience scenarios, 5×5 matrix, and VaR shielding.",
      steps: [
        { head: "1. Explore 12 Referenced Scenarios", text: "Filter by Geopolitical, Operations, Climate & Policy, or Commercial to stress or benchmark residual VaR with primary citations." },
        { head: "2. Toggle Residual vs. Inherent Matrix", text: "Compare inherent vs. controlled positions on the 5×5 heatmap; click any bubble to filter the register." },
        { head: "3. Log Risks, Sync & Export CSV", text: "Sync any scenario to the Macro Forecast, apply +20% Mitigate controls, and export an audit-ready Risk CSV." },
      ],
      tip: "Every scenario cites verified EU regulations, Finnair/Posti disclosures, FMI climate records, IATA, or Traficom/NCSC-FI advisories.",
      tryLabel: "Try: Trigger Russian Airspace Scenario",
      tryAction() {
        const btn = document.querySelector('#rm-scenario-btns .rm-scen-btn[data-scen="airspace"]');
        if (btn) btn.click();
      },
    },
    strategy: {
      title: "AI ML Strategy",
      purpose: "Scikit-learn stacked ensemble, 500-path Monte Carlo fan, 18-route quadrant, and live 50K shipment classifier.",
      steps: [
        { head: "1. Compare 4 Strategic Roadmaps", text: "Select Path A through Path D to evaluate Strategic Health Score, incremental revenue, Posti EBIT, and CO₂e." },
        { head: "2. Inspect Monte Carlo Fan & Quadrant", text: "Hover P10–P90 bands, toggle Cargo / Revenue / EBIT, and inspect route CAGR vs. yield bubbles." },
        { head: "3. Run Live Shipment Inference", text: "Pick any corridor, dispatch month, and aircraft or electric RFS truck in the bottom simulator." },
      ],
      tip: "Gradient Boosting Regressor (MAPE 3.82%) outperforms 12M Seasonal Naive (4.52%) on the 12-month holdout.",
      tryLabel: "Try: Switch to Path B (Green RFS)",
      tryAction() {
        const btn = document.querySelector('.roadmap-card[data-rm="green_rfs"]');
        if (btn) btn.click();
      },
    },
    command: {
      title: "50K Command Center",
      purpose: "Queries 50,000 indexed Helsinki-Vantaa manifests live across 18 corridors, 7 fleets, and 5 Posti hubs.",
      steps: [
        { head: "1. Click Any Hub on the Route Map", text: "Hover corridors for live tonnage/revenue/SLA telemetry, or click any city node to cross-filter all 50,000 rows." },
        { head: "2. Slice by Seasonality & Commodity", text: "Click a year cell on the 6×12 heatmap or a commodity wedge on the donut to refine the SQL query." },
        { head: "3. Search & Export Manifests", text: "Search by AWB ID, route, or fleet in the ledger below and export the active filtered slice as CSV." },
      ],
      tip: "RFS-Electric-HGV (22 kg CO₂e/t) lowers carbon intensity by 97.8% vs. short-haul EU A321 belly cargo (1,017 kg/t).",
      tryLabel: "Try: Filter to Asia Corridor",
      tryAction() {
        const sel = $("bd-f-corridor");
        if (sel) {
          sel.value = sel.value === "Asia" ? "ALL" : "Asia";
          sel.dispatchEvent(new Event("change"));
        }
      },
    },
    network: {
      title: "Network & Modes (IQ1)",
      purpose: "70-month Helsinki-Vantaa regional corridor evolution (Europe, North Atlantic, Asia) and Belly vs. RFS split.",
      steps: [
        { head: "1. Zoom & Filter Corridors", text: "Switch 70M / 24M / 12M zoom windows and toggle Europe, North Atlantic, or Asia series on and off." },
        { head: "2. Inspect Monthly Telemetry", text: "Move across the stacked area chart for exact monthly tonnage, corridor share %, and flight frequency." },
        { head: "3. Toggle Tons vs. % Share", text: "Switch the modal chart between Tons and % Share to verify RFS road feeders at ~33.4% share." },
      ],
      tip: "Post-2022 airspace rerouting contracted Asia tonnage while North Atlantic and European corridors expanded.",
      tryLabel: "Try: Toggle Modes to % Share",
      tryAction() {
        const btn = document.querySelector('#mode-view-group .seg-btn[data-mode="pct"]');
        if (btn) btn.click();
      },
    },
    posti: {
      title: "Posti Correlator (IQ2)",
      purpose: "Complete-quarter (N=23) statistical linkage between Finnair cargo, Posti international parcels, and EBIT.",
      steps: [
        { head: "1. Inspect Complete-Quarter Scatter", text: "Hover scatter points for exact quarterly cargo tonnage, Posti parcels (k), and EBIT margin along OLS." },
        { head: "2. Compare Raw r and YoY r", text: "Partial trailing quarters (Q4 2026) are excluded and YoY-differenced r controls for shared Q4 seasonality." },
        { head: "3. Inspect Dual-Axis EBIT Exposure", text: "Hover quarterly columns on the right chart to inspect operating EBIT co-movement." },
      ],
      tip: "Strong co-movement (r = 0.923, YoY r = 0.709, EBIT r = 0.809) on the proxy baseline validates the schema pipeline.",
      tryLabel: "Open Metric Glossary",
      tryAction() {
        openDrawer("glossary");
      },
    },
    forecast: {
      title: "Forecast & Carbon (IQ3)",
      purpose: "Benchmarked Fourier Ridge forecast, deseasonalized anomalies, GLEC v3.2 / EU ETS savings, and dynamic risk table.",
      steps: [
        { head: "1. Run Presets or Play Demo", text: "Use the inline Scenario toolbar or Scenarios drawer to stress capacity shocks and RFS modal shifts live." },
        { head: "2. Click Anomaly Chips", text: "Click any flagged date below the chart (e.g., 2024-02-01) to snap the crosshair onto the disruption." },
        { head: "3. Inspect EU ETS vs. CORSIA", text: "Verify that EU ETS savings apply only to eligible intra-EEA belly cargo scaled by Posti's hub share." },
      ],
      tip: "Isolation Forest operates on deseasonalized residuals so predictable Q4 holiday peaks are never falsely flagged.",
      tryLabel: "Try: Inspect Feb 2024 Anomaly",
      tryAction() {
        const chip = document.querySelector('#anomaly-chips .anomaly-chip[data-date="2024-02-01"]');
        if (chip) chip.click();
      },
    },
    copilot: {
      title: "Strategy Copilot (IQ4)",
      purpose: "EU AI Act Art. 50 grounded executive briefings backed by side-by-side verified JSON telemetry.",
      steps: [
        { head: "1. Choose a Prompt or Ask Directly", text: "Select a quick-prompt chip or enter a question and generate a grounded briefing." },
        { head: "2. Verify Against JSON Context", text: "Cross-check every cited number directly in the syntax-highlighted JSON payload on the right." },
        { head: "3. Test Adversarial Refusal", text: "Run Test Adversarial Refusal to confirm out-of-scope queries are refused without inventing metrics." },
      ],
      tip: "Read-Only Guests automatically use the deterministic offline grounding engine with zero API quota spend.",
      tryLabel: "Try: Run Adversarial Refusal",
      tryAction() {
        const chip = document.querySelector('#tab-copilot .chip-warn');
        const form = $("copilot-form");
        if (chip) chip.click();
        if (form) form.requestSubmit();
      },
    },
    governance: {
      title: "Security & Audit (IQ5)",
      purpose: "OWASP ASVS 5.0 verification matrix paired with role-scoped SQLite SecurityAuditLog and AiAuditLog.",
      steps: [
        { head: "1. Audit the ASVS 5.0 Matrix", text: "Verify 600k PBKDF2, 160-bit TOTP 2FA, HttpOnly revocable JWTs, CSRF, RBAC, and zero-CDN CSP." },
        { head: "2. Trigger Live GDPR / RBAC Guard", text: "Click Test GDPR Guard (422) to trigger an audited HTTP 403 (Guest/Analyst) or HTTP 422 (Admin) log." },
        { head: "3. Inspect Dual Audit Ledgers", text: "Confirm own-session scoping for non-Admin users and global visibility for Admin sessions." },
      ],
      tip: "All 16 automated unit tests and 10 Copilot faithfulness checks pass locally with zero CSP violations.",
      tryLabel: "Try: Trigger Security Guard Test",
      tryAction() {
        const btn = $("btn-test-gdpr");
        if (btn) btn.click();
      },
    },
  };

  const SECTION_GUIDES_FI = {
    mission: {
      title: "Missiomuistio",
      purpose: "Reaaliaikainen yhteenveto projektin missiosta, Postin ja Finnairin vaikutuksista sekä vietävästä muistiosta.",
      steps: [
        { head: "1. Vaihda näkökulmaa", text: "Valitse Johtoryhmä, Posti Group, Finnair Cargo tai Arvioija mukauttaaksesi yhteenvedon." },
        { head: "2. Tarkastele arvoketjua", text: "Näe Helsinki-Vantaan rahdin vaikutus Postin paketteihin, EBIT-marginaaliin ja ISO 31000 -riskeihin." },
        { head: "3. Muokkaa ja vie .md", text: "Lisää muistiinpanoja ja kopioi tai vie muotoiltu Markdown-muistio." },
      ],
      tip: "Kaikki luvut synkronoituvat livenä analytiikasta, 50K SQL-kannasta, ML-malleista ja Riskienhallinnasta.",
      tryLabel: "Kokeile: Posti Group -näkökulma",
    },
    riskmgr: {
      title: "Riskienhallinta",
      purpose: "SQLite-pohjainen ISO 31000 -riskirekisteri, 12 referoitua skenaariota, 5×5-matriisi ja VaR-laskenta.",
      steps: [
        { head: "1. Tutki 12 referoitua skenaariota", text: "Suodata geopolitiikan, operoinnin, ilmaston tai kaupallisten shokkien mukaan ja tarkista ensisijaiset lähdeviitteet." },
        { head: "2. Vaihda Jäännös vs. Luontainen", text: "Vertaa riskikuplien siirtymää 5×5-matriisissa; klikkaa kuplaa suodattaaksesi taulukkoa." },
        { head: "3. Hallitse, synkronoi ja vie CSV", text: "Synkronoi skenaario makromalliin, käytä +20% Mitigate -painiketta ja vie auditointivalmis riski-CSV." },
      ],
      tip: "Jokainen 12 skenaariosta perustuu varmennettuihin EU-säädöksiin sekä Finnairin, Postin, IATA:n, FMI:n ja Traficomin lähteisiin.",
      tryLabel: "Kokeile: Ilmatilasulun stressitesti",
    },
    strategy: {
      title: "Tekoälystrategia",
      purpose: "Scikit-learn-ensemble, 500 polun Monte Carlo -viuhka, 18 reitin matriisi ja 50K-luokittelija.",
      steps: [
        { head: "1. Vertaile 4 strategiaa", text: "Valitse Path A – Path D nähdäksesi terveysindeksin, liikevaihdon, EBIT:n ja CO₂e-vaikutukset." },
        { head: "2. Tutki Monte Carlo -viuhkaa", text: "Vie hiiri P10–P90-luottamusvälien päälle ja vaihda tonnien, liikevaihdon ja EBIT:n välillä." },
        { head: "3. Aja ML-lähetysennuste", text: "Valitse reitti, kuukausi ja kalusto simulaattorissa ennustaaksesi SLA-riskin ja päästöt." },
      ],
      tip: "Gradient Boosting (MAPE 3,82 %) voittaa 12 kk kausinaiivin vertailumallin (4,52 %) holdout-testissä.",
      tryLabel: "Kokeile: Vihreä Path B -strategia",
    },
    command: {
      title: "50K Komentokeskus",
      purpose: "Suodattaa 50 000 indeksoitua rahtikirjaa 18 reitin, 7 kalustotyypin ja 5 Posti-keskuksen yli.",
      steps: [
        { head: "1. Klikkaa kohdetta kartalta", text: "Vie hiiri reitin päälle tai klikkaa kaupunkia suodattaaksesi kaikki 50 000 riviä." },
        { head: "2. Suodata lämpökartasta tai donitsista", text: "Klikkaa vuotta lämpökartalta tai rahtiluokkaa donitsista tarkentaaksesi SQL-hakua." },
        { head: "3. Hae ja vie CSV", text: "Hae AWB-tunnuksella tai konetyypillä ja lataa aktiivinen näkymä CSV-tiedostona." },
      ],
      tip: "RFS-Electric-HGV (22 kg/t) leikkaa päästöintensiteettiä 97,8 % verrattuna A321-vatsarahtiin.",
      tryLabel: "Kokeile: Suodata Aasian käytävään",
    },
    network: {
      title: "Verkosto & Muodot (IQ1)",
      purpose: "70 kuukauden Helsinki-Vantaan käytäväjakauma (Eurooppa, Pohjois-Atlantti, Aasia) ja vatsarahti vs. RFS.",
      steps: [
        { head: "1. Zoomaa ja suodata", text: "Vaihda 70M / 24M / 12M aikavälejä ja kytke käytäviä päälle/pois." },
        { head: "2. Tutki kuukausilukuja", text: "Vie hiiri kaavion päälle tarkkojen tonnien ja lentomäärien lukemiseksi." },
        { head: "3. Vaihda Tonnit vs. %-osuus", text: "Vertaa RFS-syöttörekkojen tasaista ~33,4 % osuutta kokonaisrahdista." },
      ],
      tip: "Vuoden 2022 jälkeen Aasian osuus laski samalla kun Pohjois-Atlantti ja Eurooppa kasvoivat.",
      tryLabel: "Kokeile: Vaihda %-osuuteen",
    },
    posti: {
      title: "Posti-korrelaatio (IQ2)",
      purpose: "Täysien kvartaalien (N=23) korrelaatio Finnairin rahdin, Postin pakettien ja EBIT-marginaalin välillä.",
      steps: [
        { head: "1. Tutki hajontakaaviota", text: "Vie hiiri pisteiden päälle tarkkojen kvartaalilukujen ja OLS-suoran tarkasteluun." },
        { head: "2. Vertaa raaka r ja YoY r", text: "Vajaa Q4 2026 pudotetaan ja YoY r poistaa yhteisen joulupiikin vääristymän." },
        { head: "3. Tarkastele EBIT-kaaviota", text: "Vie hiiri kvartaalipylväiden päälle nähdäksesi EBIT-marginaalin yhteisliikkeen." },
      ],
      tip: "Vahva yhteisliike (r = 0,923, YoY r = 0,709, EBIT r = 0,809) todentaa kvartaalitasauksen toimivuuden.",
      tryLabel: "Avaa mittarisanasto",
    },
    forecast: {
      title: "Ennuste & Hiili (IQ3)",
      purpose: "Fourier Ridge -ennuste, residuaalipoikkeamat, GLEC v3.2 / EU ETS -säästöt ja dynaaminen riskimatriisi.",
      steps: [
        { head: "1. Testaa skenaarioita", text: "Käytä yläpalkin pikavalintoja tai Skenaariot-paneelia shokkien ja RFS-siirtymän testaamiseen." },
        { head: "2. Klikkaa poikkeamapäivää", text: "Klikkaa esim. 2024-02-01 kaavion alta kohdistaaksesi tähtäimen suoraan häiriöön." },
        { head: "3. Tarkista EU ETS vs. CORSIA", text: "EU ETS -säästöt lasketaan vain ETA-sisäiselle vatsarahdille Postin osuudella." },
      ],
      tip: "Isolation Forest tarkastelee kausitasoitettuja residuaaleja, jotta jouluhuiput eivät laukaise vääriä hälytyksiä.",
      tryLabel: "Kokeile: Helmi 2024 poikkeama",
    },
    copilot: {
      title: "Tekoäly-Copilot (IQ4)",
      purpose: "EU AI Act art. 50 -perustellut johdon tiivistelmät viereisen JSON-todisteen kera.",
      steps: [
        { head: "1. Valitse tai kirjoita kysymys", text: "Käytä pikakysymyksiä tai kysy vapaasti ja luo tietopohjainen tiivistelmä." },
        { head: "2. Tarkista JSON-konteksti", text: "Varmista jokainen luku suoraan oikeanpuoleisesta korostetusta JSON-paneelista." },
        { head: "3. Testaa hallusinaatioesto", text: "Aja Test Adversarial Refusal varmistaaksesi, ettei Copilot keksi ulkopuolisia lukuja." },
      ],
      tip: "Vierailijatili käyttää determinististä offline-moottoria ilman API-kuluja.",
      tryLabel: "Kokeile: Hallusinaatioeston testi",
    },
    governance: {
      title: "Tietoturva & Lokit (IQ5)",
      purpose: "OWASP ASVS 5.0 -matriisi sekä roolirajattu SecurityAuditLog ja AiAuditLog.",
      steps: [
        { head: "1. Tarkista ASVS 5.0 -kontrollit", text: "600k PBKDF2, 160-bit TOTP 2FA, revokoitavat HttpOnly JWT:t, CSRF ja Zero-CDN CSP." },
        { head: "2. Testaa GDPR / RBAC-esto", text: "Klikkaa Test GDPR Guard (422) nähdäksesi välittömän audit-lokimerkinnän." },
        { head: "3. Tarkastele lokien rajausta", text: "Vierailija ja analyytikko näkevät vain oman istuntonsa; Admin näkee kaikki tapahtumat." },
      ],
      tip: "16/16 automaattitestiä ja 10/10 Copilot-uskollisuustestiä läpäisty nollalla CSP-rikkomuksella.",
      tryLabel: "Kokeile: Laukaise tietoturvatesti",
    },
  };

  const TOUR_STEPS = [
    {
      tab: "mission",
      target: ".nav-rail",
      title: "Navigation Rail & Scenario Controls",
      desc: "Navigate all 9 modules cleanly by domain on the left rail, and open Scenarios & CSV anytime from the topbar or rail footer to run presets, sliders, or GDPR upload checks.",
      tryText: "All preferences (EN/FI and Light/Dark) persist strictly in sessionStorage so localStorage stays empty.",
    },
    {
      tab: "mission",
      target: "#tab-mission .panel",
      title: "Live Data-Synced Mission Brief",
      desc: "Switch between Executive Boardroom, Posti Operations, Finnair Cargo, and Thesis Evaluator lenses, then export a live Markdown brief.",
      tryText: "Try switching perspectives above and inspecting how the 4-stage value chain updates.",
    },
    {
      tab: "command",
      target: "#bd-route-map",
      title: "50K Command Center: Route Network & SQL Explorer",
      desc: "Explore 50,000 indexed Helsinki-Vantaa manifests across 18 corridors. Clicking any city node, heatmap year, or commodity wedge cross-filters SQLite live.",
      tryText: "Try clicking JFK or NRT on the route map, then click Reset Filters to restore all 50,000 rows.",
    },
    {
      tab: "strategy",
      target: "#tab-strategy .panel",
      title: "AI ML Strategy: Stacked Ensemble & Monte Carlo",
      desc: "Compare 4 strategic roadmaps backed by Ridge, Random Forest, Gradient Boosting (3.82% MAPE), 500 Monte Carlo paths, and the live 50K shipment simulator.",
      tryText: "Try clicking Path B vs. Path D and hovering the Monte Carlo P10–P90 fan below.",
    },
    {
      tab: "riskmgr",
      target: "#tab-riskmgr .panel",
      title: "ISO 31000 Risk Manager: 12-Scenario Stress Engine",
      desc: "Compare €81.6M inherent exposure against €37.6M residual VaR across 12 source-verified stress and resilience scenarios, toggle the 5×5 heatmap, and log or mitigate risks.",
      tryText: "Try clicking any of the 12 scenario tiles to inspect its verified primary source and live VaR delta.",
    },
    {
      tab: "network",
      target: "#tab-network",
      title: "Network & Modes (IQ1)",
      desc: "Analyze 70 months of regional cargo flows (Europe, North Atlantic, Asia) and the Belly Air vs. Road Feeder Service (RFS) split.",
      tryText: "Try clicking 24M / 12M zoom controls or switching Belly vs. RFS to % Share.",
    },
    {
      tab: "posti",
      target: "#tab-posti",
      title: "Posti Correlator (IQ2)",
      desc: "Evaluate complete-quarter co-movement (N = 23, excluding partial Q4 2026) linking Finnair cargo to Posti parcels and EBIT margin.",
      tryText: "Hover scatter points and quarterly bars to inspect exact quarter telemetry.",
    },
    {
      tab: "forecast",
      target: "#tab-forecast",
      title: "Forecast, Carbon & Risks (IQ3)",
      desc: "Inspect benchmarked Fourier Ridge forecasts, pulsing deseasonalized anomalies, corridor-segmented GLEC v3.2 / EU ETS savings, and dynamic risk scoring.",
      tryText: "Click the 2024-02-01 anomaly chip below the chart to snap the crosshair onto the disruption.",
    },
    {
      tab: "governance",
      target: "#tab-governance",
      title: "Security & Dual Audit Logs (IQ5)",
      desc: "Verify all 12 OWASP ASVS 5.0 controls alongside live role-scoped SecurityAuditLog and AiAuditLog SQLite records.",
      tryText: "You are ready to explore — click Finish Tour or open Guide in the topbar anytime.",
    },
  ];

  const guideState = {
    activeTab: "mission",
    ribbonCollapsed: true, // Collapsed by default so content leads above the fold
    drawerTab: "sections",
    tourIndex: -1,
    highlightedEl: null,
    wired: false,
  };

  function getActiveGuide(tabKey) {
    const base = SECTION_GUIDES[tabKey] || SECTION_GUIDES.mission;
    const fi = window.AeroPostI18n && window.AeroPostI18n.getLang() === "fi";
    if (!fi || !SECTION_GUIDES_FI[tabKey]) return base;
    return Object.assign({}, base, SECTION_GUIDES_FI[tabKey]);
  }

  function renderSectionRibbon(tabKey) {
    guideState.activeTab = tabKey;
    const g = getActiveGuide(tabKey);
    if ($("guide-sec-title")) $("guide-sec-title").textContent = g.title;
    if ($("guide-sec-purpose")) $("guide-sec-purpose").textContent = g.purpose;

    const stepsHost = $("guide-sec-steps");
    if (stepsHost) {
      stepsHost.innerHTML = g.steps
        .map(
          (st, idx) => `<div class="guide-step-card">
            <span class="guide-step-num">${idx + 1}</span>
            <div class="guide-step-text"><strong>${esc(st.head.replace(/^\d+\.\s*/, ""))}</strong>${esc(st.text)}</div>
          </div>`
        )
        .join("");
    }

    const tipHost = $("guide-sec-tip");
    if (tipHost) {
      tipHost.innerHTML =
        `<span>${esc(g.tip)}</span>` +
        `<button type="button" id="btn-guide-try" class="guide-try-btn">${esc(g.tryLabel)}</button>`;
      const tryBtn = $("btn-guide-try");
      if (tryBtn && typeof g.tryAction === "function") {
        tryBtn.addEventListener("click", g.tryAction);
      }
    }
  }

  function switchAppTab(tabKey) {
    const btn = document.querySelector(`.tab-btn[data-tab="${tabKey}"]`);
    if (btn) btn.click();
  }

  function renderDrawerContent(section) {
    guideState.drawerTab = section;
    document.querySelectorAll("#guide-drawer-tabs .gd-tab").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-gd") === section);
    });

    const host = $("guide-drawer-content");
    if (!host) return;

    if (section === "sections") {
      const order = ["mission", "command", "strategy", "riskmgr", "network", "posti", "forecast", "copilot", "governance"];
      const fi = window.AeroPostI18n && window.AeroPostI18n.getLang() === "fi";
      const openLbl = fi ? "Avaa osio →" : "Open →";
      host.innerHTML = order
        .map((key) => {
          const g = getActiveGuide(key);
          return `<div class="gd-card">
            <div class="gd-card-head">
              <h3 class="gd-card-title">${esc(g.title)}</h3>
              <button type="button" class="gd-jump-btn" data-jump="${key}">${openLbl}</button>
            </div>
            <p class="muted small">${esc(g.purpose)}</p>
            <ul class="gd-list">
              ${g.steps.map((s) => `<li><strong>${esc(s.head)}:</strong> ${esc(s.text)}</li>`).join("")}
            </ul>
          </div>`;
        })
        .join("");

      host.querySelectorAll(".gd-jump-btn").forEach((b) => {
        b.addEventListener("click", () => {
          const t = b.getAttribute("data-jump");
          closeDrawer();
          switchAppTab(t);
        });
      });
    } else if (section === "controls") {
      host.innerHTML = `
        <div class="gd-card">
          <h3 class="gd-card-title">User Roles &amp; Permissions (OWASP ASVS 5.0 RBAC)</h3>
          <ul class="gd-list">
            <li><strong>Read-Only Guest:</strong> Full read access to all 9 modules, 50K Explorer, ML Simulator, stress tests, and deterministic Offline Copilot. Admin write routes return audited HTTP 403.</li>
            <li><strong>Analyst (analyst@posti.demo + TOTP 2FA):</strong> Full analytics, Copilot, Risk Register create/mitigate, and own-session scoped audit logs.</li>
            <li><strong>Admin (admin@posti.demo + TOTP 2FA):</strong> Full privileges including GDPR-scanned CSV Upload, Baseline Reset, Risk delete, and global audit trail visibility.</li>
          </ul>
        </div>
        <div class="gd-card">
          <h3 class="gd-card-title">Scenario &amp; Data Controls Drawer</h3>
          <ul class="gd-list">
            <li><strong>Scenario Presets:</strong> One-click stress presets (Baseline, −25% Shock, 20% EU RFS, €140/t ETS) synced between the drawer and inline macro bar.</li>
            <li><strong>What-If Sliders:</strong> Forecast Horizon (6–36M), Capacity Shock (−40% to +40%), Intra-EEA Air-to-RFS Shift (0–30%), EU ETS Price (€30–€200/t), and Posti Hub Share (5–50%).</li>
            <li><strong>GDPR Art. 25 Guard:</strong> Upload clean CSVs or run the built-in PII rejection test (HTTP 422 / HTTP 403) logged to <code>SecurityAuditLog</code>.</li>
          </ul>
        </div>`;
    } else if (section === "glossary") {
      host.innerHTML = `
        <div class="gd-card">
          <h3 class="gd-card-title">Analytics &amp; Machine Learning Metrics</h3>
          <ul class="gd-list">
            <li><strong>MAPE:</strong> Mean Absolute Percentage Error on the 12-month out-of-sample holdout (lower is better; Gradient Boosting achieves 3.82%).</li>
            <li><strong>MASE:</strong> Mean Absolute Scaled Error benchmarked against 12M Seasonal Naive; MASE &lt; 1.0 beats naive seasonality.</li>
            <li><strong>P10 / P50 / P90 Bands:</strong> 500 bootstrapped Monte Carlo trajectories quantifying downside, median, and upside uncertainty.</li>
            <li><strong>ROC-AUC (50K Classifier):</strong> Chronological 40k/10k holdout score (0.552), honestly illustrating why exogenous strikes require ISO 31000 stress testing.</li>
          </ul>
        </div>
        <div class="gd-card">
          <h3 class="gd-card-title">Sustainability, Risk &amp; Security Standards</h3>
          <ul class="gd-list">
            <li><strong>GLEC v3.2 / ISO 14083:</strong> Separates extra-EEA belly air (ICAO CORSIA) from intra-EEA belly air (EU ETS) and RFS electric/bio road feeders.</li>
            <li><strong>ISO 31000:2018:</strong> Inherent vs. residual Likelihood × Impact (1–25) scoring coupled with Black-Swan euro Value-at-Risk shocks.</li>
            <li><strong>OWASP ASVS 5.0 Level 2:</strong> 600k PBKDF2, 160-bit TOTP 2FA, HttpOnly revocable JWTs, Double-Submit CSRF, strict zero-CDN CSP, and RBAC.</li>
          </ul>
        </div>`;
    } else if (section === "demo") {
      host.innerHTML = `
        <div class="gd-card">
          <h3 class="gd-card-title">5-Minute Executive &amp; Thesis Defense Script</h3>
          <ul class="gd-list">
            <li><strong>0:00 – 0:45 · Entry &amp; Mission:</strong> Show the split 2FA portal, enter via Read-Only Guest, and switch Stakeholder Lenses in Mission Brief.</li>
            <li><strong>0:45 – 1:45 · 50K Command Center:</strong> Click JFK or NRT on the Helsinki route map to cross-filter 50,000 SQLite manifests live and inspect Q4 seasonality on the heatmap.</li>
            <li><strong>1:45 – 2:45 · AI ML Strategy:</strong> Toggle Path B vs. Path D, hover the 500-path Monte Carlo fan, note Gradient Boosting (3.82%) vs. Seasonal Naive (4.52%), and run live inference.</li>
            <li><strong>2:45 – 3:45 · ISO 31000 Risk Manager:</strong> Trigger Airspace Escalation (+€24.5M VaR) and toggle Inherent vs. Residual on the 5×5 matrix.</li>
            <li><strong>3:45 – 5:00 · Copilot &amp; Security:</strong> Run Adversarial Refusal in Strategy Copilot, then open Security &amp; Audit and click Test GDPR Guard to inspect live SQL audit logs.</li>
          </ul>
        </div>`;
    }
  }

  function openDrawer(tab = "sections") {
    $("guide-backdrop").classList.remove("hidden");
    $("guide-drawer").classList.remove("hidden");
    renderDrawerContent(tab);
  }

  function closeDrawer() {
    $("guide-backdrop").classList.add("hidden");
    $("guide-drawer").classList.add("hidden");
  }

  function clearTourHighlight() {
    if (guideState.highlightedEl) {
      guideState.highlightedEl.classList.remove("tour-highlight");
      guideState.highlightedEl = null;
    }
  }

  function renderTourStep(idx) {
    clearTourHighlight();
    if (idx < 0 || idx >= TOUR_STEPS.length) {
      endTour();
      return;
    }
    guideState.tourIndex = idx;
    const step = TOUR_STEPS[idx];
    switchAppTab(step.tab);

    $("tour-card").classList.remove("hidden");
    $("tour-step-badge").textContent = `STEP ${idx + 1} OF ${TOUR_STEPS.length}`;
    $("tour-title").textContent = step.title;
    $("tour-desc").textContent = step.desc;
    $("tour-try").textContent = step.tryText;

    $("btn-tour-prev").disabled = idx === 0;
    $("btn-tour-next").textContent = idx === TOUR_STEPS.length - 1 ? "Finish Tour" : "Next →";

    $("tour-dots").innerHTML = TOUR_STEPS.map(
      (_, i) => `<span class="tour-dot ${i === idx ? "active" : ""}"></span>`
    ).join("");

    setTimeout(() => {
      const target = document.querySelector(step.target);
      if (target) {
        target.classList.add("tour-highlight");
        guideState.highlightedEl = target;
        target.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }, 60);
  }

  function startTour() {
    closeDrawer();
    renderTourStep(0);
  }

  function endTour() {
    clearTourHighlight();
    guideState.tourIndex = -1;
    $("tour-card").classList.add("hidden");
  }

  function wireEvents() {
    if (guideState.wired) return;
    guideState.wired = true;

    const openTop = $("btn-open-guide");
    if (openTop) openTop.addEventListener("click", () => openDrawer("sections"));

    const openInline = $("btn-open-guide-inline");
    if (openInline) openInline.addEventListener("click", () => openDrawer("sections"));

    const closeBtn = $("btn-close-guide");
    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);

    const backdrop = $("guide-backdrop");
    if (backdrop) backdrop.addEventListener("click", closeDrawer);

    const toggleRibbon = $("btn-toggle-guide");
    if (toggleRibbon) {
      toggleRibbon.addEventListener("click", () => {
        guideState.ribbonCollapsed = !guideState.ribbonCollapsed;
        $("guide-sec-body").classList.toggle("hidden", guideState.ribbonCollapsed);
        const fi = window.AeroPostI18n && window.AeroPostI18n.getLang() === "fi";
        toggleRibbon.textContent = fi
          ? guideState.ribbonCollapsed ? "Näytä opas" : "Piilota"
          : guideState.ribbonCollapsed ? "Show Guide" : "Hide Guide";
      });
    }

    document.querySelectorAll("#guide-drawer-tabs .gd-tab").forEach((btn) => {
      btn.addEventListener("click", () => renderDrawerContent(btn.getAttribute("data-gd")));
    });

    const startInline = $("btn-start-tour");
    if (startInline) startInline.addEventListener("click", startTour);

    const startDrawer = $("btn-drawer-tour");
    if (startDrawer) startDrawer.addEventListener("click", startTour);

    const closeTourBtn = $("btn-tour-close");
    if (closeTourBtn) closeTourBtn.addEventListener("click", endTour);

    const prevTourBtn = $("btn-tour-prev");
    if (prevTourBtn) prevTourBtn.addEventListener("click", () => renderTourStep(guideState.tourIndex - 1));

    const nextTourBtn = $("btn-tour-next");
    if (nextTourBtn) {
      nextTourBtn.addEventListener("click", () => {
        if (guideState.tourIndex >= TOUR_STEPS.length - 1) endTour();
        else renderTourStep(guideState.tourIndex + 1);
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeDrawer();
        endTour();
      }
    });

    window.addEventListener("aeropost:langchange", () => {
      renderSectionRibbon(guideState.activeTab);
      if (!$("guide-drawer").classList.contains("hidden")) {
        renderDrawerContent(guideState.drawerTab);
      }
    });
  }

  window.AeroPostGuide = {
    init(initialTab = "mission") {
      wireEvents();
      renderSectionRibbon(initialTab);
    },
    setTab(tabKey) {
      wireEvents();
      renderSectionRibbon(tabKey);
    },
    openManual: openDrawer,
    startTour,
  };
})();
