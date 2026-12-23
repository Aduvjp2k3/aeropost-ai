"""
AeroPost AI v2.4 — Quantitative Analytics, Benchmarked ML Forecasting, Residual Anomaly Detection &
Corridor-Calibrated GLEC v3.2 / ISO 14083 + EU ETS Carbon Engine

Key audit-verified improvements over v2.2/v2.3:
1. Complete-Quarter Resampling (IQ2): Drops incomplete trailing calendar quarters (e.g., 1-month Q4 2026 in the
   70-month Jan 2021–Oct 2026 baseline -> N = 23 complete quarters) before computing Pearson r, R², exact two-tailed
   p-value, and YoY-differenced seasonal-adjusted correlation.
2. Regional Corridor Shares (IQ1): Explicitly calculates Europe, North Atlantic, and Asia tonnage & YoY growth.
3. Benchmarked ML Forecasting (IQ3): Standardizes time index t inside a Scikit-Learn Pipeline before Ridge(alpha=1.0)
   with Fourier harmonics, and benchmarks against a 12-month Seasonal Naive baseline (MAPE, RMSE, and MASE).
4. Residual-Based Anomaly Detection (IQ3): Runs IsolationForest on deseasonalized residuals (y - y_hat, MoM delta,
   EBIT shock residual) so real structural shocks (2022-03 airspace closure, 2024-02 disruptions) are isolated
   without misclassifying predictable Q4 Christmas holiday peaks as anomalies.
5. Corridor-Accurate GLEC v3.2 / EU ETS Carbon Engine (IQ3): Separates long-haul extra-EEA belly cargo (Asia +
   North Atlantic, ICAO CORSIA scope) from short-haul intra-EEA European belly cargo (EU ETS scope) and RFS road
   feeders. Applies Air-to-RFS shift strictly to eligible intra-European belly tonnage, reporting both hub-level
   and Posti-attributed (adjustable share %) avoided CO2e and EU ETS compliance savings.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Tuple

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

# --- GLEC v3.2 / ISO 14083 Well-to-Wheel (WTW) Simplified Corridor Factors ---
# Long-haul extra-EEA belly cargo (Asia / North Atlantic, avg ~4,500 km, ~0.60 kg CO2e/t-km -> 2.70 t CO2e/t)
EF_LONG_HAUL_AIR_T_PER_T = 2.70
# Short-haul intra-EEA European belly cargo (avg ~1,000 km, ~0.82 kg CO2e/t-km including LTO uplift -> 0.82 t CO2e/t)
EF_SHORT_HAUL_EU_AIR_T_PER_T = 0.82
# European Road Feeder Service (RFS) articulated HGV (~800 km, ~0.08 kg CO2e/t-km -> 0.064 t CO2e/t)
EF_RFS_ROAD_T_PER_T = 0.064


def generate_baseline_dataset() -> pd.DataFrame:
    """
    Generate the canonical 70-month (2021-01-01 to 2026-10-01) schema-aligned proxy dataset
    mirroring Finnair Monthly Traffic Statistics and Posti Group quarterly disclosure structure.
    Seeded deterministically (seed=42) for reproducible thesis verification.
    """
    rng = np.random.default_rng(42)
    dates = pd.date_range(start="2021-01-01", periods=70, freq="MS")
    n = len(dates)
    t = np.arange(n, dtype=float)
    months = np.array([d.month for d in dates], dtype=float)

    seasonal_wave = 1.0 + 0.14 * np.sin(2.0 * np.pi * (months - 9.0) / 12.0) + 0.12 * np.isin(months, [11, 12])

    # Regional cargo corridors reflecting post-2022 Asia airspace pivot toward Europe & North Atlantic
    asia_base = (5200.0 - 28.0 * t) * seasonal_wave + rng.normal(0.0, 220.0, n)
    europe_base = (3800.0 + 42.0 * t) * seasonal_wave + rng.normal(0.0, 160.0, n)
    na_base = (2100.0 + 36.0 * t) * seasonal_wave + rng.normal(0.0, 140.0, n)

    # Post-March 2022 airspace closure regime shift on Northeast Asia corridor
    post_airspace = dates >= pd.Timestamp("2022-03-01")
    asia_base[post_airspace] *= 0.72

    # Specific historical acute disruption shocks
    shock_1 = dates == pd.Timestamp("2022-03-01")  # Acute airspace closure rerouting shock
    shock_2 = dates == pd.Timestamp("2024-02-01")  # Nordic industrial action & severe winter disruption
    asia_base[shock_1] *= 0.48
    europe_base[shock_2] *= 0.65
    na_base[shock_2] *= 0.72

    asia_tons = np.clip(asia_base, 1200.0, None)
    europe_tons = np.clip(europe_base, 1500.0, None)
    na_tons = np.clip(na_base, 900.0, None)
    total_cargo_tons = asia_tons + europe_tons + na_tons

    # Belly vs RFS modal split: RFS serves European regional feeder volume (~65–72% of Europe corridor)
    rfs_share_of_europe = np.clip(0.68 + rng.normal(0.0, 0.025, n), 0.58, 0.76)
    rfs_truck_tons = europe_tons * rfs_share_of_europe
    belly_cargo_tons = total_cargo_tons - rfs_truck_tons

    finnair_flights = np.maximum(
        2500,
        np.round(total_cargo_tons / 1.85 + rng.normal(0.0, 180.0, n)).astype(int),
    )

    # Schema-aligned proxy series for Posti Group international parcels (thousands) and EBIT margin (%)
    posti_intl_parcels_k = np.clip(
        420.0 + 0.042 * total_cargo_tons + 1.8 * t + rng.normal(0.0, 24.0, n),
        300.0,
        None,
    )
    posti_ebit_margin_pct = np.clip(
        4.2 + 0.00012 * (total_cargo_tons - 10000.0) - 1.5 * (shock_1 | shock_2).astype(float) + rng.normal(0.0, 0.30, n),
        1.2,
        8.5,
    )

    # Corridor-aware WTW CO2e estimate:
    # Long-haul belly (Asia + NA) * 2.70 + Short-haul EU belly * 0.82 + RFS trucks * 0.064
    eu_belly_tons = np.maximum(0.0, europe_tons - rfs_truck_tons)
    long_haul_belly_tons = asia_tons + na_tons
    co2_emissions_tons = (
        long_haul_belly_tons * EF_LONG_HAUL_AIR_T_PER_T
        + eu_belly_tons * EF_SHORT_HAUL_EU_AIR_T_PER_T
        + rfs_truck_tons * EF_RFS_ROAD_T_PER_T
    )

    df = pd.DataFrame(
        {
            "date": dates.strftime("%Y-%m-%d"),
            "finnair_flights": finnair_flights,
            "asia_tons": np.round(asia_tons, 1),
            "europe_tons": np.round(europe_tons, 1),
            "north_atlantic_tons": np.round(na_tons, 1),
            "total_cargo_tons": np.round(total_cargo_tons, 1),
            "belly_cargo_tons": np.round(belly_cargo_tons, 1),
            "rfs_truck_tons": np.round(rfs_truck_tons, 1),
            "posti_intl_parcels_k": np.round(posti_intl_parcels_k, 1),
            "posti_ebit_margin_pct": np.round(posti_ebit_margin_pct, 2),
            "co2_emissions_tons": np.round(co2_emissions_tons, 1),
        }
    )
    return df


def _pearson_with_pvalue(x: np.ndarray, y: np.ndarray) -> Tuple[float, float, float]:
    """Compute Pearson r, R², and two-tailed p-value via exact Student-t / regularized incomplete beta approximation."""
    if len(x) < 3 or np.std(x) == 0 or np.std(y) == 0:
        return 0.0, 0.0, 1.0
    r = float(np.corrcoef(x, y)[0, 1])
    r = max(-1.0, min(1.0, r))
    r2 = r * r
    n = len(x)
    if abs(r) >= 0.9999999:
        return round(r, 3), round(r2, 3), 0.0
    df = n - 2
    t_stat = abs(r) * math.sqrt(df / (1.0 - r2))
    # Two-tailed p-value using numerical Simpson integration of Student-t PDF (exact without scipy dependency)
    p_val = _student_t_two_tailed_p(t_stat, df)
    return round(r, 3), round(r2, 3), round(p_val, 5)


def _student_t_two_tailed_p(t_val: float, df: int) -> float:
    """Accurate two-tailed p-value for Student's t distribution using the regularized incomplete beta function."""
    x = df / (df + t_val * t_val)
    a = df / 2.0
    b = 0.5
    return max(0.0, min(1.0, _reg_inc_beta(a, b, x)))


