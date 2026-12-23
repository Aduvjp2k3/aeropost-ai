"""
AeroPost AI v2.5 — High-Volume 50,000-Row Helsinki-Vantaa & Posti Operations Dataset & SQL Analytics Engine

Generates and queries a realistic, GDPR-compliant (zero PII) 50,000-record flight & shipment dataset
spanning 2021-01-01 to 2026-10-31 across 18 international/European corridors, 6 aircraft/RFS fleet types,
6 logistics commodity classes, and 5 Posti Group Finnish sorting hubs.

Also writes two ready-to-use CSV exports to ../sample_data/:
  1. aeropost_50k_flight_shipments.csv            — Full 50,000-row granular operations dataset
  2. aeropost_144m_extended_macro_2015_2026.csv   — 144-month (12-year) clean macro CSV uploadable via Admin CSV route
"""

from __future__ import annotations

import csv
import io
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sqlalchemy import text
from sqlalchemy.orm import Session

from database import FlightShipment, engine
from ml_engine import EF_LONG_HAUL_AIR_T_PER_T, EF_RFS_ROAD_T_PER_T, EF_SHORT_HAUL_EU_AIR_T_PER_T

TARGET_SHIPMENT_ROWS = 50_000

# 18 Real Helsinki-Vantaa (HEL) Cargo & RFS Feeder Routes with calibrated coordinates for stylized world SVG map
# Map coordinate system: viewBox 0 0 960 440 (equirectangular-tuned projection centered on Eurasia/Atlantic)
ROUTES_CATALOG: List[Dict[str, Any]] = [
    # Asia Corridor (Long-Haul Widebody Belly)
    {"code": "HEL-NRT", "city": "Tokyo", "country": "JP", "corridor": "Asia", "dist_km": 7820, "weight": 0.075, "x": 858, "y": 176, "rfs_eligible": False},
    {"code": "HEL-ICN", "city": "Seoul", "country": "KR", "corridor": "Asia", "dist_km": 7040, "weight": 0.068, "x": 822, "y": 170, "rfs_eligible": False},
    {"code": "HEL-HKG", "city": "Hong Kong", "country": "HK", "corridor": "Asia", "dist_km": 7825, "weight": 0.064, "x": 792, "y": 225, "rfs_eligible": False},
    {"code": "HEL-SIN", "city": "Singapore", "country": "SG", "corridor": "Asia", "dist_km": 9270, "weight": 0.056, "x": 768, "y": 296, "rfs_eligible": False},
    {"code": "HEL-PVG", "city": "Shanghai", "country": "CN", "corridor": "Asia", "dist_km": 7410, "weight": 0.048, "x": 814, "y": 195, "rfs_eligible": False},
    # North Atlantic Corridor (Long-Haul Widebody Belly)
    {"code": "HEL-JFK", "city": "New York", "country": "US", "corridor": "North Atlantic", "dist_km": 6620, "weight": 0.074, "x": 244, "y": 162, "rfs_eligible": False},
    {"code": "HEL-ORD", "city": "Chicago", "country": "US", "corridor": "North Atlantic", "dist_km": 7140, "weight": 0.052, "x": 202, "y": 158, "rfs_eligible": False},
    {"code": "HEL-DFW", "city": "Dallas", "country": "US", "corridor": "North Atlantic", "dist_km": 8410, "weight": 0.049, "x": 184, "y": 196, "rfs_eligible": False},
    {"code": "HEL-LAX", "city": "Los Angeles", "country": "US", "corridor": "North Atlantic", "dist_km": 9030, "weight": 0.044, "x": 132, "y": 188, "rfs_eligible": False},
    # Europe Corridor (Short-Haul Belly + RFS Truck Feeders)
    {"code": "HEL-FRA", "city": "Frankfurt", "country": "DE", "corridor": "Europe", "dist_km": 1515, "weight": 0.076, "x": 494, "y": 134, "rfs_eligible": True},
    {"code": "HEL-LHR", "city": "London", "country": "UK", "corridor": "Europe", "dist_km": 1825, "weight": 0.068, "x": 462, "y": 128, "rfs_eligible": True},
    {"code": "HEL-AMS", "city": "Amsterdam", "country": "NL", "corridor": "Europe", "dist_km": 1505, "weight": 0.065, "x": 480, "y": 126, "rfs_eligible": True},
    {"code": "HEL-ARN", "city": "Stockholm", "country": "SE", "corridor": "Europe", "dist_km": 395, "weight": 0.064, "x": 512, "y": 96, "rfs_eligible": True},
    {"code": "HEL-CDG", "city": "Paris", "country": "FR", "corridor": "Europe", "dist_km": 1910, "weight": 0.048, "x": 472, "y": 144, "rfs_eligible": True},
    {"code": "HEL-CPH", "city": "Copenhagen", "country": "DK", "corridor": "Europe", "dist_km": 890, "weight": 0.044, "x": 498, "y": 112, "rfs_eligible": True},
    {"code": "HEL-TLL", "city": "Tallinn", "country": "EE", "corridor": "Europe", "dist_km": 92, "weight": 0.042, "x": 536, "y": 102, "rfs_eligible": True},
    {"code": "HEL-MUC", "city": "Munich", "country": "DE", "corridor": "Europe", "dist_km": 1575, "weight": 0.034, "x": 502, "y": 144, "rfs_eligible": True},
    {"code": "HEL-WAW", "city": "Warsaw", "country": "PL", "corridor": "Europe", "dist_km": 935, "weight": 0.029, "x": 524, "y": 126, "rfs_eligible": True},
]

