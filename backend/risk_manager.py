"""
AeroPost AI v2.7 — ISO 31000 Enterprise Supply Chain Risk Manager & 12-Scenario Stress-Test Engine

Manages the persistent SQLite RiskRegisterItem table, evaluates Inherent vs. Residual exposure,
computes 5x5 Likelihood x Impact heatmap coordinates, runs 12 primary-source-referenced Nordic
air-cargo, geopolitical, climate-policy, infrastructure, and commercial scenarios, and exports
audit-ready RFC 4180 Risk Register CSV reports.
"""

from __future__ import annotations

import csv
import io
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from database import RiskRegisterItem, utc_now

RISK_CATEGORIES = [
    "Single-Carrier",
    "Geopolitical",
    "Operational",
    "Sustainability / EU ETS",
    "Financial",
    "Cyber / GDPR",
]

STRESS_SCENARIOS: Dict[str, Dict[str, Any]] = {
    "baseline": {
        "id": "baseline",
        "code": "SCN-01",
        "name": "Normal Baseline (2026 Posture)",
        "name_fi": "Perustaso (2026 nykytila)",
        "domain": "Baseline",
        "kind": "baseline",
        "reference_year": "2021–2026",
        "description": "Current Helsinki-Vantaa (HEL) air cargo, Road Feeder Service (RFS), and Posti sorting hub posture under standard €85/t EU ETS pricing.",
        "historical_basis": "70-month schema-aligned HEL cargo proxy (Jan 2021–Oct 2026: 162,503 t latest 12M, 66.6% belly / 33.4% RFS) calibrated to Finnair monthly traffic disclosures, Finavia freight series, and ICAP EU ETS benchmarks.",
        "source_citation": "Finnair Oyj Monthly Traffic Reports (2021–2025); Finavia Air Freight Statistics; Posti Group Annual Report; ICAP EU ETS Reference.",
        "macro_params": {
            "horizon_months": 12,
            "capacity_shock_pct": 0,
            "rfs_shift_pct": 5,
            "eu_ets_price_eur": 85,
            "posti_hub_share_pct": 15,
        },
        "cat_l_bump": {},
        "cat_i_bump": {},
        "exposure_mult": {},
    },
    "airspace": {
        "id": "airspace",
        "code": "SCN-02",
        "name": "Russian Airspace Closure & Polar Detour",
        "name_fi": "Venäjän ilmatilasulku & napareitti",
        "domain": "Geopolitical",
        "kind": "stress",
        "reference_year": "2022–2026",
        "description": "Prolonged polar/southern rerouting adds 10–40% (+1 to +4+ hrs) to Northeast Asia flight times, tightening HEL widebody belly payload and fuel margins.",
        "historical_basis": "Following the Feb 2022 airspace closure, HEL–Tokyo block times rose from ~9h to 12–13h, breaking 24-hour aircraft rotations and forcing Finnair to rebalance widebody capacity toward North America and Europe.",
        "source_citation": "Finnair Oyj Strategy & Traffic Disclosures (2022–2025); European Commission Aviation Airspace Restrictions (Feb 2022).",
        "macro_params": {
            "horizon_months": 18,
            "capacity_shock_pct": -25,
            "rfs_shift_pct": 10,
            "eu_ets_price_eur": 95,
            "posti_hub_share_pct": 15,
        },
        "cat_l_bump": {"Geopolitical": 2, "Single-Carrier": 1, "Financial": 1},
        "cat_i_bump": {"Geopolitical": 1},
        "exposure_mult": {"Geopolitical": 1.65, "Single-Carrier": 1.30, "Financial": 1.20},
    },
    "red_sea": {
        "id": "red_sea",
        "code": "SCN-03",
        "name": "Red Sea / Suez Sea-to-Air Surge",
        "name_fi": "Punaisenmeren mereltä ilmaan -piikki",
        "domain": "Geopolitical",
        "kind": "stress",
        "reference_year": "2024–2025",
        "description": "Suez maritime diversions around the Cape of Good Hope trigger rapid Asia–Europe sea-to-air freight conversion, squeezing HEL belly space and raising spot rates.",
        "historical_basis": "Red Sea shipping disruptions and e-commerce drove global full-year 2024 air cargo demand up +11.3% (+12.2% international CTKs; +18.4% YoY in Jan 2024), surpassing prior 2021 peak volumes.",
        "source_citation": "IATA Air Cargo Market Analysis — Full-Year 2024 & January 2024 Releases (IATA, 2024–2025).",
        "macro_params": {
            "horizon_months": 12,
            "capacity_shock_pct": 15,
            "rfs_shift_pct": 5,
            "eu_ets_price_eur": 95,
            "posti_hub_share_pct": 18,
        },
        "cat_l_bump": {"Operational": 1, "Single-Carrier": 1, "Geopolitical": 1},
        "cat_i_bump": {"Operational": 1},
        "exposure_mult": {"Operational": 1.25, "Single-Carrier": 1.22, "Financial": 1.15},
    },
    "winter_strike": {
        "id": "winter_strike",
        "code": "SCN-04",
        "name": "Finnish Port & Aviation Strikes",
        "name_fi": "Suomen satama- ja ilmailulakot",
        "domain": "Operations",
        "kind": "stress",
        "reference_year": "2024–2025",
        "description": "Coordinated Finnish port, rail freight, and Helsinki-Vantaa ground-handling industrial action disrupts cargo loading, flight schedules, and Baltic feeders.",
        "historical_basis": "SAK/AKT political strikes halted Finnish export/import ports for 4 weeks (Mar 11–Apr 8, 2024), while Finnish Aviation Union (IAU) industrial actions at HEL (May–Jul 2025, settled Jul 13, 2025) caused hundreds of Finnair cancellations.",
        "source_citation": "SAK / AKT Industrial Action Archive (Mar–Apr 2024); Finnair Oyj & Finnish Aviation Union (IAU) Disclosures (May–Jul 2025).",
        "macro_params": {
            "horizon_months": 12,
            "capacity_shock_pct": -30,
            "rfs_shift_pct": 15,
            "eu_ets_price_eur": 90,
            "posti_hub_share_pct": 15,
        },
        "cat_l_bump": {"Operational": 2, "Single-Carrier": 1},
        "cat_i_bump": {"Operational": 1},
        "exposure_mult": {"Operational": 1.60, "Single-Carrier": 1.25},
    },
    "arctic_freeze": {
        "id": "arctic_freeze",
        "code": "SCN-05",
        "name": "Arctic Deep Freeze & HEL De-Icing",
        "name_fi": "Arktinen pakkasjakso & jäänpoistoviiveet",
        "domain": "Operations",
        "kind": "stress",
        "reference_year": "2024",
        "description": "Prolonged sub-zero Arctic cold snaps create glycol de-icing queues, ramp ground-equipment faults, and Lapland-to-HEL feeder bottlenecks for pharma and mail.",
        "historical_basis": "Finland experienced its coldest January in nearly a decade in Jan 2024, falling to −44.3°C at Enontekiö airport (Jan 5, 2024), lengthening de-icing turnarounds and disrupting regional aviation schedules.",
        "source_citation": "Finnish Meteorological Institute (FMI) Winter Climate Review (Jan 2024); Finavia Helsinki-Vantaa Winter Operations Reports.",
        "macro_params": {
            "horizon_months": 12,
            "capacity_shock_pct": -15,
            "rfs_shift_pct": 5,
            "eu_ets_price_eur": 85,
            "posti_hub_share_pct": 15,
        },
        "cat_l_bump": {"Operational": 1, "Single-Carrier": 1},
        "cat_i_bump": {"Operational": 1},
        "exposure_mult": {"Operational": 1.32, "Single-Carrier": 1.15},
    },
    "baltic_cyber": {
        "id": "baltic_cyber",
        "code": "SCN-06",
        "name": "Baltic Subsea Cable & NIS2 Outage",
        "name_fi": "Itämeren kaapelivaurio & NIS2-häiriö",
        "domain": "Geopolitical",
        "kind": "stress",
        "reference_year": "2024–2025",
        "description": "Baltic subsea telecom/power cable disruption or cross-border customs EDI outage degrades manifest telemetry, cold-chain alerts, and automated parcel clearance.",
        "historical_basis": "Ruptures of the Finland–Germany C-Lion1 subsea telecom cable (Nov 2024) and Finland–Estonia Estlink 2 HVDC link (Dec 25, 2024) exposed Baltic digital/energy links governed by EU NIS2 transport continuity rules.",
        "source_citation": "Traficom / NCSC-FI Critical Infrastructure Advisories (2024–2025); Directive (EU) 2022/2555 (NIS2 Directive).",
        "macro_params": {
            "horizon_months": 12,
            "capacity_shock_pct": -10,
            "rfs_shift_pct": 10,
            "eu_ets_price_eur": 90,
            "posti_hub_share_pct": 15,
        },
        "cat_l_bump": {"Cyber / GDPR": 2, "Geopolitical": 1, "Operational": 1},
        "cat_i_bump": {"Cyber / GDPR": 1},
        "exposure_mult": {"Cyber / GDPR": 1.65, "Geopolitical": 1.20, "Operational": 1.18},
    },
    "ets_2026_full": {
        "id": "ets_2026_full",
        "code": "SCN-07",
        "name": "EU ETS 100% Aviation Auctioning (2026)",
        "name_fi": "EU ETS 100 % huutokauppa (2026)",
        "domain": "Climate & Policy",
        "kind": "stress",
        "reference_year": "2026–2028",
        "description": "Complete phase-out of free aviation EU ETS allowances from January 2026 plus steeper 4.3%/yr emissions cap reductions lift intra-EEA belly cargo compliance cost.",
        "historical_basis": "Under Fit for 55 Directive (EU) 2023/958, aviation free allocation fell 25% (2024) and 50% (2025), reaching 100% full auctioning on Jan 1, 2026 across intra-EEA/UK/CH flights (4.3%/yr linear cap cut; 4.4% from 2028).",
        "source_citation": "Directive (EU) 2023/958 amending Directive 2003/87/EC (EU ETS Aviation, Official Journal of the EU, May 2023).",
        "macro_params": {
            "horizon_months": 18,
            "capacity_shock_pct": -5,
            "rfs_shift_pct": 15,
            "eu_ets_price_eur": 115,
            "posti_hub_share_pct": 18,
        },
        "cat_l_bump": {"Sustainability / EU ETS": 1, "Financial": 1},
        "cat_i_bump": {"Sustainability / EU ETS": 1},
        "exposure_mult": {"Sustainability / EU ETS": 1.42, "Financial": 1.15},
    },
    "ets_shock": {
        "id": "ets_shock",
        "code": "SCN-08",
        "name": "€180/t Carbon & ReFuelEU SAF Shock",
        "name_fi": "180 €/t EU ETS & ReFuelEU SAF -shokki",
        "domain": "Climate & Policy",
        "kind": "stress",
        "reference_year": "2025–2030",
        "description": "Severe €180/t EUA allowance price spike compounded by escalating ReFuelEU Aviation SAF and synthetic e-SAF blending mandates on EU cargo hubs.",
        "historical_basis": "Regulation (EU) 2023/2405 mandates SAF blending at Union airports rising from 2% (2025) to 6% in 2030 (including 1.2% synthetic e-SAF), enforced by 90% anti-tankering rules and ≥2× shortfall penalties.",
        "source_citation": "Regulation (EU) 2023/2405 (ReFuelEU Aviation, Oct 2023); Directive (EU) 2023/958 (EU ETS Aviation).",
        "macro_params": {
            "horizon_months": 24,
            "capacity_shock_pct": -10,
            "rfs_shift_pct": 20,
            "eu_ets_price_eur": 180,
            "posti_hub_share_pct": 20,
        },
        "cat_l_bump": {"Sustainability / EU ETS": 2, "Financial": 1},
        "cat_i_bump": {"Sustainability / EU ETS": 1},
        "exposure_mult": {"Sustainability / EU ETS": 1.95, "Financial": 1.25},
    },
    "green_rfs_2030": {
        "id": "green_rfs_2030",
        "code": "SCN-09",
        "name": "Posti 2030 Fossil-Free Electric RFS",
        "name_fi": "Posti 2030 fossiiliton sähkö-RFS",
        "domain": "Climate & Policy",
        "kind": "resilience",
        "reference_year": "2025–2030",
        "description": "Decarbonization benchmark shifting 25% of intra-EEA short-haul belly cargo to electric & fossil-free RFS corridors, directly reducing EU ETS exposure and VaR.",
        "historical_basis": "Posti Group's SBTi-validated targets commit to 100% fossil-free road transport and −50% Scope 1–3 GHG by 2030 (vs. 2020; Net-Zero 2040). Under GLEC v3.2 / ISO 14083, RFS-Electric-HGV cuts WTW CO₂e intensity by 97.8% vs. intra-EEA belly air.",
        "source_citation": "Posti Group Sustainability Report & SBTi Climate Targets (2024–2025); Smart Freight Centre GLEC Framework v3.2 / ISO 14083:2023.",
        "macro_params": {
            "horizon_months": 24,
            "capacity_shock_pct": 5,
            "rfs_shift_pct": 25,
            "eu_ets_price_eur": 110,
            "posti_hub_share_pct": 20,
        },
        "cat_l_bump": {"Sustainability / EU ETS": -1},
        "cat_i_bump": {},
        "exposure_mult": {"Sustainability / EU ETS": 0.65, "Financial": 0.92},
    },
    "q4_surge": {
        "id": "q4_surge",
        "code": "SCN-10",
        "name": "Q4 Black Week & Christmas Surge",
        "name_fi": "Q4 Black Week- ja joulusesonkipiikki",
        "domain": "Commercial",
        "kind": "stress",
        "reference_year": "2023–2025",
        "description": "Peak Q4 Black Week and December cross-border e-commerce volumes strain HEL ULD allocations and Posti's five Finnish parcel sorting hubs simultaneously.",
        "historical_basis": "Posti Group peak-season disclosures report Black Week volumes reaching ~1.7 million parcels/week and climbing toward ~2 million parcels/week in peak pre-Christmas weeks, elevating sorting congestion and SLA risk.",
        "source_citation": "Posti Group Peak Season & Q4 Operational Releases (2023–2025).",
        "macro_params": {
            "horizon_months": 12,
            "capacity_shock_pct": 20,
            "rfs_shift_pct": 10,
            "eu_ets_price_eur": 90,
            "posti_hub_share_pct": 22,
        },
        "cat_l_bump": {"Operational": 2, "Cyber / GDPR": 1, "Financial": 1},
        "cat_i_bump": {"Operational": 1},
        "exposure_mult": {"Operational": 1.48, "Financial": 1.18, "Cyber / GDPR": 1.15},
    },
    "eu_customs_reform": {
        "id": "eu_customs_reform",
        "code": "SCN-11",
        "name": "EU Customs Reform & €150 Duty End",
        "name_fi": "EU:n tulliuudistus & 150 € rajan poisto",
        "domain": "Commercial",
        "kind": "stress",
        "reference_year": "2025–2028",
        "description": "Abolition of the €150 low-value duty exemption and stricter ICS2/importer-of-record controls dampen Asia–EU micro-parcel flow while raising customs hold risk.",
        "historical_basis": "EU imports of low-value (<€150) e-commerce parcels surged from 4.6B in 2024 to ~5.9B in 2025. EU Customs Reform ends the €150 exemption, with transitional €3 flat-rate duty measures starting Jul 1, 2026 ahead of the 2028 EU Customs Data Hub.",
        "source_citation": "European Commission E-Commerce Toolbox COM(2025) 37 final (Feb 5, 2025); Council of the EU Customs Reform Measures (2025–2026).",
        "macro_params": {
            "horizon_months": 18,
            "capacity_shock_pct": -15,
            "rfs_shift_pct": 10,
            "eu_ets_price_eur": 85,
            "posti_hub_share_pct": 15,
        },
        "cat_l_bump": {"Financial": 1, "Operational": 1, "Cyber / GDPR": 1},
        "cat_i_bump": {"Financial": 1},
        "exposure_mult": {"Financial": 1.38, "Operational": 1.20, "Cyber / GDPR": 1.12},
    },
    "dual_pivot_2028": {
        "id": "dual_pivot_2028",
        "code": "SCN-12",
        "name": "Finnair–Posti AI Dual-Pivot (24M)",
        "name_fi": "Finnair–Posti tekoäly-kaksoissiirtymä",
        "domain": "Commercial",
        "kind": "resilience",
        "reference_year": "2026–2028",
        "description": "Target 24-month resilience roadmap combining North Atlantic & pharma cold-chain expansion (+15%) with 25% electric RFS shift and 90-day Q4 BSA pre-booking.",
        "historical_basis": "Anchored in Finnair Cargo's ~31,000 m² COOL Nordic Cargo Hub (~37,000 m² total facility, incl. 3,000 m² pharma & 3,000 m² perishables zones) and Posti Group's 2030 fossil-free road logistics roadmap.",
        "source_citation": "Finnair Cargo COOL Nordic Cargo Hub Specifications (HEL); Posti Group Strategy & SBTi 2030 Roadmap.",
        "macro_params": {
            "horizon_months": 24,
            "capacity_shock_pct": 15,
            "rfs_shift_pct": 25,
            "eu_ets_price_eur": 95,
            "posti_hub_share_pct": 20,
        },
        "cat_l_bump": {"Single-Carrier": -1, "Sustainability / EU ETS": -1},
        "cat_i_bump": {},
        "exposure_mult": {"Single-Carrier": 0.80, "Sustainability / EU ETS": 0.70, "Operational": 0.90},
    },
}