def _reg_inc_beta(a: float, b: float, x: float) -> float:
    """Lentz's continued fraction for regularized incomplete beta I_x(a, b)."""
    if x <= 0.0:
        return 0.0
    if x >= 1.0:
        return 1.0
    ln_beta = math.lgamma(a) + math.lgamma(b) - math.lgamma(a + b)
    front = math.exp(a * math.log(x) + b * math.log(1.0 - x) - ln_beta)
    if x < (a + 1.0) / (a + b + 2.0):
        return front * _betacf(a, b, x) / a
    return 1.0 - front * _betacf(b, a, 1.0 - x) / b


def _betacf(a: float, b: float, x: float) -> float:
    max_iter = 200
    eps = 3.0e-12
    fpmin = 1.0e-30
    qab = a + b
    qap = a + 1.0
    qam = a - 1.0
    c = 1.0
    d = 1.0 - qab * x / qap
    if abs(d) < fpmin:
        d = fpmin
    d = 1.0 / d
    h = d
    for m in range(1, max_iter + 1):
        m2 = 2 * m
        aa = m * (b - m) * x / ((qam + m2) * (a + m2))
        d = 1.0 + aa * d
        if abs(d) < fpmin:
            d = fpmin
        c = 1.0 + aa / c
        if abs(c) < fpmin:
            c = fpmin
        d = 1.0 / d
        h *= d * c
        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))
        d = 1.0 + aa * d
        if abs(d) < fpmin:
            d = fpmin
        c = 1.0 + aa / c
        if abs(c) < fpmin:
            c = fpmin
        d = 1.0 / d
        delta = d * c
        h *= delta
        if abs(delta - 1.0) < eps:
            break
    return h