HEL_HUB = {"code": "HEL", "city": "Helsinki-Vantaa", "x": 532, "y": 90}
ROUTE_BY_CODE = {r["code"]: r for r in ROUTES_CATALOG}

COMMODITIES = [
    ("Cross-Border E-Commerce", 0.34, 2150.0, 260),
    ("Nordic Electronics", 0.19, 3450.0, 95),
    ("Pharma Cold-Chain", 0.14, 5200.0, 42),
    ("Priority Mail", 0.15, 2650.0, 340),
    ("Industrial Parts", 0.11, 2900.0, 58),
    ("Perishables & Salmon", 0.07, 3150.0, 35),
]

POSTI_HUBS = [
    ("Vantaa-Hub", 0.44),
    ("Lieto-Turku", 0.18),
    ("Tampere-Pirkkala", 0.16),
    ("Oulu-North", 0.13),
    ("Kuopio-East", 0.09),
]


def generate_50k_shipments_dataframe(n_rows: int = TARGET_SHIPMENT_ROWS, seed: int = 2026) -> pd.DataFrame:
    """
    Vectorized NumPy generation of 50,000 realistic Helsinki-Vantaa air cargo & Posti parcel manifests
    (2021-01-01 to 2026-10-31) with real seasonal waves, post-March 2022 Asia airspace rerouting,
    Feb 2024 Nordic winter/strike delays, and GLEC v3.2 / ISO 14083 WTW CO2e calculations.
    """
    rng = np.random.default_rng(seed)

    # Generate daily dates from 2021-01-01 to 2026-10-31 weighted by seasonal Q4 e-commerce peaks + trend
    all_days = pd.date_range(start="2021-01-01", end="2026-10-31", freq="D")
    day_months = all_days.month.to_numpy(dtype=float)
    day_idx = np.arange(len(all_days), dtype=float)
    day_weights = (
        1.0
        + 0.14 * np.sin(2.0 * np.pi * (day_months - 9.0) / 12.0)
        + 0.18 * np.isin(day_months, [11, 12])
        + 0.00012 * day_idx
    )
    # Dip during acute disruption windows (Mar 2022 airspace closure, Feb 2024 strikes)
    mar_2022 = (all_days >= "2022-03-01") & (all_days <= "2022-03-31")
    feb_2024 = (all_days >= "2024-02-01") & (all_days <= "2024-02-29")
    day_weights[mar_2022] *= 0.68
    day_weights[feb_2024] *= 0.72
    day_probs = day_weights / day_weights.sum()

    chosen_day_idx = np.sort(rng.choice(len(all_days), size=n_rows, replace=True, p=day_probs))
    chosen_dates = all_days[chosen_day_idx]
    years = chosen_dates.year.to_numpy(dtype=int)
    months = chosen_dates.month.to_numpy(dtype=int)
    date_strs = chosen_dates.strftime("%Y-%m-%d").to_numpy()

    # Route assignment with post-2022 pivot away from Asia toward Europe & North Atlantic
    route_codes_arr = np.array([r["code"] for r in ROUTES_CATALOG])
    route_cities_arr = np.array([r["city"] for r in ROUTES_CATALOG])
    route_corr_arr = np.array([r["corridor"] for r in ROUTES_CATALOG])
    route_dist_arr = np.array([r["dist_km"] for r in ROUTES_CATALOG], dtype=float)
    route_rfs_elig = np.array([r["rfs_eligible"] for r in ROUTES_CATALOG], dtype=bool)
    base_probs = np.array([r["weight"] for r in ROUTES_CATALOG], dtype=float)
    base_probs = base_probs / base_probs.sum()

    post_2022_probs = base_probs.copy()
    is_asia_cat = route_corr_arr == "Asia"
    is_na_cat = route_corr_arr == "North Atlantic"
    is_eu_cat = route_corr_arr == "Europe"
    post_2022_probs[is_asia_cat] *= 0.70
    post_2022_probs[is_na_cat] *= 1.18
    post_2022_probs[is_eu_cat] *= 1.12
    post_2022_probs = post_2022_probs / post_2022_probs.sum()

    post_mask = chosen_dates >= pd.Timestamp("2022-03-01")
    r_idx = np.empty(n_rows, dtype=int)
    n_pre = int((~post_mask).sum())
    n_post = int(post_mask.sum())
    r_idx[~post_mask] = rng.choice(len(ROUTES_CATALOG), size=n_pre, p=base_probs)
    r_idx[post_mask] = rng.choice(len(ROUTES_CATALOG), size=n_post, p=post_2022_probs)

    route_code = route_codes_arr[r_idx]
    dest_city = route_cities_arr[r_idx]
    corridor = route_corr_arr[r_idx]
    dist_km = route_dist_arr[r_idx]
    can_rfs = route_rfs_elig[r_idx]

    # Mode (Belly Air vs RFS Truck): ~68% of Europe corridor shipments use RFS feeders, growing greener each year
    rfs_prob = np.where(can_rfs, np.clip(0.62 + 0.022 * (years - 2021), 0.58, 0.76), 0.0)
    is_rfs = rng.random(n_rows) < rfs_prob
    mode = np.where(is_rfs, "RFS Truck", "Belly Air")

    # Fleet / Aircraft assignment
    aircraft = np.empty(n_rows, dtype=object)
    long_haul_mask = (~is_rfs) & (corridor != "Europe")
    short_air_mask = (~is_rfs) & (corridor == "Europe")
    rfs_elec_prob = np.clip(0.18 + 0.07 * (years - 2021), 0.15, 0.58)
    rfs_is_elec = is_rfs & (rng.random(n_rows) < rfs_elec_prob)
    rfs_is_bio = is_rfs & (~rfs_is_elec)

    aircraft[long_haul_mask] = rng.choice(["A350-900", "A330-300"], size=int(long_haul_mask.sum()), p=[0.66, 0.34])
    aircraft[short_air_mask] = rng.choice(["A321", "A320", "E190"], size=int(short_air_mask.sum()), p=[0.48, 0.34, 0.18])
    aircraft[rfs_is_elec] = "RFS-Electric-HGV"
    aircraft[rfs_is_bio] = "RFS-BioDiesel-HGV"

    # Commodity assignment
    comm_names = np.array([c[0] for c in COMMODITIES])
    comm_probs = np.array([c[1] for c in COMMODITIES])
    comm_rate = np.array([c[2] for c in COMMODITIES])
    comm_parcels_per_ton = np.array([c[3] for c in COMMODITIES], dtype=float)
    c_idx = rng.choice(len(COMMODITIES), size=n_rows, p=comm_probs)
    commodity = comm_names[c_idx]

    # Posti sorting hub assignment
    hub_names = np.array([h[0] for h in POSTI_HUBS])
    hub_probs = np.array([h[1] for h in POSTI_HUBS])
    posti_hub = rng.choice(hub_names, size=n_rows, p=hub_probs)

    # Shipment tonnage (realistic ULD / pallet batch weight)
    base_tons = np.where(
        long_haul_mask,
        rng.lognormal(mean=2.75, sigma=0.45, size=n_rows),  # ~17t widebody cargo block
        np.where(is_rfs, rng.lognormal(mean=2.55, sigma=0.38, size=n_rows), rng.lognormal(mean=2.10, sigma=0.40, size=n_rows)),
    )
    weight_tons = np.round(np.clip(base_tons, 1.8, 52.0), 2)

    # Parcel count per manifest
    parcels_count = np.maximum(
        12,
        np.round(weight_tons * comm_parcels_per_ton[c_idx] * rng.uniform(0.82, 1.18, n_rows)).astype(int),
    )

    # Load factor % (higher in Q4 peaks, dipped during 2022 airspace closure)
    q4_boost = np.where(np.isin(months, [11, 12]), 6.8, 0.0)
    shock_dip = np.where(
        (years == 2022) & (months == 3) & (corridor == "Asia"),
        -16.0,
        np.where((years == 2024) & (months == 2), -11.5, 0.0),
    )
    load_factor_pct = np.round(
        np.clip(76.5 + q4_boost + shock_dip + 0.7 * (years - 2021) + rng.normal(0.0, 5.8, n_rows), 41.0, 99.2),
        1,
    )

    # Revenue (EUR) calibrated to corridor distance, commodity yield & Q4 surcharge
    dist_mult = np.where(corridor == "Asia", 1.32, np.where(corridor == "North Atlantic", 1.24, np.where(is_rfs, 0.56, 0.88)))
    q4_price_mult = np.where(np.isin(months, [11, 12]), 1.14, 1.0)
    revenue_eur = np.round(
        weight_tons * comm_rate[c_idx] * dist_mult * q4_price_mult * rng.uniform(0.90, 1.12, n_rows),
        0,
    )

    # GLEC v3.2 / ISO 14083 WTW CO2e (kg)
    # Long-haul air: ~0.60 kg/t-km; Short-haul EU air: ~0.82 kg/t-km; Electric RFS: ~0.018 kg/t-km; BioDiesel RFS: ~0.064 kg/t-km
    ef_kg_per_tkm = np.where(
        rfs_is_elec,
        0.018,
        np.where(rfs_is_bio, 0.064, np.where(corridor == "Europe", 0.82, 0.60)),
    )
    co2_kg = np.round(weight_tons * dist_km * ef_kg_per_tkm, 1)

    # Delay minutes & SLA status (realistic disruption spikes in Mar 2022 & Feb 2024)
    is_mar22_asia = (years == 2022) & (months == 3) & (corridor == "Asia")
    is_feb24 = (years == 2024) & (months == 2)
    is_q4 = np.isin(months, [11, 12])

    delay_prob = np.where(is_mar22_asia, 0.44, np.where(is_feb24, 0.38, np.where(is_q4, 0.15, 0.095)))
    is_delayed = rng.random(n_rows) < delay_prob
    delay_minutes = np.where(
        is_delayed,
        np.round(rng.lognormal(mean=4.1, sigma=0.72, size=n_rows)).astype(int),
        np.round(rng.uniform(0, 12, size=n_rows)).astype(int),
    )
    delay_minutes = np.clip(delay_minutes, 0, 720)

    sla_status = np.full(n_rows, "On-Time", dtype=object)
    delayed_idx = np.where(is_delayed)[0]
    if len(delayed_idx) > 0:
        reason_draw = rng.random(len(delayed_idx))
        # Asia Mar-2022 strongly skewed to Weather/Airspace Reroute
        sub_mar22 = is_mar22_asia[delayed_idx]
        sub_status = np.where(
            sub_mar22 & (reason_draw < 0.72),
            "Weather Reroute",
            np.where(reason_draw < 0.56, "Delayed", np.where(reason_draw < 0.80, "Customs Hold", "Weather Reroute")),
        )
        sla_status[delayed_idx] = sub_status

    # Deterministic AWB / Manifest IDs
    seq = np.arange(1, n_rows + 1)
    awb_ids = [f"AY-{yr}-{s:05d}" for yr, s in zip(years, seq)]

    return pd.DataFrame(
        {
            "awb_id": awb_ids,
            "date": date_strs,
            "year": years,
            "month": months,
            "corridor": corridor,
            "route_code": route_code,
            "dest_city": dest_city,
            "mode": mode,
            "aircraft_type": aircraft,
            "commodity": commodity,
            "posti_hub": posti_hub,
            "weight_tons": weight_tons,
            "parcels_count": parcels_count,
            "load_factor_pct": load_factor_pct,
            "revenue_eur": revenue_eur,
            "co2_kg": co2_kg,
            "delay_minutes": delay_minutes,
            "sla_status": sla_status,
        }
    )


