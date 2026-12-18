"""OMAFA files on the Ontario Data Catalogue (Open Government Licence – Ontario).

Weekly prices come from Farm Market News, compiled by OMAFA. Corn prices are
for the Chatham-Kent area and will differ elsewhere in Ontario. Week numbers
are mapped to the Friday of that ISO week; the exact day of the quote is not
published.

County hay estimates are annual. The latest year is compared with the mean of
the five years before it, so one unusual year does not set the baseline.
"""
from __future__ import annotations

import io
from datetime import date

from ..core import SourceError, config, fetch_bytes, iso, utc_now


def _sheet_rows(raw: bytes, sheet: str) -> list[tuple]:
    try:
        import openpyxl
    except ImportError as exc:  # pragma: no cover
        raise SourceError("openpyxl is required to read OMAFA workbooks") from exc
    try:
        wb = openpyxl.load_workbook(io.BytesIO(raw), read_only=True, data_only=True)
    except Exception as exc:
        raise SourceError(f"workbook could not be opened: {exc}") from exc
    if sheet not in wb.sheetnames:
        raise SourceError(f"sheet '{sheet}' not found; the file layout may have changed")
    return list(wb[sheet].iter_rows(values_only=True))


def _num(x) -> float | None:
    return float(x) if isinstance(x, (int, float)) and not isinstance(x, bool) else None


def weekly(rows: list[tuple], col: int, weeks: int) -> list[dict]:
    """Rows of (year, week, ...) → [{t, v}] for the latest `weeks` numeric values."""
    pts = []
    for r in rows:
        if len(r) <= col:
            continue
        y, w, v = _num(r[0]), _num(r[1]), _num(r[col])
        if y is None or w is None or v is None or v == 0:
            continue
        y, w = int(y), int(w)
        if not (1990 <= y <= 2100 and 1 <= w <= 53):
            continue
        try:
            d = date.fromisocalendar(y, w, 5)
        except ValueError:
            continue
        pts.append({"t": d.isoformat(), "v": round(v, 4)})
    pts.sort(key=lambda p: p["t"])
    if not pts:
        raise SourceError("no weekly values found")
    return pts[-weeks:]


PRICE_SPECS = {
    "corn_cash": ("corn", "Corn Prices", 5, "Corn, old-crop cash price, Chatham-Kent area", "dollars per bushel"),
    "fed_steer": ("cattle", "CttlePrices_Basis", 2, "Fed steers over 1,250 lb, Ontario", "dollars per hundredweight, live"),
    "hog_formula": ("hog", "Swine Prices", 2, "Hogs, 100% formula price, Ontario", "dollars per 100 kg, dressed"),
}


def prices() -> dict:
    cfg = config()["omafa"]
    series, failures = {}, []
    cache: dict[str, bytes] = {}
    for sid, (file_key, sheet, col, label, unit) in PRICE_SPECS.items():
        try:
            raw = cache.get(file_key) or fetch_bytes(cfg[file_key])
            cache[file_key] = raw
            series[sid] = {"label": label, "unit": unit, "source": "ON-15", "points": weekly(_sheet_rows(raw, sheet), col, cfg["weeks"])}
        except SourceError as exc:
            failures.append(f"{sid}: {exc}")
    if not series:
        raise SourceError("; ".join(failures))
    return {"retrieved": iso(utc_now()), "latest_period": max(s["points"][-1]["t"] for s in series.values()), "series": series, "partial_failures": failures}


def hay_table(sheets: dict[str, list[tuple]], counties: list[str]) -> dict:
    """{'2025E': rows, ...} → per county: latest yield, production and five-year baseline."""
    by_year: dict[int, dict[str, dict]] = {}
    for name, rows in sheets.items():
        if not (len(name) >= 4 and name[:4].isdigit()):
            continue
        year = int(name[:4])
        table = {}
        for r in rows:
            if not r or not isinstance(r[0], str) or len(r) < 6:
                continue
            harvested, yld, prod_t = _num(r[2]), _num(r[3]), _num(r[5])
            if harvested is None or yld is None:
                continue
            table[r[0].strip()] = {"harvested_acres": harvested, "yield_tons_per_acre": yld, "production_kt": prod_t}
        if table:
            by_year[year] = table
    if not by_year:
        raise SourceError("no county hay tables found")
    latest = max(by_year)
    out = []
    for c in counties:
        cur = by_year[latest].get(c)
        prior = [by_year[y][c]["yield_tons_per_acre"] for y in range(latest - 5, latest) if y in by_year and c in by_year[y]]
        base = sum(prior) / len(prior) if len(prior) >= 3 else None
        out.append({
            "county": c,
            "year": latest,
            "yield": None if cur is None else round(cur["yield_tons_per_acre"], 2),
            "production_kt": None if cur is None or cur["production_kt"] is None else round(cur["production_kt"], 1),
            "harvested_acres": None if cur is None else round(cur["harvested_acres"]),
            "baseline_yield": None if base is None else round(base, 2),
            "baseline_years": len(prior),
            "pct_of_baseline": None if (cur is None or not base) else round(100 * cur["yield_tons_per_acre"] / base, 1),
        })
    for row in out:
        county = row["county"]
        row["history"] = [{"year": y, "yield": by_year[y][county]["yield_tons_per_acre"]}
                          for y in sorted(by_year) if county in by_year[y]]
    return {"year": latest, "counties": out}


def hay() -> dict:
    cfg = config()["omafa"]
    raw = fetch_bytes(cfg["hay"], timeout=45, attempts=2)
    try:
        import openpyxl
        wb = openpyxl.load_workbook(io.BytesIO(raw), read_only=True, data_only=True)
        sheets = {n: list(wb[n].iter_rows(values_only=True)) for n in wb.sheetnames}
    except Exception as exc:
        raise SourceError(f"hay workbook could not be read: {exc}") from exc
    t = hay_table(sheets, cfg["hay_counties"])
    return {"retrieved": iso(utc_now()), "latest_period": f"{t['year']}-12-31", **t}