def serialize_scenario_meta(s: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": s["id"],
        "code": s["code"],
        "name": s["name"],
        "name_fi": s["name_fi"],
        "domain": s["domain"],
        "kind": s["kind"],
        "reference_year": s["reference_year"],
        "description": s["description"],
        "historical_basis": s["historical_basis"],
        "source_citation": s["source_citation"],
        "macro_params": dict(s["macro_params"]),
    }


def list_scenarios() -> List[Dict[str, Any]]:
    return [serialize_scenario_meta(s) for s in STRESS_SCENARIOS.values()]

DEFAULT_RISKS: List[Dict[str, Any]] = [
    {
        "risk_code": "RSK-001",
        "title": "Finnair Belly Capacity Single-Carrier Concentration",
        "category": "Single-Carrier",
        "corridor_scope": "All Hubs",
        "owner": "VP Air Cargo",
        "inherent_likelihood": 5,
        "inherent_impact": 5,
        "residual_likelihood": 3,
        "residual_impact": 4,
        "financial_exposure_eur": 18_500_000.0,
        "mitigation_plan": "Maintain secondary Nordic/Baltic airlift agreements (ARN/TLL) and contractual 15% RFS surge capacity.",
        "mitigation_progress_pct": 62,
        "status": "Mitigating",
    },
    {
        "risk_code": "RSK-002",
        "title": "Northeast Asia Polar Airspace Closure & Rerouting",
        "category": "Geopolitical",
        "corridor_scope": "Asia",
        "owner": "Head of Network Planning",
        "inherent_likelihood": 4,
        "inherent_impact": 5,
        "residual_likelihood": 3,
        "residual_impact": 4,
        "financial_exposure_eur": 14_200_000.0,
        "mitigation_plan": "Rebalance widebody capacity toward North Atlantic (JFK/DFW/ORD) and maintain dynamic fuel/routing clauses.",
        "mitigation_progress_pct": 58,
        "status": "Escalated",
    },
    {
        "risk_code": "RSK-003",
        "title": "EU ETS Aviation Allowance & ReFuelEU SAF Escalation",
        "category": "Sustainability / EU ETS",
        "corridor_scope": "Europe",
        "owner": "Head of Sustainability",
        "inherent_likelihood": 4,
        "inherent_impact": 4,
        "residual_likelihood": 2,
        "residual_impact": 3,
        "financial_exposure_eur": 6_800_000.0,
        "mitigation_plan": "Shift 20–25% of intra-EEA European belly cargo onto RFS-Electric-HGV & BioDiesel road feeders.",
        "mitigation_progress_pct": 74,
        "status": "Mitigating",
    },
    {
        "risk_code": "RSK-004",
        "title": "Q4 Peak Helsinki-Vantaa & Vantaa-Hub Sorting Bottlenecks",
        "category": "Operational",
        "corridor_scope": "All Hubs",
        "owner": "Posti Hub Director",
        "inherent_likelihood": 5,
        "inherent_impact": 4,
        "residual_likelihood": 3,
        "residual_impact": 3,
        "financial_exposure_eur": 11_400_000.0,
        "mitigation_plan": "Pre-book Q4 Block Space Agreements (BSAs) 90 days ahead and pre-stage overflow sorting shifts in Lieto-Turku.",
        "mitigation_progress_pct": 68,
        "status": "Mitigating",
    },
    {
        "risk_code": "RSK-005",
        "title": "Nordic Winter Storm & Industrial Action Freight Halts",
        "category": "Operational",
        "corridor_scope": "Europe",
        "owner": "Director of Ground Ops",
        "inherent_likelihood": 4,
        "inherent_impact": 4,
        "residual_likelihood": 3,
        "residual_impact": 3,
        "financial_exposure_eur": 8_900_000.0,
        "mitigation_plan": "Dual-route Tallinn/Stockholm ferry-RFS contingencies and pre-approved customs clearance buffers.",
        "mitigation_progress_pct": 52,
        "status": "Open",
    },
    {
        "risk_code": "RSK-006",
        "title": "Pharma Cold-Chain Temperature Excursion on Widebodies",
        "category": "Operational",
        "corridor_scope": "North Atlantic",
        "owner": "Cold-Chain Quality Lead",
        "inherent_likelihood": 3,
        "inherent_impact": 5,
        "residual_likelihood": 2,
        "residual_impact": 4,
        "financial_exposure_eur": 9_600_000.0,
        "mitigation_plan": "Deploy active IoT thermal loggers on HEL-JFK/DFW/NRT pharma ULDs with 15-min tarmac SLA enforcement.",
        "mitigation_progress_pct": 81,
        "status": "Mitigating",
    },
    {
        "risk_code": "RSK-007",
        "title": "GDPR Art. 25 Personal Data Leakage in Manifest Uploads",
        "category": "Cyber / GDPR",
        "corridor_scope": "All Hubs",
        "owner": "Chief Information Security Officer",
        "inherent_likelihood": 3,
        "inherent_impact": 5,
        "residual_likelihood": 1,
        "residual_impact": 3,
        "financial_exposure_eur": 5_000_000.0,
        "mitigation_plan": "Automated EN/FI PII header + cell regex scanner (HTTP 422), RBAC admin-only ingestion, and OWASP ASVS 5.0 audit logs.",
        "mitigation_progress_pct": 95,
        "status": "Contained",
    },
    {
        "risk_code": "RSK-008",
        "title": "Cross-Border E-Commerce Yield Compression & Customs Holds",
        "category": "Financial",
        "corridor_scope": "Asia",
        "owner": "Commercial Pricing VP",
        "inherent_likelihood": 4,
        "inherent_impact": 3,
        "residual_likelihood": 3,
        "residual_impact": 3,
        "financial_exposure_eur": 7_200_000.0,
        "mitigation_plan": "Shift 9% portfolio mix toward Pharma Cold-Chain (€5,200/t) & Nordic Electronics; automate ICS2 pre-arrival filing.",
        "mitigation_progress_pct": 60,
        "status": "Mitigating",
    },
]