def generate_144m_macro_csv(output_path: Path) -> int:
    """
    Generate an extended 12-year (144-month: 2015-01-01 to 2026-12-01) schema-aligned macro CSV
    compatible with AeroPost AI's Admin CSV Upload endpoint (zero PII, 11 canonical columns).
    """
    rng = np.random.default_rng(144)
    dates = pd.date_range(start="2015-01-01", periods=144, freq="MS")
    n = len(dates)
    t = np.arange(n, dtype=float)
    months = np.array([d.month for d in dates], dtype=float)

    seasonal = 1.0 + 0.14 * np.sin(2.0 * np.pi * (months - 9.0) / 12.0) + 0.12 * np.isin(months, [11, 12])
    asia = (4400.0 + 18.0 * t) * seasonal + rng.normal(0.0, 210.0, n)
    europe = (3100.0 + 34.0 * t) * seasonal + rng.normal(0.0, 150.0, n)
    na = (1650.0 + 28.0 * t) * seasonal + rng.normal(0.0, 130.0, n)

    # Historical regimes: COVID-19 2020 belly shock, Mar 2022 airspace closure, Feb 2024 strikes
    covid_dip = (dates >= "2020-03-01") & (dates <= "2020-09-01")
    asia[covid_dip] *= 0.62
    europe[covid_dip] *= 0.58
    na[covid_dip] *= 0.52

    post_airspace = dates >= "2022-03-01"
    asia[post_airspace] *= 0.68
    asia[dates == "2022-03-01"] *= 0.50
    europe[dates == "2024-02-01"] *= 0.68

    asia = np.clip(asia, 1100.0, None)
    europe = np.clip(europe, 1300.0, None)
    na = np.clip(na, 750.0, None)
    total = asia + europe + na

    rfs_share = np.clip(0.64 + 0.0005 * t + rng.normal(0.0, 0.02, n), 0.56, 0.76)
    rfs = europe * rfs_share
    belly = total - rfs
    flights = np.maximum(2100, np.round(total / 1.85 + rng.normal(0.0, 170.0, n)).astype(int))
    parcels_k = np.clip(360.0 + 0.044 * total + 1.4 * t + rng.normal(0.0, 22.0, n), 260.0, None)
    ebit = np.clip(
        4.1 + 0.00012 * (total - 9500.0) - 1.4 * covid_dip.astype(float) + rng.normal(0.0, 0.28, n),
        1.1,
        8.6,
    )
    eu_belly = np.maximum(0.0, europe - rfs)
    co2 = (asia + na) * EF_LONG_HAUL_AIR_T_PER_T + eu_belly * EF_SHORT_HAUL_EU_AIR_T_PER_T + rfs * EF_RFS_ROAD_T_PER_T

    df = pd.DataFrame(
        {
            "date": dates.strftime("%Y-%m-%d"),
            "finnair_flights": flights,
            "asia_tons": np.round(asia, 1),
            "europe_tons": np.round(europe, 1),
            "north_atlantic_tons": np.round(na, 1),
            "total_cargo_tons": np.round(total, 1),
            "belly_cargo_tons": np.round(belly, 1),
            "rfs_truck_tons": np.round(rfs, 1),
            "posti_intl_parcels_k": np.round(parcels_k, 1),
            "posti_ebit_margin_pct": np.round(ebit, 2),
            "co2_emissions_tons": np.round(co2, 1),
        }
    )
    output_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False)
    return len(df)


