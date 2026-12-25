"""Stdlib-only HTTP & CSV fetchers for China Economy Pulse.

All data comes strictly from officially published statistical feeds and exchange quotes:
  - EastMoney Datacenter JSON (official NBS, PBOC, GAC, SAFE monthly/quarterly releases)
  - DBnomics API (official BIS SDMX credit/DSR/property & NBS Annual Statistical Yearbook)
  - World Bank WDI / UN WPP API (5-year age/sex population cohorts, labor, health, tech, trade, energy)
  - Yahoo Finance Chart API (SSE/SZSE/HKEX indices, FX, and sector bellwethers)
  - Local CSV drop templates (data/local_drop/*.csv)
"""
from __future__ import annotations

import csv
import datetime as dt
import io
import json
import math
import ssl
import threading
import time
import urllib.parse
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

_YAHOO_LOCK = threading.Lock()
_LAST_YAHOO_TS = 0.0
_DBN_LOCK = threading.Lock()
_LAST_DBN_TS = 0.0
_EQUITY_CACHE: Dict[Tuple[str, int], List[Tuple[str, float]]] = {}
_BIS_BULK_CACHE: Dict[str, Dict[str, List[Tuple[str, float]]]] = {}
_CACHE_LOCK = threading.Lock()

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)


def _ssl_context() -> ssl.SSLContext:
    try:
        import certifi  # type: ignore

        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        return ssl.create_default_context()


SSL_CTX = _ssl_context()


def http_get_json(url: str, timeout: int = 20, retries: int = 3) -> Any:
    last_err: Optional[Exception] = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": USER_AGENT,
                    "Accept": "application/json, text/plain, */*",
                },
            )
            with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
                raw = resp.read().decode("utf-8", errors="ignore")
                return json.loads(raw)
        except Exception as exc:
            last_err = exc
            if attempt < retries - 1:
                time.sleep(0.8 * (attempt + 1))
    raise RuntimeError(f"HTTP GET failed for {url}: {last_err}")


def _to_float(val: Any) -> Optional[float]:
    if val is None or val == "" or val == "NA":
        return None
    try:
        num = float(val)
        if math.isnan(num) or math.isinf(num):
            return None
        return num
    except (TypeError, ValueError):
        return None


def _date_to_period(date_str: str, frequency: str) -> Optional[str]:
    s = str(date_str or "").strip()
    if len(s) < 4:
        return None
    yr = s[:4]
    if not yr.isdigit():
        return None
    if frequency == "annual":
        return yr
    if len(s) < 7:
        return None
    mo_str = s[5:7]
    if not mo_str.isdigit():
        return None
    mo = int(mo_str)
    if not (1 <= mo <= 12):
        return None
    if frequency == "quarterly":
        q = (mo - 1) // 3 + 1
        return f"{yr}-Q{q}"
    return f"{yr}-{mo:02d}"


def fetch_eastmoney_rows(
    report_name: str,
    sort_col: str = "REPORT_DATE",
    filter_expr: Optional[str] = None,
    page_size: int = 500,
    max_pages: int = 6,
) -> List[Dict[str, Any]]:
    """Fetch paginated rows from EastMoney's official NBS/PBOC/GAC JSON mirror."""
    rows: List[Dict[str, Any]] = []
    for page in range(1, max_pages + 1):
        params = {
            "reportName": report_name,
            "columns": "ALL",
            "pageNumber": str(page),
            "pageSize": str(page_size),
            "sortColumns": sort_col,
            "sortTypes": "-1",
        }
        if filter_expr:
            params["filter"] = filter_expr
        url = (
            "https://datacenter-web.eastmoney.com/api/data/v1/get?"
            + urllib.parse.urlencode(params)
        )
        payload = http_get_json(url, timeout=20)
        result = payload.get("result")
        if not result or not result.get("data"):
            break
        batch = result["data"]
        rows.extend(batch)
        pages = int(result.get("pages") or 1)
        if page >= pages:
            break
    return rows


