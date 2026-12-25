"""China Economy Pulse — Hybrid Cloud / Local ETL runner.

Usage:
  python3 etl/run_etl.py --mode cloud
  python3 etl/run_etl.py --mode local
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from etl.config import (  # noqa: E402
    COUNTRY_NAME,
    CURRENCY_CODE,
    INDUSTRIES,
    LOCAL_CONNECTORS,
    SERIES_CONFIG,
)
from etl.fetchers import (  # noqa: E402
    fetch_bis_sdmx_csv,
    fetch_dbnomics_series,
    fetch_eastmoney_rows,
    fetch_eastmoney_series,
    fetch_equity_basket,
    fetch_market_monthly,
    fetch_nbs_vital_stats,
    fetch_tier1_house_price,
    fetch_worldbank_indicator,
    fetch_worldbank_population_pyramid,
    fetch_yahoo_indexed_series,
    load_local_csv,
)

PUBLIC_DATA_DIR = ROOT_DIR / "public" / "data"
DASHBOARD_JSON = PUBLIC_DATA_DIR / "dashboard.json"
ETL_STATUS_JSON = PUBLIC_DATA_DIR / "etl_status.json"
LOCAL_DROP_DIR = ROOT_DIR / "data" / "local_drop"


def load_dotenv(env_path: Path) -> None:
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def load_previous_dashboard() -> Dict[str, Any]:
    if not DASHBOARD_JSON.exists():
        return {}
    try:
        return json.loads(DASHBOARD_JSON.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _prev_period_key(period: str, frequency: str, steps_back: int) -> Optional[str]:
    if frequency == "annual":
        if not period.isdigit():
            return None
        return str(int(period) - steps_back)
    if frequency == "quarterly":
        if "-Q" not in period:
            return None
        yr_s, q_s = period.split("-Q", 1)
        yr, q = int(yr_s), int(q_s)
        total_q = yr * 4 + (q - 1) - steps_back
        new_yr, new_q0 = divmod(total_q, 4)
        return f"{new_yr}-Q{new_q0 + 1}"
    # monthly
    if len(period) < 7 or "-" not in period:
        return None
    yr_s, mo_s = period.split("-", 1)
    yr, mo = int(yr_s), int(mo_s)
    total_m = yr * 12 + (mo - 1) - steps_back
    new_yr, new_m0 = divmod(total_m, 12)
    return f"{new_yr}-{new_m0 + 1:02d}"


def enrich_observations(
    raw_points: List[Tuple[str, float]],
    frequency: str,
    is_rate: bool,
) -> List[Dict[str, Any]]:
    """Deduplicate, sort ascending, and compute YoY and MoM/QoQ deltas."""
    dedup: Dict[str, float] = {}
    for p, v in raw_points:
        if v is not None:
            dedup[p] = float(v)
    sorted_dates = sorted(dedup.keys())
    yoy_step = 12 if frequency == "monthly" else 4 if frequency == "quarterly" else 1
    pop_step = 1

    enriched: List[Dict[str, Any]] = []
    for d in sorted_dates:
        val = dedup[d]
        yoy_val: Optional[float] = None
        pop_val: Optional[float] = None

        yoy_key = _prev_period_key(d, frequency, yoy_step)
        if yoy_key and yoy_key in dedup:
            base = dedup[yoy_key]
            if is_rate:
                yoy_val = round(val - base, 2)
            elif abs(base) > 1e-9:
                yoy_val = round(((val - base) / abs(base)) * 100.0, 2)

        pop_key = _prev_period_key(d, frequency, pop_step)
        if pop_key and pop_key in dedup:
            base_p = dedup[pop_key]
            if is_rate:
                pop_val = round(val - base_p, 2)
            elif abs(base_p) > 1e-9:
                pop_val = round(((val - base_p) / abs(base_p)) * 100.0, 2)

        enriched.append(
            {
                "date": d,
                "value": round(val, 4),
                "yoy": yoy_val,
                "pop": pop_val,
            }
        )
    return enriched


def _period_to_approx_date(period: str, frequency: str) -> Optional[dt.date]:
    try:
        if frequency == "annual":
            return dt.date(int(period[:4]), 12, 31)
        if frequency == "quarterly":
            yr = int(period[:4])
            q = int(period.split("-Q")[1])
            mo = q * 3
            return dt.date(yr, mo, 28)
        yr = int(period[:4])
        mo = int(period[5:7])
        return dt.date(yr, mo, 28)
    except Exception:
        return None


def compute_freshness(
    latest_date: Optional[str],
    frequency: str,
    origin: str,
    today: dt.date,
) -> str:
    if not latest_date:
        return "missing"
    approx = _period_to_approx_date(latest_date, frequency)
    if approx is None:
        return "missing"
    age_days = (today - approx).days

    if frequency == "annual":
        # Annual World Bank / UN WPP / NBS Yearbook series naturally publish with a 1-3 year lag
        if origin in ("World Bank API", "NBS / DBnomics API"):
            return "structural"
        return "fresh" if age_days <= 450 else "aging"
    if frequency == "quarterly":
        if "BIS" in origin:
            # BIS global credit & property statistics publish with ~2-quarter reporting lag
            return "fresh" if age_days <= 260 else "aging" if age_days <= 760 else "stale"
        return "fresh" if age_days <= 190 else "aging" if age_days <= 370 else "stale"
    # monthly
    return "fresh" if age_days <= 95 else "aging" if age_days <= 210 else "stale"


def merge_with_previous(
    new_points: List[Tuple[str, float]],
    prev_series: Optional[Dict[str, Any]],
) -> List[Tuple[str, float]]:
    """History-preservation merge guard: never overwrite multi-year history with a stub or outage."""
    prev_map: Dict[str, float] = {}
    if prev_series and prev_series.get("observations"):
        for obs in prev_series["observations"]:
            if obs.get("date") is not None and obs.get("value") is not None:
                prev_map[str(obs["date"])] = float(obs["value"])

    if not new_points:
        return sorted(prev_map.items(), key=lambda x: x[0])

    # Merge by date so newer prints append/update while older history is preserved
    merged = dict(prev_map)
    for d, v in new_points:
        merged[d] = v
    return sorted(merged.items(), key=lambda x: x[0])


def compute_industry_scorecards(
    all_series: List[Dict[str, Any]],
    current_year: int,
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    by_ind: Dict[str, List[Dict[str, Any]]] = {ind["id"]: [] for ind in INDUSTRIES}
    for s in all_series:
        if s["industry"] in by_ind:
            by_ind[s["industry"]].append(s)

    scorecards: List[Dict[str, Any]] = []
    status_counts = {"expanding": 0, "stable": 0, "contracting": 0}
    sector_scores: List[float] = []

    for ind in INDUSTRIES:
        ind_series = by_ind.get(ind["id"], [])
        weighted_sum = 0.0
        total_weight = 0.0
        contributors: List[Tuple[float, str, str]] = []

        for s in ind_series:
            w = float(s.get("weight") or 0.0)
            pol = s.get("polarity", "neutral")
            if w <= 0 or pol == "neutral":
                continue
            obs_list = [
                o
                for o in s.get("observations", [])
                if o.get("date") and int(str(o["date"])[:4]) <= current_year
            ]
            if not obs_list:
                continue
            latest = obs_list[-1]
            metric = latest.get("yoy")
            if metric is None:
                continue
            signed = float(metric) if pol == "higher_better" else -float(metric)
            clamped = max(-25.0, min(25.0, signed))
            weighted_sum += clamped * w
            total_weight += w

            delta_fmt = (
                f"{metric:+.1f} pp" if s.get("isRate") else f"{metric:+.1f}%"
            )
            contributors.append((clamped * w, s["title"], f"{delta_fmt} YoY"))

        score = round(weighted_sum / total_weight, 1) if total_weight > 0 else 0.0
        if score >= 2.0:
            status = "Expanding"
            status_counts["expanding"] += 1
        elif score <= -2.0:
            status = "Contracting"
            status_counts["contracting"] += 1
        else:
            status = "Stable"
            status_counts["stable"] += 1

        sector_scores.append(score)

        # Primary KPI: highest-weight populated series
        populated = [s for s in ind_series if s.get("observations")]
        populated.sort(key=lambda x: (-float(x.get("weight") or 0.0), x["id"]))
        primary_kpi = None
        sparkline: List[Dict[str, Any]] = []

        if populated:
            lead = populated[0]
            obs = lead["observations"]
            last_obs = obs[-1]
            primary_kpi = {
                "seriesId": lead["id"],
                "label": lead["title"],
                "value": last_obs["value"],
                "unit": lead["unit"],
                "date": last_obs["date"],
                "yoy": last_obs["yoy"],
                "pop": last_obs["pop"],
                "isRate": lead["isRate"],
            }
            sparkline = [
                {"date": o["date"], "value": o["value"]} for o in obs[-14:]
            ]

        # Auto-generate concise executive takeaway citing strongest driver
        if contributors:
            contributors.sort(key=lambda x: abs(x[0]), reverse=True)
            top_score, top_name, top_delta = contributors[0]
            if status == "Expanding":
                takeaway = f"Positive momentum led by {top_name} ({top_delta}), signaling constructive near-term business prospects."
            elif status == "Contracting":
                takeaway = f"Headwinds centered on {top_name} ({top_delta}), weighing on near-term corporate operating visibility."
            else:
                direction = "supported" if top_score >= 0 else "tempered"
                takeaway = f"Mixed signals across tracked metrics, {direction} by {top_name} ({top_delta})."
        else:
            takeaway = "Tracking official structural indicators and market benchmarks."

        scorecards.append(
            {
                "industryId": ind["id"],
                "name": ind["name"],
                "shortName": ind["shortName"],
                "icon": ind["icon"],
                "accent": ind["accent"],
                "description": ind["description"],
                "status": status,
                "prospectScore": score,
                "seriesCount": len(ind_series),
                "primaryKpi": primary_kpi,
                "sparkline": sparkline,
                "takeaway": takeaway,
            }
        )

    overall_score = (
        round(sum(sector_scores) / len(sector_scores), 1) if sector_scores else 0.0
    )
    if overall_score >= 2.0:
        overall_status = "Expanding"
    elif overall_score <= -2.0:
        overall_status = "Contracting"
    else:
        overall_status = "Stable"

    return scorecards, {
        "overallScore": overall_score,
        "overallStatus": overall_status,
        "statusCounts": status_counts,
    }


def run_pipeline(mode: str) -> None:
    if mode == "local":
        load_dotenv(ROOT_DIR / ".env")

    now_utc = dt.datetime.now(dt.timezone.utc)
    today = now_utc.date()
    prev_dashboard = load_previous_dashboard()
    prev_series_map: Dict[str, Dict[str, Any]] = {
        s["id"]: s for s in prev_dashboard.get("series", []) if s.get("id")
    }

    print(f"[China Economy Pulse ETL] Running in --mode {mode} at {now_utc.isoformat()}")

    # 1. Pre-fetch shared EastMoney reports concurrently so each official table is downloaded once
    em_reports_needed: Dict[str, str] = {}
    for cfg in SERIES_CONFIG:
        if cfg["fetcher"] == "eastmoney":
            rpt = cfg["params"]["report_name"]
            em_reports_needed[rpt] = cfg["params"].get("date_col", "REPORT_DATE")

    em_cache: Dict[str, List[Dict[str, Any]]] = {}
    failed_fetches: List[Dict[str, str]] = []

    def _fetch_em_table(item: Tuple[str, str]) -> Tuple[str, List[Dict[str, Any]], Optional[str]]:
        rpt, dcol = item
        try:
            max_pages = 5 if rpt == "RPTA_WEB_RATE" else 2
            rows = fetch_eastmoney_rows(rpt, sort_col=dcol, page_size=500, max_pages=max_pages)
            return rpt, rows, None
        except Exception as exc:
            return rpt, [], str(exc)

    with ThreadPoolExecutor(max_workers=6) as pool:
        for rpt, rows, err in pool.map(_fetch_em_table, em_reports_needed.items()):
            if err:
                print(f"  [WARN] EastMoney {rpt} failed: {err}")
            else:
                em_cache[rpt] = rows
                print(f"  [OK]   EastMoney {rpt}: {len(rows)} rows")

    # 2. Fetch all configured series concurrently
    def _process_series(
        cfg: Dict[str, Any],
    ) -> Tuple[str, List[Tuple[str, float]], Optional[List[Dict[str, Any]]], Optional[str]]:
        sid = cfg["id"]
        fetcher = cfg["fetcher"]
        p = cfg["params"]
        constituents: Optional[List[Dict[str, Any]]] = None
        try:
            if fetcher == "eastmoney":
                rpt = p["report_name"]
                cached = em_cache.get(rpt)
                if not cached:
                    raise RuntimeError(f"Cached EastMoney report {rpt} empty")
                pts = fetch_eastmoney_series(
                    report_name=rpt,
                    field=p["field"],
                    frequency=cfg["frequency"],
                    date_col=p.get("date_col", "REPORT_DATE"),
                    scale=float(p.get("scale", 1.0)),
                    offset=float(p.get("offset", 0.0)),
                    subtract_field=p.get("subtract_field"),
                    min_year=int(p.get("min_year", 2005)),
                    cached_rows=cached,
                )
            elif fetcher == "tier1_house":
                pts = fetch_tier1_house_price(
                    field=p["field"], min_year=int(p.get("min_year", 2011))
                )
            elif fetcher == "bis_sdmx":
                pts = fetch_bis_sdmx_csv(
                    dataflow=p["dataflow"],
                    series_key=p["series_key"],
                    version=p.get("version", "1.0"),
                    scale=float(p.get("scale", 1.0)),
                    min_year=int(p.get("min_year", 2000)),
                )
            elif fetcher == "dbnomics":
                pts = fetch_dbnomics_series(
                    provider=p["provider"],
                    dataset=p["dataset"],
                    series_code=p["series_code"],
                    scale=float(p.get("scale", 1.0)),
                    min_year=int(p.get("min_year", 2000)),
                )
            elif fetcher == "worldbank":
                pts = fetch_worldbank_indicator(
                    indicator=p["indicator"],
                    scale=float(p.get("scale", 1.0)),
                    min_year=int(p.get("min_year", 2000)),
                )
            elif fetcher == "yahoo_single":
                if p.get("indexed"):
                    pts = fetch_yahoo_indexed_series(
                        p["symbol"], base_year=p.get("base_year", "2019")
                    )
                else:
                    pts = fetch_market_monthly(p["symbol"], fqt=0)
            elif fetcher == "equity_basket":
                pts, constituents = fetch_equity_basket(p["constituents"], base_year="2019")
            else:
                raise RuntimeError(f"Unknown fetcher: {fetcher}")
            return sid, pts, constituents, None
        except Exception as exc:
            return sid, [], None, str(exc)

    raw_results: Dict[str, Tuple[List[Tuple[str, float]], Optional[List[Dict[str, Any]]]]] = {}
    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = {pool.submit(_process_series, cfg): cfg for cfg in SERIES_CONFIG}
        for fut in as_completed(futures):
            cfg = futures[fut]
            sid, pts, constituents, err = fut.result()
            if err:
                print(f"  [WARN] {sid} failed: {err}")
                failed_fetches.append({"id": sid, "title": cfg["title"], "error": err})
            raw_results[sid] = (pts, constituents)

    # 3. Fetch Population Pyramid & Vital Stats
    pop_pyramid = prev_dashboard.get("populationPyramid")
    try:
        pop_pyramid = fetch_worldbank_population_pyramid()
        print(f"  [OK]   Population Pyramid: {len(pop_pyramid['years'])} snapshot years ({pop_pyramid['years'][0]}–{pop_pyramid['latestYear']})")
    except Exception as exc:
        print(f"  [WARN] Population Pyramid fetch failed: {exc}")
        failed_fetches.append({"id": "population_pyramid", "title": "Population Pyramid", "error": str(exc)})

    vital_stats = prev_dashboard.get("vitalStats")
    try:
        vital_stats = fetch_nbs_vital_stats()
        print(
            f"  [OK]   Vital Stats: {len(vital_stats['birthDeathRates'])} birth/death yrs, "
            f"{len(vital_stats['marriagesDivorces'])} marriage/divorce yrs"
        )
    except Exception as exc:
        print(f"  [WARN] Vital Stats fetch failed: {exc}")
        failed_fetches.append({"id": "vital_stats", "title": "NBS Vital Stats", "error": str(exc)})

    # 4. Assemble all series with history-preservation guard & freshness
    built_series: List[Dict[str, Any]] = []
    new_data_updates: List[Dict[str, Any]] = []
    stale_series: List[Dict[str, Any]] = []

    for cfg in SERIES_CONFIG:
        sid = cfg["id"]
        new_pts, constituents = raw_results.get(sid, ([], None))
        prev_s = prev_series_map.get(sid)
        merged_pts = merge_with_previous(new_pts, prev_s)

        if not constituents and prev_s and prev_s.get("constituents"):
            constituents = prev_s["constituents"]

        enriched = enrich_observations(merged_pts, cfg["frequency"], cfg["isRate"])
        latest_obs = enriched[-1] if enriched else None
        latest_date = latest_obs["date"] if latest_obs else None
        freshness = compute_freshness(latest_date, cfg["frequency"], cfg["origin"], today)

        prev_latest = prev_s.get("latestDate") if prev_s else None
        if latest_date and latest_date != prev_latest:
            new_data_updates.append(
                {
                    "id": sid,
                    "title": cfg["title"],
                    "previousDate": prev_latest,
                    "latestDate": latest_date,
                }
            )
        if freshness in ("stale", "missing"):
            stale_series.append(
                {
                    "id": sid,
                    "title": cfg["title"],
                    "latestDate": latest_date,
                    "freshness": freshness,
                }
            )

        item: Dict[str, Any] = {
            "id": sid,
            "industry": cfg["industry"],
            "title": cfg["title"],
            "subtitle": cfg["subtitle"],
            "unit": cfg["unit"],
            "frequency": cfg["frequency"],
            "chartType": cfg["chartType"],
            "isRate": cfg["isRate"],
            "polarity": cfg["polarity"],
            "weight": cfg["weight"],
            "sourceName": cfg["sourceName"],
            "sourceCode": cfg["sourceCode"],
            "origin": cfg["origin"],
            "freshness": freshness,
            "latestDate": latest_date,
            "latestValue": latest_obs["value"] if latest_obs else None,
            "latestYoy": latest_obs["yoy"] if latest_obs else None,
            "latestPop": latest_obs["pop"] if latest_obs else None,
            "observations": enriched,
        }
        if constituents:
            item["constituents"] = constituents
        built_series.append(item)

    # 5. Inspect & optionally ingest Local CSV Drop connectors
    local_connectors_status: List[Dict[str, Any]] = []
    for lc in LOCAL_CONNECTORS:
        csv_path = LOCAL_DROP_DIR / lc["filename"]
        pts = load_local_csv(csv_path) if mode == "local" else []
        prev_lc_series = prev_series_map.get(lc["id"])
        merged_lc = merge_with_previous(pts, prev_lc_series)
        active = len(merged_lc) > 0
        latest_lc_date = merged_lc[-1][0] if active else None

        local_connectors_status.append(
            {
                "id": lc["id"],
                "industry": lc["industry"],
                "title": lc["title"],
                "filename": lc["filename"],
                "sourceName": lc["sourceName"],
                "portalUrl": lc["portalUrl"],
                "active": active,
                "latestDate": latest_lc_date,
            }
        )

        if active:
            enriched_lc = enrich_observations(merged_lc, lc["frequency"], lc["isRate"])
            last_lc = enriched_lc[-1]
            fresh_lc = compute_freshness(last_lc["date"], lc["frequency"], "Local ETL", today)
            prev_latest = prev_lc_series.get("latestDate") if prev_lc_series else None
            if last_lc["date"] != prev_latest:
                new_data_updates.append(
                    {
                        "id": lc["id"],
                        "title": lc["title"],
                        "previousDate": prev_latest,
                        "latestDate": last_lc["date"],
                    }
                )
            built_series.append(
                {
                    "id": lc["id"],
                    "industry": lc["industry"],
                    "title": lc["title"],
                    "subtitle": lc["subtitle"],
                    "unit": lc["unit"],
                    "frequency": lc["frequency"],
                    "chartType": lc["chartType"],
                    "isRate": lc["isRate"],
                    "polarity": lc["polarity"],
                    "weight": lc["weight"],
                    "sourceName": lc["sourceName"],
                    "sourceCode": lc["sourceCode"],
                    "origin": "Local ETL",
                    "freshness": fresh_lc,
                    "latestDate": last_lc["date"],
                    "latestValue": last_lc["value"],
                    "latestYoy": last_lc["yoy"],
                    "latestPop": last_lc["pop"],
                    "observations": enriched_lc,
                }
            )

    # 6. Compute Executive Scorecards & Overall Status
    scorecards, summary = compute_industry_scorecards(built_series, today.year)

    local_attention_reasons: List[str] = []
    if failed_fetches:
        local_attention_reasons.append(
            f"{len(failed_fetches)} cloud feed(s) encountered upstream errors."
        )
    if stale_series:
        local_attention_reasons.append(
            f"{len(stale_series)} tracked series are stale or missing."
        )
    needs_local_attention = len(local_attention_reasons) > 0

    generated_at = now_utc.strftime("%Y-%m-%dT%H:%M:%SZ")
    dashboard_payload: Dict[str, Any] = {
        "meta": {
            "countryName": COUNTRY_NAME,
            "currencyCode": CURRENCY_CODE,
            "generatedAt": generated_at,
            "etlMode": mode,
            "overallStatus": summary["overallStatus"],
            "overallScore": summary["overallScore"],
            "statusCounts": summary["statusCounts"],
            "totalIndustries": len(INDUSTRIES),
            "totalSeries": len(built_series),
            "newDataUpdates": new_data_updates,
            "needsLocalAttention": needs_local_attention,
            "localAttentionReasons": local_attention_reasons,
        },
        "industries": INDUSTRIES,
        "scorecards": scorecards,
        "series": built_series,
        "localConnectors": local_connectors_status,
    }
    if pop_pyramid:
        dashboard_payload["populationPyramid"] = pop_pyramid
    if vital_stats:
        dashboard_payload["vitalStats"] = vital_stats

    etl_status_payload: Dict[str, Any] = {
        "generatedAt": generated_at,
        "etlMode": mode,
        "totalSeries": len(built_series),
        "newDataUpdates": new_data_updates,
        "failedCloudFetches": failed_fetches,
        "staleSeries": stale_series,
        "needsLocalAttention": needs_local_attention,
        "localAttentionReasons": local_attention_reasons,
    }

    PUBLIC_DATA_DIR.mkdir(parents=True, exist_ok=True)
    DASHBOARD_JSON.write_text(
        json.dumps(dashboard_payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    ETL_STATUS_JSON.write_text(
        json.dumps(etl_status_payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print(
        f"[DONE] Wrote {len(built_series)} series across {len(INDUSTRIES)} sectors "
        f"| Overall: {summary['overallStatus']} ({summary['overallScore']:+.1f}) "
        f"| Failed: {len(failed_fetches)} | Stale: {len(stale_series)}"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="China Economy Pulse Hybrid ETL")
    parser.add_argument(
        "--mode",
        choices=["cloud", "local"],
        default="local",
        help="Execution mode (cloud preserves prior local CSV series; local ingests data/local_drop/)",
    )
    args = parser.parse_args()
    run_pipeline(args.mode)


if __name__ == "__main__":
    main()