def seed_big_data_shipments(
    db: Session,
    n_rows: int = TARGET_SHIPMENT_ROWS,
    force_reset: bool = False,
    export_sample_csvs: bool = True,
) -> int:
    """Fast batch-seed 50,000 shipment records into SQLite using SQLAlchemy Core executemany (~0.4s)."""
    existing = db.query(FlightShipment).count()
    if existing >= n_rows and not force_reset:
        return existing

    if existing > 0:
        db.query(FlightShipment).delete()
        db.commit()

    df = generate_50k_shipments_dataframe(n_rows=n_rows)

    # Export clean CSVs to sample_data/ so the user can open/inspect/download them directly too
    if export_sample_csvs:
        sample_dir = Path(__file__).resolve().parent.parent / "sample_data"
        sample_dir.mkdir(parents=True, exist_ok=True)
        csv_50k = sample_dir / "aeropost_50k_flight_shipments.csv"
        if force_reset or not csv_50k.exists():
            df.to_csv(csv_50k, index=False)
        csv_144m = sample_dir / "aeropost_144m_extended_macro_2015_2026.csv"
        if force_reset or not csv_144m.exists():
            generate_144m_macro_csv(csv_144m)

    # Fast bulk insert using raw DBAPI executemany (10x faster than ORM bulk_save_objects for 50k rows)
    cols = list(df.columns)
    placeholders = ", ".join(["?"] * len(cols))
    insert_sql = f"INSERT INTO flight_shipments ({', '.join(cols)}) VALUES ({placeholders})"

    records_tuples = list(df.itertuples(index=False, name=None))
    raw_conn = engine.raw_connection()
    try:
        cur = raw_conn.cursor()
        cur.executemany(insert_sql, records_tuples)
        raw_conn.commit()
    finally:
        raw_conn.close()

    return len(records_tuples)