def _severity(score: int) -> str:
    if score >= 20:
        return "Critical"
    if score >= 15:
        return "High"
    if score >= 8:
        return "Medium"
    return "Low"


def seed_default_risks(db: Session, force_reset: bool = False) -> int:
    existing = db.query(RiskRegisterItem).count()
    if existing > 0 and not force_reset:
        return existing
    if force_reset and existing > 0:
        db.query(RiskRegisterItem).delete()
        db.commit()

    items = [RiskRegisterItem(**item, updated_by="system") for item in DEFAULT_RISKS]
    db.bulk_save_objects(items)
    db.commit()
    return len(items)


def _serialize_risk(item: RiskRegisterItem, scen: Dict[str, Any]) -> Dict[str, Any]:
    inh_score = item.inherent_likelihood * item.inherent_impact
    # Apply scenario stress bump strictly to residual posture (capped 1..5)
    l_bump = int(scen["cat_l_bump"].get(item.category, 0))
    i_bump = int(scen["cat_i_bump"].get(item.category, 0))
    exp_mult = float(scen["exposure_mult"].get(item.category, 1.0))

    res_l = max(1, min(5, item.residual_likelihood + l_bump))
    res_i = max(1, min(5, item.residual_impact + i_bump))
    res_score = res_l * res_i

    # Inherent exposure vs residual exposure scaled by residual/inherent score ratio & mitigation progress
    stressed_inherent_eur = item.financial_exposure_eur * exp_mult
    mitigation_factor = max(0.15, min(1.0, (res_score / max(1, inh_score)) * (1.0 - 0.15 * (item.mitigation_progress_pct / 100.0))))
    residual_eur = stressed_inherent_eur * mitigation_factor
    mitigated_eur = max(0.0, stressed_inherent_eur - residual_eur)

    return {
        "id": item.id,
        "risk_code": item.risk_code,
        "title": item.title,
        "category": item.category,
        "corridor_scope": item.corridor_scope,
        "owner": item.owner,
        "inherent_likelihood": item.inherent_likelihood,
        "inherent_impact": item.inherent_impact,
        "inherent_score": inh_score,
        "inherent_severity": _severity(inh_score),
        "residual_likelihood": res_l,
        "residual_impact": res_i,
        "residual_score": res_score,
        "residual_severity": _severity(res_score),
        "stressed": bool(l_bump > 0 or i_bump > 0),
        "mitigated": bool(l_bump < 0 or i_bump < 0 or exp_mult < 1.0),
        "financial_exposure_eur": round(stressed_inherent_eur, 0),
        "residual_exposure_eur": round(residual_eur, 0),
        "mitigated_value_eur": round(mitigated_eur, 0),
        "mitigation_plan": item.mitigation_plan,
        "mitigation_progress_pct": item.mitigation_progress_pct,
        "status": item.status,
        "updated_by": item.updated_by,
        "updated_at": item.updated_at.isoformat() if item.updated_at else "",
    }