def _resample_quarterly_complete(df: pd.DataFrame) -> Tuple[pd.DataFrame, int]:
    """
    Resample monthly data to calendar quarters (Pandas QE with Q fallback) and DROP incomplete trailing/leading
    quarters (< 3 monthly observations) to avoid partial-quarter leverage distortion.
    """
    work = df.copy()
    work["dt"] = pd.to_datetime(work["date"])
    work = work.sort_values("dt").set_index("dt")

    try:
        resampler = work.resample("QE")
    except ValueError:
        resampler = work.resample("Q")

    counts = resampler["total_cargo_tons"].count()
    agg = resampler.agg(
        {
            "total_cargo_tons": "sum",
            "belly_cargo_tons": "sum",
            "rfs_truck_tons": "sum",
            "posti_intl_parcels_k": "sum",
            "posti_ebit_margin_pct": "mean",
            "finnair_flights": "sum",
        }
    )
    agg["months_in_quarter"] = counts
    dropped = int((agg["months_in_quarter"] < 3).sum())
    complete = agg[agg["months_in_quarter"] == 3].copy()
    complete["quarter"] = complete.index.to_period("Q").astype(str)
    return complete.reset_index(drop=True), dropped


def _build_fourier_features(t_indices: np.ndarray, months: np.ndarray) -> np.ndarray:
    return np.column_stack(
        [
            t_indices,
            np.sin(2.0 * np.pi * months / 12.0),
            np.cos(2.0 * np.pi * months / 12.0),
            np.sin(4.0 * np.pi * months / 12.0),
            np.cos(4.0 * np.pi * months / 12.0),
        ]
    )