def _build_where_clause(
    year: Optional[int] = None,
    corridor: Optional[str] = None,
    mode: Optional[str] = None,
    commodity: Optional[str] = None,
    posti_hub: Optional[str] = None,
    route_code: Optional[str] = None,
    sla_status: Optional[str] = None,
    search: Optional[str] = None,
) -> Tuple[str, Dict[str, Any]]:
    clauses: List[str] = []
    params: Dict[str, Any] = {}

    if year is not None:
        clauses.append("year = :year")
        params["year"] = int(year)
    if corridor and corridor != "ALL":
        clauses.append("corridor = :corridor")
        params["corridor"] = corridor
    if mode and mode != "ALL":
        clauses.append("mode = :mode")
        params["mode"] = mode
    if commodity and commodity != "ALL":
        clauses.append("commodity = :commodity")
        params["commodity"] = commodity
    if posti_hub and posti_hub != "ALL":
        clauses.append("posti_hub = :posti_hub")
        params["posti_hub"] = posti_hub
    if route_code and route_code != "ALL":
        clauses.append("route_code = :route_code")
        params["route_code"] = route_code
    if sla_status and sla_status != "ALL":
        clauses.append("sla_status = :sla_status")
        params["sla_status"] = sla_status
    if search and search.strip():
        q = f"%{search.strip()}%"
        clauses.append(
            "(awb_id LIKE :q OR route_code LIKE :q OR dest_city LIKE :q OR aircraft_type LIKE :q OR commodity LIKE :q OR posti_hub LIKE :q)"
        )
        params["q"] = q

    where_sql = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    return where_sql, params