def get_risk_manager_overview(db: Session, scenario: str = "baseline") -> Dict[str, Any]:
    seed_default_risks(db, force_reset=False)
    scen = STRESS_SCENARIOS.get(scenario, STRESS_SCENARIOS["baseline"])

    rows = db.query(RiskRegisterItem).order_by(RiskRegisterItem.id.asc()).all()
    items = [_serialize_risk(r, scen) for r in rows]
    items.sort(key=lambda x: (x["residual_score"], x["residual_exposure_eur"]), reverse=True)

    total_inh_eur = sum(x["financial_exposure_eur"] for x in items)
    total_res_eur = sum(x["residual_exposure_eur"] for x in items)
    total_mit_eur = sum(x["mitigated_value_eur"] for x in items)
    avg_inh = sum(x["inherent_score"] for x in items) / max(1, len(items))
    avg_res = sum(x["residual_score"] for x in items) / max(1, len(items))
    reduction_pct = ((avg_inh - avg_res) / max(0.01, avg_inh)) * 100.0
    avg_progress = sum(x["mitigation_progress_pct"] for x in items) / max(1, len(items))

    counts = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0}
    for x in items:
        counts[x["residual_severity"]] = counts.get(x["residual_severity"], 0) + 1

    # Category summary for Inherent vs Residual Exposure chart
    cat_map: Dict[str, Dict[str, Any]] = {}
    for x in items:
        b = cat_map.setdefault(
            x["category"],
            {"category": x["category"], "count": 0, "inherent_eur": 0.0, "residual_eur": 0.0, "avg_res_score": 0.0},
        )
        b["count"] += 1
        b["inherent_eur"] += x["financial_exposure_eur"]
        b["residual_eur"] += x["residual_exposure_eur"]
        b["avg_res_score"] += x["residual_score"]

    categories_out = []
    for b in cat_map.values():
        b["avg_res_score"] = round(b["avg_res_score"] / max(1, b["count"]), 1)
        b["reduction_pct"] = round(((b["inherent_eur"] - b["residual_eur"]) / max(1.0, b["inherent_eur"])) * 100.0, 1)
        categories_out.append(b)
    categories_out.sort(key=lambda c: c["inherent_eur"], reverse=True)

    # Compute baseline comparison delta if stressed
    base_scen = STRESS_SCENARIOS["baseline"]
    base_res_eur = sum(_serialize_risk(r, base_scen)["residual_exposure_eur"] for r in rows)
    stress_delta_eur = round(total_res_eur - base_res_eur, 0)

    active_meta = serialize_scenario_meta(scen)
    active_meta["stress_delta_eur"] = stress_delta_eur

    return {
        "active_scenario": active_meta,
        "scenarios": list_scenarios(),
        "kpis": {
            "total_risks": len(items),
            "avg_inherent_score": round(avg_inh, 1),
            "avg_residual_score": round(avg_res, 1),
            "risk_reduction_pct": round(max(0.0, reduction_pct), 1),
            "total_inherent_exposure_eur": round(total_inh_eur, 0),
            "total_residual_exposure_eur": round(total_res_eur, 0),
            "total_mitigated_value_eur": round(total_mit_eur, 0),
            "avg_mitigation_progress_pct": round(avg_progress, 1),
            "severity_counts": counts,
        },
        "categories": categories_out,
        "risks": items,
    }