def fetch_eastmoney_series(
    report_name: str,
    field: str,
    frequency: str,
    date_col: str = "REPORT_DATE",
    scale: float = 1.0,
    offset: float = 0.0,
    subtract_field: Optional[str] = None,
    min_year: int = 2005,
    cached_rows: Optional[List[Dict[str, Any]]] = None,
) -> List[Tuple[str, float]]:
    """Extract a canonical (period, value) list from an EastMoney NBS/PBOC/GAC report."""
    rows = cached_rows if cached_rows is not None else fetch_eastmoney_rows(report_name, sort_col=date_col)
    # For daily/irregular series like LPR resampled to monthly, keep the latest date in each period.
    by_period: Dict[str, Tuple[str, float]] = {}
    for row in rows:
        raw_dt = str(row.get(date_col) or "")[:10]
        period = _date_to_period(raw_dt, frequency)
        if not period or int(period[:4]) < min_year:
            continue
        val = _to_float(row.get(field))
        if val is None:
            continue
        if subtract_field is not None:
            sub_val = _to_float(row.get(subtract_field))
            if sub_val is None:
                continue
            val = val - sub_val
        scaled = (val * scale) + offset
        existing = by_period.get(period)
        if existing is None or raw_dt > existing[0]:
            by_period[period] = (raw_dt, round(scaled, 4))
    return sorted(((p, v[1]) for p, v in by_period.items()), key=lambda x: x[0])


def fetch_tier1_house_price(
    field: str,
    min_year: int = 2011,
) -> List[Tuple[str, float]]:
    """Compute exact arithmetic mean across China's 4 Tier-1 cities from NBS 70-City survey."""
    cities = ["北京", "上海", "深圳", "广州"]
    city_maps: Dict[str, Dict[str, float]] = {}

    def _fetch_city(city: str) -> Tuple[str, Dict[str, float]]:
        rows = fetch_eastmoney_rows(
            "RPT_ECONOMY_HOUSE_PRICE",
            sort_col="REPORT_DATE",
            filter_expr=f'(CITY="{city}")',
            page_size=300,
            max_pages=2,
        )
        mapping: Dict[str, float] = {}
        for row in rows:
            period = _date_to_period(str(row.get("REPORT_DATE") or "")[:10], "monthly")
            if not period or int(period[:4]) < min_year:
                continue
            val = _to_float(row.get(field))
            if val is not None:
                # NBS 70-City index uses prior year same month = 100
                mapping[period] = val - 100.0
        return city, mapping

    with ThreadPoolExecutor(max_workers=4) as pool:
        for city, mapping in pool.map(_fetch_city, cities):
            city_maps[city] = mapping

    all_periods = sorted({p for m in city_maps.values() for p in m.keys()})
    out: List[Tuple[str, float]] = []
    for p in all_periods:
        vals = [city_maps[c][p] for c in cities if p in city_maps[c]]
        if len(vals) == len(cities):
            out.append((p, round(sum(vals) / len(vals), 2)))
    return out


def fetch_bis_bulk_dataflow(dataflow: str) -> Dict[str, List[Tuple[str, float]]]:
    """Download and cache official BIS bulk CSV zip from data.bis.org (pure stdlib zipfile+csv)."""
    with _CACHE_LOCK:
        if dataflow in _BIS_BULK_CACHE:
            return _BIS_BULK_CACHE[dataflow]

    url = f"https://data.bis.org/static/bulk/{dataflow}_csv_col.zip"
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30, context=SSL_CTX) as resp:
        raw = resp.read()

    parsed: Dict[str, List[Tuple[str, float]]] = {}
    with zipfile.ZipFile(io.BytesIO(raw)) as zf:
        csv_name = zf.namelist()[0]
        with zf.open(csv_name) as fh:
            reader = csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8-sig"))
            cols = reader.fieldnames or []
            period_cols = [
                c
                for c in cols
                if len(c) >= 4
                and c[:4].isdigit()
                and (len(c) == 4 or "-Q" in c or (len(c) == 7 and c[4] == "-"))
            ]
            for row in reader:
                series_key = (row.get("Series") or row.get("KEY") or "").strip()
                if not series_key or ":CN" not in series_key:
                    continue
                pts: List[Tuple[str, float]] = []
                for p in period_cols:
                    num = _to_float(row.get(p))
                    if num is not None:
                        pts.append((p, num))
                if pts:
                    pts.sort(key=lambda x: x[0])
                    parsed[series_key] = pts

    with _CACHE_LOCK:
        _BIS_BULK_CACHE[dataflow] = parsed
    return parsed