def query_big_data_overview(
    db: Session,
    year: Optional[int] = None,
    corridor: Optional[str] = None,
    mode: Optional[str] = None,
    commodity: Optional[str] = None,
    posti_hub: Optional[str] = None,
    route_code: Optional[str] = None,
    sla_status: Optional[str] = None,
) -> Dict[str, Any]:
    """Execute ultra-fast SQL aggregations over the 50,000-row FlightShipment table."""
    t0 = time.perf_counter()
    where_sql, params = _build_where_clause(
        year=year,
        corridor=corridor,
        mode=mode,
        commodity=commodity,
        posti_hub=posti_hub,
        route_code=route_code,
        sla_status=sla_status,
    )

    total_in_db = int(db.execute(text("SELECT COUNT(*) FROM flight_shipments")).scalar() or 0)

    # 1. Core Summary KPIs
    kpi_row = db.execute(
        text(
            f"""
            SELECT
                COUNT(*) AS shipments,
                COALESCE(SUM(weight_tons), 0.0) AS total_tons,
                COALESCE(SUM(parcels_count), 0) AS total_parcels,
                COALESCE(SUM(revenue_eur), 0.0) AS total_revenue_eur,
                COALESCE(SUM(co2_kg), 0.0) AS total_co2_kg,
                COALESCE(AVG(load_factor_pct), 0.0) AS avg_load_factor_pct,
                COALESCE(AVG(delay_minutes), 0.0) AS avg_delay_min,
                COALESCE(SUM(CASE WHEN sla_status = 'On-Time' THEN 1 ELSE 0 END), 0) AS on_time_cnt,
                COALESCE(SUM(CASE WHEN mode = 'RFS Truck' THEN weight_tons ELSE 0.0 END), 0.0) AS rfs_tons,
                COALESCE(SUM(CASE WHEN aircraft_type = 'RFS-Electric-HGV' THEN weight_tons ELSE 0.0 END), 0.0) AS electric_rfs_tons
            FROM flight_shipments
            {where_sql}
            """
        ),
        params,
    ).mappings().first()

    shipments = int(kpi_row["shipments"] or 0)
    total_tons = float(kpi_row["total_tons"] or 0.0)
    on_time_pct = (float(kpi_row["on_time_cnt"] or 0) / max(1, shipments)) * 100.0
    rfs_share_pct = (float(kpi_row["rfs_tons"] or 0.0) / max(1.0, total_tons)) * 100.0

    # 2. Route Network Aggregation (for animated Helsinki hub-and-spoke world map + ranking bars)
    route_rows = db.execute(
        text(
            f"""
            SELECT
                route_code,
                dest_city,
                corridor,
                COUNT(*) AS shipments,
                SUM(weight_tons) AS tons,
                SUM(revenue_eur) AS revenue_eur,
                SUM(co2_kg) / 1000.0 AS co2_tons,
                AVG(load_factor_pct) AS avg_lf,
                SUM(CASE WHEN sla_status = 'On-Time' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS sla_pct,
                SUM(CASE WHEN mode = 'RFS Truck' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS rfs_pct
            FROM flight_shipments
            {where_sql}
            GROUP BY route_code, dest_city, corridor
            ORDER BY tons DESC
            """
        ),
        params,
    ).mappings().all()

    routes_out: List[Dict[str, Any]] = []
    for r in route_rows:
        cat = ROUTE_BY_CODE.get(r["route_code"], {"x": 532, "y": 90, "dist_km": 1000, "country": ""})
        routes_out.append(
            {
                "route_code": r["route_code"],
                "dest_city": r["dest_city"],
                "country": cat["country"],
                "corridor": r["corridor"],
                "dist_km": cat["dist_km"],
                "x": cat["x"],
                "y": cat["y"],
                "shipments": int(r["shipments"]),
                "tons": round(float(r["tons"]), 1),
                "revenue_eur": round(float(r["revenue_eur"]), 0),
                "co2_tons": round(float(r["co2_tons"]), 1),
                "avg_load_factor_pct": round(float(r["avg_lf"]), 1),
                "sla_pct": round(float(r["sla_pct"]), 1),
                "rfs_pct": round(float(r["rfs_pct"]), 1),
            }
        )

    # 3. Year x Month Calendar Intensity Heatmap
    heat_rows = db.execute(
        text(
            f"""
            SELECT
                year,
                month,
                COUNT(*) AS shipments,
                SUM(weight_tons) AS tons,
                SUM(revenue_eur) AS revenue_eur,
                AVG(delay_minutes) AS avg_delay,
                SUM(CASE WHEN sla_status = 'On-Time' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS sla_pct
            FROM flight_shipments
            {where_sql}
            GROUP BY year, month
            ORDER BY year ASC, month ASC
            """
        ),
        params,
    ).mappings().all()

    heatmap = [
        {
            "year": int(h["year"]),
            "month": int(h["month"]),
            "shipments": int(h["shipments"]),
            "tons": round(float(h["tons"]), 1),
            "revenue_eur": round(float(h["revenue_eur"]), 0),
            "avg_delay_min": round(float(h["avg_delay"]), 1),
            "sla_pct": round(float(h["sla_pct"]), 1),
        }
        for h in heat_rows
    ]

    # 4. Commodity Breakdown (for Interactive SVG Donut)
    comm_rows = db.execute(
        text(
            f"""
            SELECT
                commodity,
                COUNT(*) AS shipments,
                SUM(weight_tons) AS tons,
                SUM(revenue_eur) AS revenue_eur,
                SUM(parcels_count) AS parcels
            FROM flight_shipments
            {where_sql}
            GROUP BY commodity
            ORDER BY tons DESC
            """
        ),
        params,
    ).mappings().all()

    commodities_out = [
        {
            "commodity": c["commodity"],
            "shipments": int(c["shipments"]),
            "tons": round(float(c["tons"]), 1),
            "share_pct": round((float(c["tons"]) / max(1.0, total_tons)) * 100.0, 1),
            "revenue_eur": round(float(c["revenue_eur"]), 0),
            "parcels": int(c["parcels"]),
        }
        for c in comm_rows
    ]

    # 5. Fleet & Aircraft Efficiency Breakdown
    fleet_rows = db.execute(
        text(
            f"""
            SELECT
                aircraft_type,
                mode,
                COUNT(*) AS shipments,
                SUM(weight_tons) AS tons,
                AVG(load_factor_pct) AS avg_lf,
                SUM(co2_kg) / NULLIF(SUM(weight_tons), 0) AS kg_co2_per_ton,
                SUM(CASE WHEN sla_status = 'On-Time' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS sla_pct
            FROM flight_shipments
            {where_sql}
            GROUP BY aircraft_type, mode
            ORDER BY tons DESC
            """
        ),
        params,
    ).mappings().all()

    fleet_out = [
        {
            "aircraft_type": f["aircraft_type"],
            "mode": f["mode"],
            "shipments": int(f["shipments"]),
            "tons": round(float(f["tons"]), 1),
            "avg_load_factor_pct": round(float(f["avg_lf"]), 1),
            "kg_co2_per_ton": round(float(f["kg_co2_per_ton"] or 0.0), 1),
            "sla_pct": round(float(f["sla_pct"]), 1),
        }
        for f in fleet_rows
    ]

    # 6. Posti Domestic Sorting Hub Distribution
    hub_rows = db.execute(
        text(
            f"""
            SELECT
                posti_hub,
                COUNT(*) AS shipments,
                SUM(parcels_count) AS parcels,
                SUM(weight_tons) AS tons,
                SUM(CASE WHEN sla_status = 'On-Time' THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS sla_pct
            FROM flight_shipments
            {where_sql}
            GROUP BY posti_hub
            ORDER BY parcels DESC
            """
        ),
        params,
    ).mappings().all()

    posti_hubs_out = [
        {
            "posti_hub": h["posti_hub"],
            "shipments": int(h["shipments"]),
            "parcels": int(h["parcels"]),
            "tons": round(float(h["tons"]), 1),
            "sla_pct": round(float(h["sla_pct"]), 1),
        }
        for h in hub_rows
    ]

    # 7. SLA Status Distribution
    sla_rows = db.execute(
        text(
            f"""
            SELECT sla_status, COUNT(*) AS cnt, AVG(delay_minutes) AS avg_delay
            FROM flight_shipments
            {where_sql}
            GROUP BY sla_status
            ORDER BY cnt DESC
            """
        ),
        params,
    ).mappings().all()

    sla_breakdown = [
        {
            "status": s["sla_status"],
            "count": int(s["cnt"]),
            "share_pct": round((int(s["cnt"]) / max(1, shipments)) * 100.0, 1),
            "avg_delay_min": round(float(s["avg_delay"]), 1),
        }
        for s in sla_rows
    ]

    # 8. Corridor Yearly Growth Trend (2021..2026)
    yr_rows = db.execute(
        text(
            f"""
            SELECT year, corridor, SUM(weight_tons) AS tons, SUM(revenue_eur) AS revenue_eur
            FROM flight_shipments
            {where_sql}
            GROUP BY year, corridor
            ORDER BY year ASC
            """
        ),
        params,
    ).mappings().all()

    yearly_map: Dict[int, Dict[str, Any]] = {}
    for y in yr_rows:
        yr = int(y["year"])
        bucket = yearly_map.setdefault(yr, {"year": yr, "Europe": 0.0, "North Atlantic": 0.0, "Asia": 0.0, "revenue_eur": 0.0})
        bucket[y["corridor"]] = round(float(y["tons"]), 1)
        bucket["revenue_eur"] = round(bucket["revenue_eur"] + float(y["revenue_eur"]), 0)
    yearly_corridors = [yearly_map[k] for k in sorted(yearly_map.keys())]

    query_ms = round((time.perf_counter() - t0) * 1000.0, 1)

    return {
        "meta": {
            "total_records_in_db": total_in_db,
            "filtered_records": shipments,
            "query_ms": query_ms,
            "hel_hub": HEL_HUB,
            "filter_options": {
                "years": [2021, 2022, 2023, 2024, 2025, 2026],
                "corridors": ["Europe", "North Atlantic", "Asia"],
                "modes": ["Belly Air", "RFS Truck"],
                "commodities": [c[0] for c in COMMODITIES],
                "posti_hubs": [h[0] for h in POSTI_HUBS],
                "sla_statuses": ["On-Time", "Delayed", "Customs Hold", "Weather Reroute"],
            },
        },
        "kpis": {
            "shipments": shipments,
            "total_tons": round(total_tons, 1),
            "total_parcels": int(kpi_row["total_parcels"] or 0),
            "total_revenue_eur": round(float(kpi_row["total_revenue_eur"] or 0.0), 0),
            "total_co2_tons": round(float(kpi_row["total_co2_kg"] or 0.0) / 1000.0, 1),
            "avg_load_factor_pct": round(float(kpi_row["avg_load_factor_pct"] or 0.0), 1),
            "on_time_sla_pct": round(on_time_pct, 1),
            "avg_delay_min": round(float(kpi_row["avg_delay_min"] or 0.0), 1),
            "rfs_green_share_pct": round(rfs_share_pct, 1),
            "electric_rfs_tons": round(float(kpi_row["electric_rfs_tons"] or 0.0), 1),
        },
        "routes": routes_out,
        "heatmap": heatmap,
        "commodities": commodities_out,
        "fleet": fleet_out,
        "posti_hubs": posti_hubs_out,
        "sla_breakdown": sla_breakdown,
        "yearly_corridors": yearly_corridors,
    }


