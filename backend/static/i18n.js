/* AeroPost AI v2.7 — Bilingual EN / FI Localization, Theme Manager & Shared Chart Palette
 * Stores non-sensitive UI preferences in sessionStorage only (keeps localStorage 100% empty per ASVS 5.0).
 * Zero inline style="..." attributes (100% strict zero-CDN CSP safe).
 */

(function () {
  "use strict";

  const STORAGE_THEME = "aeropost_ui_theme";
  const STORAGE_LANG = "aeropost_ui_lang";

  const pref = {
    theme: "light", // "light" | "dark"
    lang: "en",     // "en" | "fi"
  };

  try {
    const savedTheme = sessionStorage.getItem(STORAGE_THEME);
    if (savedTheme === "dark" || savedTheme === "light") pref.theme = savedTheme;
    const savedLang = sessionStorage.getItem(STORAGE_LANG);
    if (savedLang === "fi" || savedLang === "en") pref.lang = savedLang;
  } catch (_e) {
    // Ignore restricted storage contexts
  }

  /* ---------------- Shared Light / Dark SVG Chart Palette ---------------- */
  function getChartPalette() {
    const dark = pref.theme === "dark";
    if (dark) {
      return {
        dark: true,
        fontSans: '"IBM Plex Sans", sans-serif',
        fontMono: '"IBM Plex Mono", monospace',
        bg: "#13161c",
        surface: "#1a1e26",
        well: "#1a1e26",
        grid: "#252a34",
        gridSubtle: "#1d212a",
        axis: "#8790a2",
        ink: "#f0f2f5",
        inkSecondary: "#a1a9b8",
        inkMuted: "#70798b",
        accent: "#6c9bff",
        accentAlt: "#4b7be5",
        signal: "#ea8440",
        teal: "#2dd4bf",
        green: "#34d399",
        red: "#f87171",
        amber: "#f5b942",
        slate: "#8790a2",
        ringTrack: "#262b36",
        barTrack: "#232833",
        strokeOnFill: "#13161c",
        tipBg: "#0d0f13",
        tipBorder: "#323846",
        tipTitle: "#f0f2f5",
        tipText: "#b8c0ce",
        mapOcean: "#0e1117",
        mapLand: "#1a202c",
        mapLandStroke: "#2b3445",
        mapGrid: "#1c2230",
        mapLabel: "#cbd5e1",
        helFill: "#ea8440",
        helText: "#0b0c0f",
        heatEmpty: "#1b1f27",
        heatStops: [
          [28, 38, 60],
          [42, 74, 138],
          [82, 128, 218],
          [234, 132, 64],
        ],
        donutColors: ["#6c9bff", "#ea8440", "#2dd4bf", "#4b7be5", "#8790a2", "#34d399"],
      };
    }
    return {
      dark: false,
      fontSans: '"IBM Plex Sans", sans-serif',
      fontMono: '"IBM Plex Mono", monospace',
      bg: "#ffffff",
      surface: "#ffffff",
      well: "#f4f4f0",
      grid: "#e6e6e0",
      gridSubtle: "#efefea",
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
      ringTrack: "#e5e5df",
      barTrack: "#e7e7e1",
      strokeOnFill: "#ffffff",
      tipBg: "#14171d",
      tipBorder: "#2c3240",
      tipTitle: "#ffffff",
      tipText: "#cbd5e1",
      mapOcean: "#f0f2f5",
      mapLand: "#dfe4ec",
      mapLandStroke: "#c6cfdc",
      mapGrid: "#e2e6ee",
      mapLabel: "#273043",
      helFill: "#16337a",
      helText: "#ffffff",
      heatEmpty: "#f1f1ec",
      heatStops: [
        [226, 234, 248],
        [118, 150, 214],
        [22, 51, 122],
        [194, 83, 10],
      ],
      donutColors: ["#16337a", "#c2530a", "#0f6b64", "#3b6fd4", "#64748b", "#157347"],
    };
  }

  function notify(msg, kind = "info") {
    const host = document.getElementById("toast-stack");
    if (!host) return;
    const el = document.createElement("div");
    el.className = "toast-item toast-" + kind;
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  const TAB_TITLES = {
    mission: ["Mission Brief", "Missiomuistio"],
    command: ["50K Command Center", "50K Komentokeskus"],
    strategy: ["AI ML Strategy", "Tekoälystrategia"],
    riskmgr: ["Risk Manager", "Riskienhallinta"],
    network: ["Network & Modes (IQ1)", "Verkosto & Muodot (IQ1)"],
    posti: ["Posti Correlator (IQ2)", "Posti-korrelaatio (IQ2)"],
    forecast: ["Forecast & Carbon (IQ3)", "Ennuste & Hiili (IQ3)"],
    copilot: ["Strategy Copilot (IQ4)", "Tekoäly-Copilot (IQ4)"],
    governance: ["Security & Audit (IQ5)", "Tietoturva & Lokit (IQ5)"],
  };

  /* ---------------- Comprehensive EN / FI UI Dictionary ---------------- */
  const SELECTOR_DICT = [
    // Login Portal
    ["#login-sub", "Finnair Air Cargo & Posti Group Decision Support System", "Finnair Cargon ja Posti Groupin päätöksenteon tukijärjestelmä"],
    ["#step-pill-1", "1. PBKDF2 Auth", "1. PBKDF2-tunnistus"],
    ["#step-pill-2", "2. 160-Bit TOTP QR", "2. 160-bit TOTP QR"],
    [".step-track .step-pill:nth-child(5)", "3. HttpOnly Session", "3. HttpOnly-istunto"],
    ['label[for="login-email"]', "Corporate Email", "Yrityssähköposti"],
    ['label[for="login-password"]', "Password (PBKDF2-HMAC-SHA256 · 600,000 iterations)", "Salasana (PBKDF2-HMAC-SHA256 · 600 000 iteraatiota)"],
    ["#btn-fill-admin", "Fill Admin Sandbox", "Täytä Admin-tunnus"],
    ["#btn-fill-analyst", "Fill Analyst Sandbox", "Täytä Analyytikko-tunnus"],
    ["#btn-step1", "Continue to RFC 6238 TOTP 2FA →", "Jatka RFC 6238 TOTP 2FA -vaiheeseen →"],
    ["#btn-back-step1", "← Back", "← Takaisin"],
    ["#btn-step2", "Verify 2FA & Sign In", "Vahvista 2FA ja kirjaudu"],
    [".divider span", "Thesis Grading & Advisor Shortcut", "Opinnäytetyön ohjaajan pikakatselu"],
    ["#btn-guest-demo", "Thesis Advisor Quick Preview (Read-Only Guest)", "Opinnäytetyön ohjaajan pikakatselu (Vain luku)"],
    [".demo-title", "Local Sandbox Credentials (160-Bit RFC 6238 TOTP)", "Paikalliset testitunnukset (160-bit RFC 6238 TOTP)"],

    // Nav Groups
    ['[data-i18n-group="overview"]', "Overview", "Yleiskatsaus"],
    ['[data-i18n-group="intelligence"]', "Strategy & Risk", "Strategia & Riskit"],
    ['[data-i18n-group="analytics"]', "Macro Analytics", "Makroanalytiikka"],
    ['[data-i18n-group="governance"]', "Governance", "Hallinta"],

    // All 9 Nav Items (targeting .nav-label so SVG icons remain untouched)
    ['.tab-btn[data-tab="mission"] .nav-label', "Mission Brief", "Missiomuistio"],
    ['.tab-btn[data-tab="command"] .nav-label', "50K Command Center", "50K Komentokeskus"],
    ['.tab-btn[data-tab="strategy"] .nav-label', "AI ML Strategy", "Tekoälystrategia"],
    ['.tab-btn[data-tab="riskmgr"] .nav-label', "Risk Manager", "Riskienhallinta"],
    ['.tab-btn[data-tab="network"] .nav-label', "Network & Modes", "Verkosto & Muodot"],
    ['.tab-btn[data-tab="posti"] .nav-label', "Posti Correlator", "Posti-korrelaatio"],
    ['.tab-btn[data-tab="forecast"] .nav-label', "Forecast & Carbon", "Ennuste & Hiili"],
    ['.tab-btn[data-tab="copilot"] .nav-label', "Strategy Copilot", "Tekoäly-Copilot"],
    ['.tab-btn[data-tab="governance"] .nav-label', "Security & Audit", "Tietoturva & Lokit"],
    [".rail-util-label", "Scenarios & CSV", "Skenaariot & CSV"],

    // Topbar
    ["#btn-open-scenarios .ctrl-label", "Scenarios", "Skenaariot"],
    ["#btn-open-mission .ctrl-label", "Brief", "Muistio"],
    ["#btn-open-guide .ctrl-label", "Guide", "Opas"],
    ["#btn-export-json .ctrl-label", "JSON", "JSON"],

    // Scenario Drawer & Inline Macro Toolbar
    ["#scenario-drawer .guide-drawer-title", "Scenario & Data Controls", "Skenaario- ja dataohjaimet"],
    ["#btn-close-scenarios", "Close", "Sulje"],
    [".sidebar .side-section:nth-of-type(1) .side-heading", "12-Scenario Reference Library", "12 referoitua skenaariota"],
    [".sidebar .side-section:nth-of-type(2) .side-heading", "What-If Scenario Controls", "What-If -skenaario-ohjaimet"],
    [".sidebar .slider-group:nth-of-type(1) .slider-label span", "Forecast Horizon", "Ennustejakso"],
    [".sidebar .slider-group:nth-of-type(2) .slider-label span", "Finnair Capacity Shock", "Finnairin kapasiteettishokki"],
    [".sidebar .slider-group:nth-of-type(3) .slider-label span", "Intra-EEA Air → RFS Shift", "ETA-lento → RFS-siirtymä"],
    [".sidebar .slider-group:nth-of-type(4) .slider-label span", "EU ETS Carbon Price", "EU ETS -hiilihinta"],
    [".sidebar .slider-group:nth-of-type(5) .slider-label span", "Posti Hub Cargo Share", "Postin osuus HUB-rahdista"],
    [".sidebar .side-section:nth-of-type(3) .side-heading", "Data Ingestion & GDPR Guard", "Datan tuonti & GDPR-suoja"],
    [".upload-zone span", "Upload Clean CSV Dataset", "Lataa puhdas CSV-aineisto"],
    ["#btn-test-gdpr", "Test GDPR PII Rejection (HTTP 422)", "Testaa GDPR PII -esto (HTTP 422)"],
    ["#btn-reset-db", "Reset 70-Month Baseline", "Palauta 70 kk perusaineisto"],
    ["#btn-inline-sliders", "All 12 & Sliders…", "Kaikki 12 & Säätimet…"],
    ["#macro-scen-lbl", "Scenario (12)", "Skenaario (12)"],
    ["#btn-macro-reset-base", "Baseline", "Perustaso"],
    ["#btn-macro-jump-risk", "Stress in Risk Manager →", "Avaa Riskienhallinnassa →"],

    // Top 4 Macro KPI Strip Labels
    ["#macro-kpi-strip .kpi-card:nth-child(1) .kpi-title", "Finnair Cargo (Latest 12M)", "Finnair-lentorahti (viim. 12 kk)"],
    ["#macro-kpi-strip .kpi-card:nth-child(2) .kpi-title", "Belly vs. RFS Modal Split", "Vatsarahti vs. RFS-jakauma"],

    // Section Guide Ribbon chrome
    [".guide-badge", "Guide", "Opas"],
    ["#btn-start-tour", "Tour", "Kierros"],
    ["#btn-open-guide-inline", "Manual", "Käsikirja"],

    // Mission Note Tab
    [".mission-headline", "De-Risking & Decarbonizing Nordic Air-to-Post Logistics", "Pohjoismaisen lento- ja postilogistiikan riskienhallinta ja vähähiilisyys"],
    [".mission-lens-lbl", "Perspective", "Näkökulma"],
    ['.ms-lens-btn[data-lens="executive"]', "Executive Boardroom", "Johtoryhmä"],
    ['.ms-lens-btn[data-lens="posti"]', "Posti Group Operations", "Posti Group -operointi"],
    ['.ms-lens-btn[data-lens="finnair"]', "Finnair Cargo Network", "Finnair Cargo -verkosto"],
    ['.ms-lens-btn[data-lens="examiner"]', "Haaga-Helia Evaluator", "Haaga-Helia -arvioija"],
    ["#btn-ms-copy", "Copy Brief", "Kopioi muistio"],
    ["#btn-ms-download", "Export .md", "Vie .md"],
    ["#btn-ms-reset-note", "Restore Default", "Palauta oletus"],
    ["#btn-ms-jump-strategy", "Open AI ML Strategy →", "Avaa Tekoälystrategia →"],
    ["#btn-ms-jump-risk", "Open Risk Manager →", "Avaa Riskienhallinta →"],
    ["#btn-ms-jump-cmd", "Open 50K Command Center →", "Avaa 50K Komentokeskus →"],

    // Mission Quick Drawer
    ["#mission-drawer .guide-drawer-title", "Project Mission & Impact", "Projektin missio ja yritysvaikutus"],
    ["#btn-ms-drawer-full", "Full View →", "Koko näkymä →"],
    ["#btn-close-mission", "Close", "Sulje"],
    ['#ms-drawer-lenses .gd-tab[data-dlens="executive"]', "Boardroom", "Johto"],
    ['#ms-drawer-lenses .gd-tab[data-dlens="posti"]', "Posti Group", "Posti Group"],
    ['#ms-drawer-lenses .gd-tab[data-dlens="finnair"]', "Finnair Cargo", "Finnair Cargo"],
    ['#ms-drawer-lenses .gd-tab[data-dlens="examiner"]', "Evaluator", "Arvioija"],
    ["#btn-ms-drawer-copy", "Copy Brief", "Kopioi muistio"],
    ["#btn-ms-drawer-dl", "Export .md", "Vie .md"],

    // Risk Manager Tab
    ["#tab-riskmgr .ai-headline", "Supply Chain Risk Manager", "Toimitusketjun riskienhallinta"],
    [".rm-stress-lbl", "Stress & Resilience Scenarios (12)", "Stressi- ja resilienssiskenaariot (12)"],
    ["#btn-rm-sync-macro", "Sync to Macro Model →", "Synkronoi makromalliin →"],
    ['#rm-domain-filter [data-rdom="ALL"]', "All 12", "Kaikki 12"],
    ['#rm-domain-filter [data-rdom="Geopolitical"]', "Geopolitical", "Geopolitiikka"],
    ['#rm-domain-filter [data-rdom="Operations"]', "Operations", "Operointi"],
    ['#rm-domain-filter [data-rdom="Climate & Policy"]', "Climate & Policy", "Ilmasto & EU"],
    ['#rm-domain-filter [data-rdom="Commercial"]', "Commercial", "Kaupallinen"],
    ["#rm-export-csv", "Export Risk CSV", "Vie riski-CSV"],
    ['#rm-matrix-mode .seg-btn[data-mmode="residual"]', "Residual", "Jäännösriski"],
    ['#rm-matrix-mode .seg-btn[data-mmode="inherent"]', "Inherent", "Luontainen"],
    ["#btn-rm-toggle-new", "+ Log Risk", "+ Kirjaa riski"],

    // AI ML Strategy Tab
    ['#ml-fan-metric .seg-btn[data-fmetric="tons"]', "Cargo Tonnage (t)", "Rahtitonnit (t)"],
    ['#ml-fan-metric .seg-btn[data-fmetric="rev"]', "Revenue (€M)", "Liikevaihto (M€)"],
    ['#ml-fan-metric .seg-btn[data-fmetric="ebit"]', "Posti EBIT (%)", "Posti EBIT (%)"],
    ["#btn-run-sim", "Run Live ML Inference", "Aja reaaliaikainen ML-ennuste"],

    // 50K Command Center Tab
    [".cmd-title", "50,000-Manifest Command Center", "50 000 rahtikirjan komentokeskus"],
    ["#bd-reset-filters", "Reset Filters", "Nollaa suodattimet"],
    ["#bd-export-csv", "Export CSV", "Vie CSV"],
    ['#bd-map-mode [data-bmap="3d"]', "3D Globe", "3D-maapallo"],
    ['#bd-map-mode [data-bmap="2d"]', "2D Map", "2D-kartta"],
    ['#rm-matrix-view [data-mview="3d"]', "3D Towers", "3D-tornit"],
    ['#rm-matrix-view [data-mview="2d"]', "2D Matrix", "2D-matriisi"],
    ['#ml-quad-view [data-qview="3d"]', "3D Cube", "3D-kuutio"],
    ['#ml-quad-view [data-qview="2d"]', "2D Plot", "2D-kaavio"],

    // Copilot Tab
    ["#btn-copilot-send", "Generate Grounded Executive Briefing", "Luo tietopohjainen johtoryhmätiivistelmä"],
    ["#btn-copy-json", "Copy JSON", "Kopioi JSON"],
    ['#cop-inspect-tabs [data-ctab="proof"]', "Proof Tree", "Todistekortit"],
    ['#cop-inspect-tabs [data-ctab="json"]', "Verified JSON", "Varmennettu JSON"],
    ['#cop-inspect-tabs [data-ctab="redteam"]', "Red-Team Lab", "Red-Team -testi"],
    ["#btn-cop-export", "Export .md", "Vie .md"],
    ["#btn-cop-clear", "Clear", "Tyhjennä"],

    // User Guide Drawer
    ["#guide-drawer .guide-drawer-title", "Platform Guide & Reference", "Käyttöopas ja ohjeistus"],
    ["#btn-drawer-tour", "Start 9-Step Tour", "Aloita 9-vaiheinen kierros"],
    ["#btn-close-guide", "Close", "Sulje"],
    ['#guide-drawer-tabs .gd-tab[data-gd="sections"]', "All 9 Sections", "Kaikki 9 osiota"],
    ['#guide-drawer-tabs .gd-tab[data-gd="controls"]', "Controls & Roles", "Ohjaimet & Roolit"],
    ['#guide-drawer-tabs .gd-tab[data-gd="glossary"]', "Glossary", "Sanasto"],
    ['#guide-drawer-tabs .gd-tab[data-gd="demo"]', "5-Min Script", "5 min esitysohje"],
  ];

  function updatePresetButtons() {
    const map = {
      baseline: ["Baseline", "Perustaso"],
      shock: ["−25% Shock", "−25 % Shokki"],
      green: ["20% EU RFS", "20 % EU RFS"],
      ets: ["€140/t ETS", "140 €/t ETS"],
    };
    const idx = pref.lang === "fi" ? 1 : 0;
    document.querySelectorAll(".preset-btn").forEach((btn) => {
      const key = btn.getAttribute("data-preset");
      if (map[key]) btn.textContent = map[key][idx];
    });
  }

  function applyTheme(theme, silent = false) {
    pref.theme = theme === "dark" ? "dark" : "light";
    if (pref.theme === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    try {
      sessionStorage.setItem(STORAGE_THEME, pref.theme);
    } catch (_e) {}

    updateToggleButtons();
    window.dispatchEvent(new CustomEvent("aeropost:themechange", { detail: { theme: pref.theme } }));
    if (!silent) {
      const msg =
        pref.lang === "fi"
          ? pref.theme === "dark" ? "Tumma teema käytössä" : "Vaalea teema käytössä"
          : pref.theme === "dark" ? "Obsidian dark theme enabled" : "Nordic light theme enabled";
      notify(msg, "info");
    }
  }

  function applyLanguage(lang, silent = false) {
    pref.lang = lang === "fi" ? "fi" : "en";
    document.documentElement.setAttribute("lang", pref.lang);
    try {
      sessionStorage.setItem(STORAGE_LANG, pref.lang);
    } catch (_e) {}

    const colIdx = pref.lang === "fi" ? 2 : 1;
    SELECTOR_DICT.forEach((row) => {
      const el = document.querySelector(row[0]);
      if (el) el.textContent = row[colIdx];
    });
    updatePresetButtons();

    // Update topbar title for active tab
    const activeTabBtn = document.querySelector(".tab-btn.active");
    const activeKey = activeTabBtn ? activeTabBtn.getAttribute("data-tab") : "mission";
    const titleEl = document.getElementById("topbar-page-title");
    if (titleEl && TAB_TITLES[activeKey]) {
      titleEl.textContent = TAB_TITLES[activeKey][pref.lang === "fi" ? 1 : 0];
    }

    const playBtn = document.getElementById("btn-animate-demo");
    if (playBtn && !playBtn.classList.contains("playing")) {
      playBtn.textContent = pref.lang === "fi" ? "Live-demo" : "Play Demo";
    }
    const toggleGuide = document.getElementById("btn-toggle-guide");
    const guideBody = document.getElementById("guide-sec-body");
    if (toggleGuide && guideBody) {
      const hidden = guideBody.classList.contains("hidden");
      toggleGuide.textContent =
        pref.lang === "fi"
          ? hidden ? "Näytä opas" : "Piilota"
          : hidden ? "Show Guide" : "Hide Guide";
    }

    updateToggleButtons();
    window.dispatchEvent(new CustomEvent("aeropost:langchange", { detail: { lang: pref.lang } }));
    if (!silent) {
      notify(pref.lang === "fi" ? "Kieli vaihdettu: Suomi (FI)" : "Language switched: English (EN)", "success");
    }
  }

  function updateToggleButtons() {
    document.querySelectorAll(".js-lang-toggle").forEach((btn) => {
      btn.textContent = pref.lang === "fi" ? "FI" : "EN";
    });
    document.querySelectorAll(".js-theme-toggle").forEach((btn) => {
      if (pref.theme === "dark") {
        btn.textContent = pref.lang === "fi" ? "Vaalea" : "Light";
      } else {
        btn.textContent = pref.lang === "fi" ? "Tumma" : "Dark";
      }
    });
  }

  function wireControls() {
    document.querySelectorAll(".js-theme-toggle").forEach((btn) => {
      btn.addEventListener("click", () => applyTheme(pref.theme === "dark" ? "light" : "dark"));
    });
    document.querySelectorAll(".js-lang-toggle").forEach((btn) => {
      btn.addEventListener("click", () => applyLanguage(pref.lang === "fi" ? "en" : "fi"));
    });
  }

  applyTheme(pref.theme, true);
  applyLanguage(pref.lang, true);
  wireControls();

  window.AeroPostTheme = {
    palette: getChartPalette,
    isDark: () => pref.theme === "dark",
  };

  window.AeroPostI18n = {
    getLang: () => pref.lang,
    getTheme: () => pref.theme,
    setLang: (l) => applyLanguage(l, false),
    setTheme: (t) => applyTheme(t, false),
    getTabTitle: (key) => (TAB_TITLES[key] ? TAB_TITLES[key][pref.lang === "fi" ? 1 : 0] : key),
    reapply: () => applyLanguage(pref.lang, true),
  };
})();