def fetch_bis_sdmx_csv(
    dataflow: str,
    series_key: str,
    version: str = "1.0",
    scale: float = 1.0,
    min_year: int = 2000,
) -> List[Tuple[str, float]]:
    """Fetch official BIS series via direct SDMX v2 CSV API, falling back to official BIS bulk CSV."""
    # 1. Primary: Direct BIS SDMX v2 CSV API (https://stats.bis.org/api/v2/data/dataflow/BIS/...)
    sdmx_url = (
        f"https://stats.bis.org/api/v2/data/dataflow/BIS/{dataflow}/{version}/"
        f"{urllib.parse.quote(series_key, safe='.')}?format=csv"
    )
    try:
        req = urllib.request.Request(
            sdmx_url,
            headers={"User-Agent": USER_AGENT, "Accept": "text/csv, */*"},
        )
        with urllib.request.urlopen(req, timeout=10, context=SSL_CTX) as resp:
            body = resp.read().decode("utf-8-sig", errors="ignore")
            reader = csv.DictReader(io.StringIO(body))
            out: List[Tuple[str, float]] = []
            for row in reader:
                p = str(row.get("TIME_PERIOD") or "").strip()
                num = _to_float(row.get("OBS_VALUE"))
                if not p or num is None or len(p) < 4 or not p[:4].isdigit():
                    continue
                if int(p[:4]) < min_year:
                    continue
                out.append((p, round(num * scale, 4)))
            if out:
                out.sort(key=lambda x: x[0])
                return out
    except Exception:
        pass

    # 2. Automatic official fallback: BIS Data Portal bulk CSV archive (updated directly by BIS)
    colon_key = series_key.replace(".", ":")
    bulk_map = fetch_bis_bulk_dataflow(dataflow)
    raw_pts = bulk_map.get(colon_key, [])
    if raw_pts:
        return [
            (p, round(v * scale, 4))
            for p, v in raw_pts
            if int(p[:4]) >= min_year
        ]

    # 3. Last-resort fallback: DBnomics BIS mirror
    return fetch_dbnomics_series("BIS", dataflow, series_key, scale=scale, min_year=min_year)


def fetch_dbnomics_series(
    provider: str,
    dataset: str,
    series_code: str,
    scale: float = 1.0,
    min_year: int = 2000,
) -> List[Tuple[str, float]]:
    """Fetch an official BIS or NBS series from DBnomics v22 API (throttled to avoid 429)."""
    global _LAST_DBN_TS
    url = (
        f"https://api.db.nomics.world/v22/series/{provider}/{dataset}/"
        f"{urllib.parse.quote(series_code, safe='.')}?observations=1"
    )
    with _DBN_LOCK:
        elapsed = time.time() - _LAST_DBN_TS
        if elapsed < 0.7:
            time.sleep(0.7 - elapsed)
        payload = http_get_json(url, timeout=20, retries=3)
        _LAST_DBN_TS = time.time()
    docs = payload.get("series", {}).get("docs", [])
    if not docs:
        return []
    doc = docs[0]
    periods = doc.get("period", [])
    values = doc.get("value", [])
    out: List[Tuple[str, float]] = []
    for p, v in zip(periods, values):
        num = _to_float(v)
        if num is None:
            continue
        p_str = str(p).strip()
        if len(p_str) < 4 or not p_str[:4].isdigit() or int(p_str[:4]) < min_year:
            continue
        out.append((p_str, round(num * scale, 4)))
    out.sort(key=lambda x: x[0])
    return out


def fetch_worldbank_indicator(
    indicator: str,
    scale: float = 1.0,
    min_year: int = 2000,
    country: str = "CHN",
) -> List[Tuple[str, float]]:
    """Fetch an annual World Bank WDI indicator for China."""
    url = (
        f"https://api.worldbank.org/v2/country/{country}/indicator/{indicator}"
        f"?format=json&per_page=100&date={min_year}:2026"
    )
    payload = http_get_json(url, timeout=20)
    if not isinstance(payload, list) or len(payload) < 2 or not payload[1]:
        return []
    out: List[Tuple[str, float]] = []
    for row in payload[1]:
        yr = str(row.get("date") or "").strip()
        val = _to_float(row.get("value"))
        if not yr.isdigit() or val is None:
            continue
        out.append((yr, round(val * scale, 4)))
    out.sort(key=lambda x: x[0])
    return out