def create_risk_item(db: Session, payload: Dict[str, Any], username: str) -> Dict[str, Any]:
    seed_default_risks(db, force_reset=False)
    # Generate next unique RSK-NNN code
    max_num = 0
    for (code,) in db.query(RiskRegisterItem.risk_code).all():
        if code and code.startswith("RSK-"):
            try:
                max_num = max(max_num, int(code.split("-")[1]))
            except ValueError:
                pass
    next_code = f"RSK-{max_num + 1:03d}"

    item = RiskRegisterItem(
        risk_code=next_code,
        title=payload["title"].strip(),
        category=payload["category"].strip(),
        corridor_scope=payload.get("corridor_scope", "All Hubs").strip(),
        owner=payload["owner"].strip(),
        inherent_likelihood=int(payload["inherent_likelihood"]),
        inherent_impact=int(payload["inherent_impact"]),
        residual_likelihood=int(payload["residual_likelihood"]),
        residual_impact=int(payload["residual_impact"]),
        financial_exposure_eur=float(payload["financial_exposure_eur"]),
        mitigation_plan=payload["mitigation_plan"].strip(),
        mitigation_progress_pct=int(payload.get("mitigation_progress_pct", 35)),
        status=payload.get("status", "Open"),
        updated_by=username,
        updated_at=utc_now(),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return _serialize_risk(item, STRESS_SCENARIOS["baseline"])


def update_risk_item(db: Session, risk_id: int, updates: Dict[str, Any], username: str) -> Optional[Dict[str, Any]]:
    item = db.query(RiskRegisterItem).filter(RiskRegisterItem.id == risk_id).first()
    if not item:
        return None
    for field in (
        "title", "category", "corridor_scope", "owner",
        "inherent_likelihood", "inherent_impact",
        "residual_likelihood", "residual_impact",
        "financial_exposure_eur", "mitigation_plan",
        "mitigation_progress_pct", "status",
    ):
        if field in updates and updates[field] is not None:
            setattr(item, field, updates[field])
    item.updated_by = username
    item.updated_at = utc_now()
    db.commit()
    db.refresh(item)
    return _serialize_risk(item, STRESS_SCENARIOS["baseline"])


def delete_risk_item(db: Session, risk_id: int) -> Optional[str]:
    item = db.query(RiskRegisterItem).filter(RiskRegisterItem.id == risk_id).first()
    if not item:
        return None
    code = item.risk_code
    db.delete(item)
    db.commit()
    return code


def export_risk_register_csv(db: Session, scenario: str = "baseline") -> str:
    overview = get_risk_manager_overview(db, scenario=scenario)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "risk_code", "title", "category", "corridor_scope", "owner", "status",
            "inherent_L", "inherent_I", "inherent_score", "residual_L", "residual_I", "residual_score",
            "residual_severity", "inherent_exposure_eur", "residual_exposure_eur",
            "mitigated_value_eur", "mitigation_progress_pct", "mitigation_plan",
        ]
    )
    for r in overview["risks"]:
        writer.writerow(
            [
                r["risk_code"], r["title"], r["category"], r["corridor_scope"], r["owner"], r["status"],
                r["inherent_likelihood"], r["inherent_impact"], r["inherent_score"],
                r["residual_likelihood"], r["residual_impact"], r["residual_score"],
                r["residual_severity"], r["financial_exposure_eur"], r["residual_exposure_eur"],
                r["mitigated_value_eur"], r["mitigation_progress_pct"], r["mitigation_plan"],
            ]
        )
    return buf.getvalue()