def run_analytics_engine(
    records_df: pd.DataFrame,
    horizon_months: int = 12,
    capacity_shock_pct: float = 0.0,
    rfs_shift_pct: float = 5.0,
    eu_ets_price_eur: float = 85.0,
    posti_hub_share_pct: float = 15.0,
    data_source_label: str = "schema_aligned_proxy_template",
) -> Dict[str, Any]:
    """Execute the complete AeroPost AI v2.4 analytics, ML, GLEC/EU ETS, and SCRM pipeline."""
    df = records_df.copy()
    df["dt"] = pd.to_datetime(df["date"])
    df = df.sort_values("dt").reset_index(drop=True)
    n = len(df)
    if n < 24:
        raise ValueError("At least 24 monthly records are required for 12-month holdout backtesting.")

    # --- 1. Latest 12M vs Prior 12M KPIs & Regional Corridor Shares (IQ1) ---
    latest_12 = df.iloc[-12:]
    prior_12 = df.iloc[-24:-12]

    cargo_12m = float(latest_12["total_cargo_tons"].sum())
    cargo_prior_12m = float(prior_12["total_cargo_tons"].sum())
    cargo_yoy_pct = ((cargo_12m - cargo_prior_12m) / max(1.0, cargo_prior_12m)) * 100.0

    belly_12m = float(latest_12["belly_cargo_tons"].sum())
    rfs_12m = float(latest_12["rfs_truck_tons"].sum())
    belly_share_pct = (belly_12m / max(1.0, cargo_12m)) * 100.0
    rfs_share_pct = (rfs_12m / max(1.0, cargo_12m)) * 100.0

    asia_12m = float(latest_12["asia_tons"].sum())
    europe_12m = float(latest_12["europe_tons"].sum())
    na_12m = float(latest_12["north_atlantic_tons"].sum())

    asia_yoy = ((asia_12m - float(prior_12["asia_tons"].sum())) / max(1.0, float(prior_12["asia_tons"].sum()))) * 100.0
    europe_yoy = ((europe_12m - float(prior_12["europe_tons"].sum())) / max(1.0, float(prior_12["europe_tons"].sum()))) * 100.0
    na_yoy = ((na_12m - float(prior_12["north_atlantic_tons"].sum())) / max(1.0, float(prior_12["north_atlantic_tons"].sum()))) * 100.0

    posti_parcels_12m_k = float(latest_12["posti_intl_parcels_k"].sum())
    posti_ebit_avg_12m = float(latest_12["posti_ebit_margin_pct"].mean())
    flights_12m = int(latest_12["finnair_flights"].sum())

    # --- 2. Quarterly Correlation Analysis — Complete Quarters Only (IQ2) ---
    q_df, dropped_partial_quarters = _resample_quarterly_complete(df)
    r_parcels, r2_parcels, p_parcels = _pearson_with_pvalue(
        q_df["total_cargo_tons"].to_numpy(dtype=float),
        q_df["posti_intl_parcels_k"].to_numpy(dtype=float),
    )
    r_ebit, r2_ebit, p_ebit = _pearson_with_pvalue(
        q_df["total_cargo_tons"].to_numpy(dtype=float),
        q_df["posti_ebit_margin_pct"].to_numpy(dtype=float),
    )

    # YoY-differenced quarterly correlation (controls for shared Q4 seasonality)
    yoy_r_parcels, yoy_r2_parcels, yoy_p_parcels = 0.0, 0.0, 1.0
    if len(q_df) >= 8:
        q_yoy = q_df[["total_cargo_tons", "posti_intl_parcels_k"]].pct_change(4).dropna()
        if len(q_yoy) >= 4:
            yoy_r_parcels, yoy_r2_parcels, yoy_p_parcels = _pearson_with_pvalue(
                q_yoy["total_cargo_tons"].to_numpy(dtype=float),
                q_yoy["posti_intl_parcels_k"].to_numpy(dtype=float),
            )

    # --- 3. Benchmarked Seasonal Fourier Ridge Regression (IQ3) ---
    t_all = np.arange(n, dtype=float)
    m_all = df["dt"].dt.month.to_numpy(dtype=float)
    y_all = df["total_cargo_tons"].to_numpy(dtype=float)
    X_all = _build_fourier_features(t_all, m_all)

    # 12-month holdout backtest
    split_idx = n - 12
    X_train, y_train = X_all[:split_idx], y_all[:split_idx]
    X_test, y_test = X_all[split_idx:], y_all[split_idx:]

    backtest_model = make_pipeline(StandardScaler(), Ridge(alpha=1.0))
    backtest_model.fit(X_train, y_train)
    y_pred_test = backtest_model.predict(X_test)

    ridge_mape = float(np.mean(np.abs((y_test - y_pred_test) / np.maximum(1.0, y_test))) * 100.0)
    ridge_rmse = float(np.sqrt(np.mean((y_test - y_pred_test) ** 2)))
    ridge_mae = float(np.mean(np.abs(y_test - y_pred_test)))

    # 12-Month Seasonal Naive Benchmark: y_hat(t) = y(t - 12)
    y_naive_test = y_all[split_idx - 12 : n - 12]
    naive_mape = float(np.mean(np.abs((y_test - y_naive_test) / np.maximum(1.0, y_test))) * 100.0)
    naive_rmse = float(np.sqrt(np.mean((y_test - y_naive_test) ** 2)))

    # MASE denominator: in-sample seasonal naive MAE on training set
    in_sample_seasonal_diffs = np.abs(y_train[12:] - y_train[:-12])
    mase_denom = float(np.mean(in_sample_seasonal_diffs)) if len(in_sample_seasonal_diffs) > 0 else 1.0
    ridge_mase = ridge_mae / max(1.0, mase_denom)
    naive_mae = float(np.mean(np.abs(y_test - y_naive_test)))
    naive_mase = naive_mae / max(1.0, mase_denom)

    # Refit on full series for forward forecast + deseasonalized residuals
    full_model = make_pipeline(StandardScaler(), Ridge(alpha=1.0))
    full_model.fit(X_all, y_all)
    y_fitted_all = full_model.predict(X_all)

    last_dt = df["dt"].iloc[-1]
    future_dates = pd.date_range(start=last_dt + pd.offsets.MonthBegin(1), periods=horizon_months, freq="MS")
    t_future = np.arange(n, n + horizon_months, dtype=float)
    m_future = future_dates.month.to_numpy(dtype=float)
    X_future = _build_fourier_features(t_future, m_future)

    baseline_forecast = np.maximum(500.0, full_model.predict(X_future))
    shock_multiplier = 1.0 + (capacity_shock_pct / 100.0)
    shocked_forecast = np.maximum(200.0, baseline_forecast * shock_multiplier)

    # --- 4. Residual-Based Multivariate Isolation Forest Anomaly Detection (IQ3) ---
    df["fitted_cargo_tons"] = np.round(y_fitted_all, 1)
    df["cargo_residual_tons"] = df["total_cargo_tons"] - df["fitted_cargo_tons"]
    df["cargo_residual_pct"] = (df["cargo_residual_tons"] / np.maximum(1.0, df["fitted_cargo_tons"])) * 100.0
    df["cargo_mom_pct"] = df["total_cargo_tons"].pct_change().fillna(0.0) * 100.0
    df["ebit_residual"] = df["posti_ebit_margin_pct"] - df["posti_ebit_margin_pct"].rolling(6, min_periods=1).median()

    anom_features = df[["cargo_residual_pct", "cargo_mom_pct", "ebit_residual"]].to_numpy(dtype=float)
    iso = IsolationForest(contamination=0.05, random_state=42)
    anom_flags = iso.fit_predict(anom_features)
    anom_scores = iso.decision_function(anom_features)
    df["is_anomaly"] = anom_flags == -1
    df["anomaly_score"] = np.round(anom_scores, 4)

    anomalies_list: List[Dict[str, Any]] = []
    for _, row in df[df["is_anomaly"]].iterrows():
        anomalies_list.append(
            {
                "date": row["date"],
                "total_cargo_tons": round(float(row["total_cargo_tons"]), 1),
                "expected_cargo_tons": round(float(row["fitted_cargo_tons"]), 1),
                "residual_pct": round(float(row["cargo_residual_pct"]), 1),
                "cargo_mom_pct": round(float(row["cargo_mom_pct"]), 1),
                "posti_ebit_margin_pct": round(float(row["posti_ebit_margin_pct"]), 2),
                "anomaly_score": float(row["anomaly_score"]),
            }
        )

    # --- 5. Corridor-Calibrated GLEC v3.2 / ISO 14083 & EU ETS Carbon Engine (IQ3) ---
    # Split 12M belly cargo into Intra-EEA European belly (EU ETS scope) vs Long-Haul extra-EEA (CORSIA scope)
    eu_belly_12m = float(np.maximum(0.0, latest_12["europe_tons"] - latest_12["rfs_truck_tons"]).sum())
    long_haul_belly_12m = asia_12m + na_12m

    co2_long_haul_corsia = long_haul_belly_12m * EF_LONG_HAUL_AIR_T_PER_T
    co2_intra_eu_ets = eu_belly_12m * EF_SHORT_HAUL_EU_AIR_T_PER_T
    co2_rfs_road = rfs_12m * EF_RFS_ROAD_T_PER_T
    co2_total_hub_12m = co2_long_haul_corsia + co2_intra_eu_ets + co2_rfs_road

    # Shift s% of ELIGIBLE intra-EEA European belly cargo onto RFS road feeders (matched ~800-1,000 km corridor)
    shifted_eu_tons = eu_belly_12m * (rfs_shift_pct / 100.0)
    co2_saved_hub_tons = shifted_eu_tons * (EF_SHORT_HAUL_EU_AIR_T_PER_T - EF_RFS_ROAD_T_PER_T)
    ets_cost_saved_hub_eur = co2_saved_hub_tons * eu_ets_price_eur

    # Scale explicitly by Posti Group's configurable share of Helsinki-hub intra-EEA air cargo
    posti_share_ratio = posti_hub_share_pct / 100.0
    co2_saved_posti_tons = co2_saved_hub_tons * posti_share_ratio
    ets_cost_saved_posti_eur = ets_cost_saved_hub_eur * posti_share_ratio

    # --- 6. Dynamic ISO 31000 Likelihood x Impact Supply Chain Risk Matrix (IQ3) ---
    single_carrier_l = 5 if belly_share_pct >= 72.0 else (4 if belly_share_pct >= 62.0 else 3)
    single_carrier_i = 5 if abs(r_parcels) >= 0.70 else 4

    geo_l = 4 if capacity_shock_pct <= -15.0 else (3 if capacity_shock_pct < 0.0 else 2)
    geo_i = 4 if asia_12m / max(1.0, cargo_12m) >= 0.25 else 3

    ets_l = 4 if eu_ets_price_eur >= 90.0 else (3 if eu_ets_price_eur >= 65.0 else 2)
    ets_i = 4 if rfs_shift_pct < 10.0 else (3 if rfs_shift_pct < 20.0 else 2)

    q4_l = 4 if len(anomalies_list) >= 3 else 3
    q4_i = 4 if capacity_shock_pct <= -10.0 else 3

    def _risk_row(name: str, category: str, likelihood: int, impact: int, mitigation: str, trigger: str) -> Dict[str, Any]:
        score = likelihood * impact
        severity = "High" if score >= 16 else ("Medium" if score >= 9 else "Low")
        return {
            "risk_factor": name,
            "category": category,
            "likelihood": likelihood,
            "impact": impact,
            "score": score,
            "severity": severity,
            "trigger_rule": trigger,
            "mitigation": mitigation,
        }

    risk_matrix = [
        _risk_row(
            "Single-Carrier Concentration (Finnair Belly)",
            "Strategic",
            single_carrier_l,
            single_carrier_i,
            "Diversify airlift contracts via secondary Nordic/Baltic hubs and expand contractual RFS buffers.",
            f"Belly share {belly_share_pct:.1f}% (>=72% -> L=5) & parcel correlation r={r_parcels:.3f}",
        ),
        _risk_row(
            "Geopolitical Airspace & Long-Haul Rerouting",
            "Geopolitical",
            geo_l,
            geo_i,
            "Balance customs & sorting capacity across Europe and North Atlantic corridors; maintain surge carriers.",
            f"Capacity shock {capacity_shock_pct:+.0f}% & Asia corridor share {asia_12m/max(1.0,cargo_12m)*100:.1f}%",
        ),
        _risk_row(
            "EU ETS Aviation & ReFuelEU Decarbonization Cost",
            "Sustainability",
            ets_l,
            ets_i,
            "Shift eligible intra-EEA parcels to electric/biofuel RFS corridors and hedge SAF surcharges.",
            f"EU ETS EUR {eu_ets_price_eur:.0f}/t & intra-EEA RFS shift {rfs_shift_pct:.0f}%",
        ),
        _risk_row(
            "Q4 Peak Hub Bottlenecks (Helsinki-Vantaa)",
            "Operational",
            q4_l,
            q4_i,
            "Pre-book Q4 Block Space Agreements (BSAs) 90 days ahead of November–December e-commerce peaks.",
            f"{len(anomalies_list)} deseasonalized operational shock(s) detected across {n} months",
        ),
    ]
    risk_matrix.sort(key=lambda item: item["score"], reverse=True)

    # --- 7. Serialize Charts & Structured Response ---
    monthly_series = [
        {
            "date": row["date"],
            "finnair_flights": int(row["finnair_flights"]),
            "asia_tons": round(float(row["asia_tons"]), 1),
            "europe_tons": round(float(row["europe_tons"]), 1),
            "north_atlantic_tons": round(float(row["north_atlantic_tons"]), 1),
            "total_cargo_tons": round(float(row["total_cargo_tons"]), 1),
            "belly_cargo_tons": round(float(row["belly_cargo_tons"]), 1),
            "rfs_truck_tons": round(float(row["rfs_truck_tons"]), 1),
            "posti_intl_parcels_k": round(float(row["posti_intl_parcels_k"]), 1),
            "posti_ebit_margin_pct": round(float(row["posti_ebit_margin_pct"]), 2),
            "fitted_cargo_tons": round(float(row["fitted_cargo_tons"]), 1),
            "is_anomaly": bool(row["is_anomaly"]),
        }
        for _, row in df.iterrows()
    ]

    quarterly_series = [
        {
            "quarter": row["quarter"],
            "total_cargo_tons": round(float(row["total_cargo_tons"]), 1),
            "posti_intl_parcels_k": round(float(row["posti_intl_parcels_k"]), 1),
            "posti_ebit_margin_pct": round(float(row["posti_ebit_margin_pct"]), 2),
        }
        for _, row in q_df.iterrows()
    ]

    forecast_series = [
        {
            "date": dt.strftime("%Y-%m-%d"),
            "baseline_tons": round(float(b), 1),
            "shocked_tons": round(float(s), 1),
        }
        for dt, b, s in zip(future_dates, baseline_forecast, shocked_forecast)
    ]

    return {
        "meta": {
            "app_version": "2.4.0",
            "months_count": n,
            "date_start": str(df["date"].iloc[0]),
            "date_end": str(df["date"].iloc[-1]),
            "data_source": data_source_label,
            "is_proxy_baseline": data_source_label == "schema_aligned_proxy_template",
            "complete_quarters_count": int(len(q_df)),
            "dropped_partial_quarters": dropped_partial_quarters,
            "parameters": {
                "horizon_months": horizon_months,
                "capacity_shock_pct": capacity_shock_pct,
                "rfs_shift_pct": rfs_shift_pct,
                "eu_ets_price_eur": eu_ets_price_eur,
                "posti_hub_share_pct": posti_hub_share_pct,
            },
        },
        "kpis": {
            "cargo_12m_tons": round(cargo_12m, 1),
            "cargo_yoy_pct": round(cargo_yoy_pct, 2),
            "flights_12m": flights_12m,
            "belly_12m_tons": round(belly_12m, 1),
            "rfs_12m_tons": round(rfs_12m, 1),
            "belly_share_pct": round(belly_share_pct, 1),
            "rfs_share_pct": round(rfs_share_pct, 1),
            "posti_parcels_12m_k": round(posti_parcels_12m_k, 1),
            "posti_ebit_avg_12m_pct": round(posti_ebit_avg_12m, 2),
            "corridors_12m": {
                "europe": {"tons": round(europe_12m, 1), "share_pct": round(europe_12m / max(1.0, cargo_12m) * 100.0, 1), "yoy_pct": round(europe_yoy, 1)},
                "asia": {"tons": round(asia_12m, 1), "share_pct": round(asia_12m / max(1.0, cargo_12m) * 100.0, 1), "yoy_pct": round(asia_yoy, 1)},
                "north_atlantic": {"tons": round(na_12m, 1), "share_pct": round(na_12m / max(1.0, cargo_12m) * 100.0, 1), "yoy_pct": round(na_yoy, 1)},
            },
        },
        "correlation": {
            "complete_quarters_n": int(len(q_df)),
            "dropped_partial_quarters": dropped_partial_quarters,
            "cargo_vs_parcels_r": r_parcels,
            "cargo_vs_parcels_r2": r2_parcels,
            "cargo_vs_parcels_p": p_parcels,
            "cargo_vs_parcels_yoy_r": yoy_r_parcels,
            "cargo_vs_parcels_yoy_p": yoy_p_parcels,
            "cargo_vs_ebit_r": r_ebit,
            "cargo_vs_ebit_r2": r2_ebit,
            "cargo_vs_ebit_p": p_ebit,
        },
        "forecast_metrics": {
            "horizon_months": horizon_months,
            "baseline_horizon_total_tons": round(float(np.sum(baseline_forecast)), 1),
            "shocked_horizon_total_tons": round(float(np.sum(shocked_forecast)), 1),
            "ridge_backtest_mape_pct": round(ridge_mape, 2),
            "ridge_backtest_rmse_tons": round(ridge_rmse, 1),
            "ridge_backtest_mase": round(ridge_mase, 3),
            "seasonal_naive_mape_pct": round(naive_mape, 2),
            "seasonal_naive_rmse_tons": round(naive_rmse, 1),
            "seasonal_naive_mase": round(naive_mase, 3),
            "beats_seasonal_naive": bool(ridge_mape < naive_mape),
            "anomaly_method": "Residual-Based IsolationForest (contamination=0.05 on deseasonalized cargo & EBIT residuals)",
            "anomalies_count": len(anomalies_list),
            "anomalies": anomalies_list,
        },
        "carbon_ets": {
            "methodology": "GLEC v3.2 / ISO 14083 WTW corridor-segmented model (EU ETS applies strictly to intra-EEA flights; extra-EEA long-haul under ICAO CORSIA)",
            "factors": {
                "long_haul_air_t_co2e_per_t": EF_LONG_HAUL_AIR_T_PER_T,
                "short_haul_eu_air_t_co2e_per_t": EF_SHORT_HAUL_EU_AIR_T_PER_T,
                "rfs_road_t_co2e_per_t": EF_RFS_ROAD_T_PER_T,
            },
            "eligible_intra_eu_belly_12m_tons": round(eu_belly_12m, 1),
            "long_haul_corsia_belly_12m_tons": round(long_haul_belly_12m, 1),
            "co2_total_hub_12m_tons": round(co2_total_hub_12m, 1),
            "co2_intra_eu_ets_12m_tons": round(co2_intra_eu_ets, 1),
            "co2_long_haul_corsia_12m_tons": round(co2_long_haul_corsia, 1),
            "co2_rfs_12m_tons": round(co2_rfs_road, 1),
            "shifted_eu_belly_tons": round(shifted_eu_tons, 1),
            "co2_saved_hub_tons": round(co2_saved_hub_tons, 1),
            "ets_cost_saved_hub_eur": round(ets_cost_saved_hub_eur, 0),
            "posti_hub_share_pct": posti_hub_share_pct,
            "co2_saved_posti_tons": round(co2_saved_posti_tons, 1),
            "ets_cost_saved_posti_eur": round(ets_cost_saved_posti_eur, 0),
        },
        "risk_matrix": risk_matrix,
        "series": {
            "monthly": monthly_series,
            "quarterly": quarterly_series,
            "forecast": forecast_series,
        },
    }