PYRAMID_AGE_CODES: List[Tuple[str, str]] = [
    ("0004", "0-4"),
    ("0509", "5-9"),
    ("1014", "10-14"),
    ("1519", "15-19"),
    ("2024", "20-24"),
    ("2529", "25-29"),
    ("3034", "30-34"),
    ("3539", "35-39"),
    ("4044", "40-44"),
    ("4549", "45-49"),
    ("5054", "50-54"),
    ("5559", "55-59"),
    ("6064", "60-64"),
    ("6569", "65-69"),
    ("7074", "70-74"),
    ("7579", "75-79"),
    ("80UP", "80+"),
]


def fetch_worldbank_population_pyramid(
    years: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Build exact 17-bracket Male/Female 5-year Population Pyramid from World Bank / UN WPP."""
    target_years = years or ["2000", "2005", "2010", "2015", "2020", "2025"]
    indicators = ["SP.POP.TOTL.MA.IN", "SP.POP.TOTL.FE.IN"]
    for code, _ in PYRAMID_AGE_CODES:
        indicators.append(f"SP.POP.{code}.MA.5Y")
        indicators.append(f"SP.POP.{code}.FE.5Y")

    def _fetch_one(ind: str) -> Tuple[str, Dict[str, float]]:
        rows = fetch_worldbank_indicator(ind, scale=1.0, min_year=2000)
        return ind, {yr: val for yr, val in rows}

    data_map: Dict[str, Dict[str, float]] = {}
    with ThreadPoolExecutor(max_workers=10) as pool:
        for ind, mp in pool.map(_fetch_one, indicators):
            data_map[ind] = mp

    by_year: Dict[str, Any] = {}
    valid_years: List[str] = []

    for yr in target_years:
        male_tot = data_map.get("SP.POP.TOTL.MA.IN", {}).get(yr)
        female_tot = data_map.get("SP.POP.TOTL.FE.IN", {}).get(yr)
        if male_tot is None or female_tot is None:
            continue
        total_pop = male_tot + female_tot
        if total_pop <= 0:
            continue

        brackets: List[Dict[str, Any]] = []
        youth_pop = 0.0
        working_pop = 0.0
        senior_pop = 0.0
        complete = True

        for idx, (code, label) in enumerate(PYRAMID_AGE_CODES):
            m_pct_of_m = data_map.get(f"SP.POP.{code}.MA.5Y", {}).get(yr)
            f_pct_of_f = data_map.get(f"SP.POP.{code}.FE.5Y", {}).get(yr)
            if m_pct_of_m is None or f_pct_of_f is None:
                complete = False
                break
            m_count = male_tot * (m_pct_of_m / 100.0)
            f_count = female_tot * (f_pct_of_f / 100.0)
            m_m = m_count / 1_000_000.0
            f_m = f_count / 1_000_000.0
            m_share_tot = (m_count / total_pop) * 100.0
            f_share_tot = (f_count / total_pop) * 100.0

            if idx <= 2:  # 0-14
                youth_pop += m_count + f_count
            elif idx <= 12:  # 15-64
                working_pop += m_count + f_count
            else:  # 65+
                senior_pop += m_count + f_count

            brackets.append(
                {
                    "ageGroup": label,
                    "maleM": round(m_m, 2),
                    "femaleM": round(f_m, 2),
                    "malePct": round(m_share_tot, 2),
                    "femalePct": round(f_share_tot, 2),
                }
            )

        if not complete or len(brackets) != len(PYRAMID_AGE_CODES):
            continue

        valid_years.append(yr)
        by_year[yr] = {
            "totalM": round(total_pop / 1_000_000.0, 2),
            "maleTotalM": round(male_tot / 1_000_000.0, 2),
            "femaleTotalM": round(female_tot / 1_000_000.0, 2),
            "maleSharePct": round((male_tot / total_pop) * 100.0, 1),
            "femaleSharePct": round((female_tot / total_pop) * 100.0, 1),
            "youthPct": round((youth_pop / total_pop) * 100.0, 1),
            "workingAgePct": round((working_pop / total_pop) * 100.0, 1),
            "seniorPct": round((senior_pop / total_pop) * 100.0, 1),
            "brackets": brackets,
        }

    if not valid_years:
        raise RuntimeError("No valid World Bank population pyramid snapshots fetched.")

    return {
        "sourceName": "World Bank / UN World Population Prospects (WPP)",
        "origin": "World Bank API",
        "years": valid_years,
        "latestYear": valid_years[-1],
        "byYear": by_year,
    }


def fetch_nbs_vital_stats() -> Dict[str, Any]:
    """Fetch official NBS Birth/Death Rates (A_A0302) and Marriages/Divorces (A_A0P0C)."""
    birth_rates = dict(fetch_dbnomics_series("NBS", "A_A0302", "A030201", min_year=2010))
    death_rates = dict(fetch_dbnomics_series("NBS", "A_A0302", "A030202", min_year=2010))
    nat_growth = dict(fetch_dbnomics_series("NBS", "A_A0302", "A030203", min_year=2010))

    vital_years = sorted(set(birth_rates.keys()) & set(death_rates.keys()))
    birth_death_rates = []
    for yr in vital_years:
        br = round(birth_rates[yr], 2)
        dr = round(death_rates[yr], 2)
        ng = round(nat_growth[yr], 2) if yr in nat_growth else round(br - dr, 2)
        birth_death_rates.append(
            {
                "year": yr,
                "birthRate": br,
                "deathRate": dr,
                "naturalGrowthRate": ng,
            }
        )

    # A0P0C01 = Registered Marriages (10,000 couples), A0P0C06 = Registered Divorces (10,000 couples)
    marriages_raw = dict(fetch_dbnomics_series("NBS", "A_A0P0C", "A0P0C01", min_year=2010))
    divorces_raw = dict(fetch_dbnomics_series("NBS", "A_A0P0C", "A0P0C06", min_year=2010))
    md_years = sorted(set(marriages_raw.keys()) & set(divorces_raw.keys()))
    marriages_divorces = []
    for yr in md_years:
        m_mil = marriages_raw[yr] / 100.0  # 10,000 -> millions
        d_mil = divorces_raw[yr] / 100.0
        ratio = (d_mil / m_mil * 100.0) if m_mil > 0 else 0.0
        marriages_divorces.append(
            {
                "year": yr,
                "marriages": round(m_mil, 2),
                "divorces": round(d_mil, 2),
                "divorceToMarriagePct": round(ratio, 1),
            }
        )

    return {
        "sourceName": "National Bureau of Statistics (NBS) & Ministry of Civil Affairs (MCA)",
        "origin": "NBS / DBnomics API",
        "birthDeathRates": birth_death_rates,
        "marriagesDivorces": marriages_divorces,
    }


def _symbol_to_tencent_code(symbol: str) -> Optional[str]:
    sym = symbol.strip().upper()
    if sym.endswith(".SS"):
        return f"sh{sym[:-3]}"
    if sym.endswith(".SZ"):
        return f"sz{sym[:-3]}"
    if sym.endswith(".HK"):
        return f"hk{sym[:-3].zfill(5)}"
    return None


def fetch_tencent_kline_monthly(
    symbol: str,
    adjust: str = "qfq",
    months: int = 140,
) -> List[Tuple[str, float]]:
    """Fetch official SSE/SZSE/HKEX monthly closes from Tencent Finance kline API."""
    code = _symbol_to_tencent_code(symbol)
    if not code:
        return []
    cache_key = (code, 1 if adjust == "qfq" else 0)
    with _CACHE_LOCK:
        if cache_key in _EQUITY_CACHE:
            return _EQUITY_CACHE[cache_key]

    url = f"https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param={code},month,,,{months},{adjust}"
    payload = http_get_json(url, timeout=15)
    stock_data = (payload.get("data") or {}).get(code) or {}
    key = f"{adjust}month" if adjust and f"{adjust}month" in stock_data else "month"
    klines = stock_data.get(key) or []

    by_month: Dict[str, float] = {}
    for row in klines:
        if not isinstance(row, list) or len(row) < 3:
            continue
        ym = str(row[0])[:7]
        close_val = _to_float(row[2])
        if len(ym) == 7 and close_val is not None and close_val > 0:
            by_month[ym] = round(close_val, 4)
    out = sorted(by_month.items(), key=lambda x: x[0])
    with _CACHE_LOCK:
        _EQUITY_CACHE[cache_key] = out
    return out


def fetch_ecb_usdcny_monthly(start_date: str = "2015-01-01") -> List[Tuple[str, float]]:
    """Fetch official ECB USD/CNY reference exchange rates via Frankfurter API and average monthly."""
    today_str = dt.date.today().strftime("%Y-%m-%d")
    url = f"https://api.frankfurter.app/{start_date}..{today_str}?from=USD&to=CNY"
    payload = http_get_json(url, timeout=20)
    rates = payload.get("rates") or {}
    buckets: Dict[str, List[float]] = {}
    for d_str, obj in rates.items():
        val = _to_float((obj or {}).get("CNY"))
        if val is None or val <= 0:
            continue
        ym = d_str[:7]
        buckets.setdefault(ym, []).append(val)
    return sorted(
        ((ym, round(sum(vs) / len(vs), 4)) for ym, vs in buckets.items()),
        key=lambda x: x[0],
    )


def fetch_yahoo_monthly(symbol: str, range_str: str = "11y") -> List[Tuple[str, float]]:
    """Fetch monthly close series from Yahoo Finance v8 chart endpoint (serialized to prevent 429)."""
    global _LAST_YAHOO_TS
    enc = urllib.parse.quote(symbol, safe="")
    hosts = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]

    with _YAHOO_LOCK:
        elapsed = time.time() - _LAST_YAHOO_TS
        if elapsed < 0.6:
            time.sleep(0.6 - elapsed)
        last_err: Optional[Exception] = None
        payload = None
        for host in hosts:
            try:
                url = f"https://{host}/v8/finance/chart/{enc}?interval=1mo&range={range_str}"
                payload = http_get_json(url, timeout=15, retries=2)
                _LAST_YAHOO_TS = time.time()
                break
            except Exception as exc:
                last_err = exc
                time.sleep(1.0)
        if payload is None:
            raise RuntimeError(f"Yahoo fetch failed for {symbol}: {last_err}")

    results = payload.get("chart", {}).get("result") or []
    if not results:
        return []
    res = results[0]
    timestamps = res.get("timestamp") or []
    indicators = res.get("indicators") or {}
    adj_list = (indicators.get("adjclose") or [{}])[0].get("adjclose")
    close_list = (indicators.get("quote") or [{}])[0].get("close")
    prices = adj_list if adj_list else close_list
    if not prices:
        return []

    by_month: Dict[str, float] = {}
    for ts, px in zip(timestamps, prices):
        val = _to_float(px)
        if val is None or val <= 0:
            continue
        d = dt.datetime.fromtimestamp(int(ts), tz=dt.timezone.utc)
        ym = d.strftime("%Y-%m")
        by_month[ym] = round(val, 4)
    return sorted(by_month.items(), key=lambda x: x[0])


def fetch_market_monthly(symbol: str, fqt: int = 0) -> List[Tuple[str, float]]:
    """Fetch monthly market series using Tencent Finance for SSE/SZSE/HKEX and ECB/BIS for USD/CNY."""
    if symbol.upper() == "CNY=X":
        try:
            pts = fetch_ecb_usdcny_monthly()
            if pts:
                return pts
        except Exception:
            pass
        return fetch_dbnomics_series("BIS", "WS_XRU", "M.CN.CNY.A", min_year=2015)

    if _symbol_to_tencent_code(symbol):
        adjust = "qfq" if fqt != 0 else ""
        pts = fetch_tencent_kline_monthly(symbol, adjust=adjust)
        if pts:
            return pts
    return fetch_yahoo_monthly(symbol, range_str="11y")


def fetch_yahoo_indexed_series(
    symbol: str,
    base_year: str = "2019",
    range_str: str = "11y",
) -> List[Tuple[str, float]]:
    """Fetch a single market symbol normalized to base_year average = 100."""
    raw = fetch_market_monthly(symbol, fqt=0)
    if not raw:
        return []
    base_vals = [v for d, v in raw if d.startswith(f"{base_year}-")]
    base = (sum(base_vals) / len(base_vals)) if base_vals else raw[0][1]
    if base <= 0:
        return []
    return [(d, round((v / base) * 100.0, 2)) for d, v in raw]


def fetch_equity_basket(
    constituents: List[Tuple[str, str]],
    base_year: str = "2019",
) -> Tuple[List[Tuple[str, float]], List[Dict[str, Any]]]:
    """Build an equal-weighted Base=100 index across blended A-share (.SS/.SZ) & HKEX (.HK) leaders."""
    per_ticker: Dict[str, Dict[str, float]] = {}
    constituent_meta: List[Dict[str, Any]] = []

    def _fetch_member(
        item: Tuple[str, str],
    ) -> Tuple[str, str, List[Tuple[str, float]], List[Tuple[str, float]]]:
        label, sym = item
        try:
            adj_pts = fetch_market_monthly(sym, fqt=1)
            spot_pts = fetch_market_monthly(sym, fqt=0)
            # Fall back to raw closes if forward-adjusted base year was depleted by large dividends
            has_base = any(d.startswith(f"{base_year}-") for d, _ in adj_pts)
            if not has_base and any(d.startswith(f"{base_year}-") for d, _ in spot_pts):
                adj_pts = spot_pts
        except Exception:
            adj_pts, spot_pts = [], []
        return label, sym, adj_pts, spot_pts

    with ThreadPoolExecutor(max_workers=min(5, len(constituents) or 1)) as pool:
        results = list(pool.map(_fetch_member, constituents))

    for label, sym, adj_pts, spot_pts in results:
        if not adj_pts:
            continue
        base_vals = [v for d, v in adj_pts if d.startswith(f"{base_year}-")]
        if base_vals:
            base = sum(base_vals) / len(base_vals)
        else:
            base = sum(v for _, v in adj_pts[:3]) / min(3, len(adj_pts))
        if base <= 0:
            continue

        norm_map = {d: (v / base) * 100.0 for d, v in adj_pts}
        per_ticker[sym] = norm_map

        latest_date, latest_adj = adj_pts[-1]
        spot_map = dict(spot_pts)
        latest_px = spot_map.get(latest_date, latest_adj)

        yoy_pct: Optional[float] = None
        if len(adj_pts) >= 13:
            target_prev = f"{int(latest_date[:4]) - 1}{latest_date[4:]}"
            adj_map = dict(adj_pts)
            prev_adj = adj_map.get(target_prev)
            if prev_adj and prev_adj > 0:
                yoy_pct = round(((latest_adj - prev_adj) / prev_adj) * 100.0, 1)

        constituent_meta.append(
            {
                "ticker": label,
                "symbol": sym,
                "latestPrice": round(latest_px, 2),
                "latestDate": latest_date,
                "yoyPct": yoy_pct,
            }
        )

    all_dates = sorted({d for m in per_ticker.values() for d in m.keys()})
    index_obs: List[Tuple[str, float]] = []
    for d in all_dates:
        vals = [m[d] for m in per_ticker.values() if d in m]
        if vals:
            index_obs.append((d, round(sum(vals) / len(vals), 2)))

    return index_obs, constituent_meta


def load_local_csv(csv_path: Path) -> List[Tuple[str, float]]:
    """Read a local drop CSV file with `date,value` rows, ignoring comments and blanks."""
    if not csv_path.exists():
        return []
    out: List[Tuple[str, float]] = []
    with csv_path.open("r", encoding="utf-8") as fh:
        reader = csv.reader(
            line for line in fh if line.strip() and not line.lstrip().startswith("#")
        )
        header = next(reader, None)
        if not header:
            return []
        for row in reader:
            if len(row) < 2:
                continue
            period = row[0].strip()
            val = _to_float(row[1].strip())
            if period and val is not None:
                out.append((period, round(val, 4)))
    out.sort(key=lambda x: x[0])
    return out