def query_shipments_page(
    db: Session,
    page: int = 1,
    page_size: int = 20,
    sort_by: str = "date",
    sort_dir: str = "desc",
    year: Optional[int] = None,
    corridor: Optional[str] = None,
    mode: Optional[str] = None,
    commodity: Optional[str] = None,
    posti_hub: Optional[str] = None,
    route_code: Optional[str] = None,
    sla_status: Optional[str] = None,
    search: Optional[str] = None,
) -> Dict[str, Any]:
    """Return a paginated, safely sorted slice of the 50,000-row FlightShipment ledger."""
    allowed_sort = {
        "date": "date",
        "awb_id": "awb_id",
        "weight_tons": "weight_tons",
        "revenue_eur": "revenue_eur",
        "load_factor_pct": "load_factor_pct",
        "co2_kg": "co2_kg",
        "delay_minutes": "delay_minutes",
    }
    col_sql = allowed_sort.get(sort_by, "date")
    dir_sql = "ASC" if sort_dir.lower() == "asc" else "DESC"

    where_sql, params = _build_where_clause(
        year=year,
        corridor=corridor,
        mode=mode,
        commodity=commodity,
        posti_hub=posti_hub,
        route_code=route_code,
        sla_status=sla_status,
        search=search,
    )

    total = int(db.execute(text(f"SELECT COUNT(*) FROM flight_shipments {where_sql}"), params).scalar() or 0)
    total_pages = max(1, (total + page_size - 1) // page_size)
    page = max(1, min(page, total_pages))
    offset = (page - 1) * page_size

    rows = db.execute(
        text(
            f"""
            SELECT
                awb_id, date, corridor, route_code, dest_city, mode, aircraft_type,
                commodity, posti_hub, weight_tons, parcels_count, load_factor_pct,
                revenue_eur, co2_kg, delay_minutes, sla_status
            FROM flight_shipments
            {where_sql}
            ORDER BY {col_sql} {dir_sql}, id DESC
            LIMIT :lim OFFSET :off
            """
        ),
        {**params, "lim": page_size, "off": offset},
    ).mappings().all()

    return {
        "page": page,
        "page_size": page_size,
        "total_rows": total,
        "total_pages": total_pages,
        "rows": [dict(r) for r in rows],
    }


def export_filtered_shipments_csv(
    db: Session,
    year: Optional[int] = None,
    corridor: Optional[str] = None,
    mode: Optional[str] = None,
    commodity: Optional[str] = None,
    posti_hub: Optional[str] = None,
    route_code: Optional[str] = None,
    sla_status: Optional[str] = None,
    search: Optional[str] = None,
    max_rows: int = 50_000,
) -> str:
    """Serialize filtered shipment rows to clean RFC 4180 CSV."""
    where_sql, params = _build_where_clause(
        year=year,
        corridor=corridor,
        mode=mode,
        commodity=commodity,
        posti_hub=posti_hub,
        route_code=route_code,
        sla_status=sla_status,
        search=search,
    )
    rows = db.execute(
        text(
            f"""
            SELECT
                awb_id, date, year, month, corridor, route_code, dest_city, mode, aircraft_type,
                commodity, posti_hub, weight_tons, parcels_count, load_factor_pct,
                revenue_eur, co2_kg, delay_minutes, sla_status
            FROM flight_shipments
            {where_sql}
            ORDER BY date DESC, id DESC
            LIMIT :lim
            """
        ),
        {**params, "lim": max_rows},
    ).fetchall()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "awb_id", "date", "year", "month", "corridor", "route_code", "dest_city", "mode",
            "aircraft_type", "commodity", "posti_hub", "weight_tons", "parcels_count",
            "load_factor_pct", "revenue_eur", "co2_kg", "delay_minutes", "sla_status",
        ]
    )
    writer.writerows(rows)
    return buf.getvalue()
