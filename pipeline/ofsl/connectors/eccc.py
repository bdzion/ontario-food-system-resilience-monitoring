"""Environment and Climate Change Canada, MSC GeoMet OGC API.

Rivers: the latest seven days of provisional real-time discharge are averaged
and compared with the same calendar window (plus or minus seven days) in every
year of the approved daily record. The result is a percentile among past years.
This is a screening comparison. It is not the Ontario Low Water Response method,
which uses conservation authority thresholds and local judgement.

Alerts: public weather alerts in effect for Ontario, grouped by alert name.
"""
from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from statistics import median

from ..core import SourceError, config, fetch_json, iso, utc_now

API = "https://api.weather.gc.ca/collections"


def _features(collection: str, params: dict) -> list:
    data = fetch_json(f"{API}/{collection}/items", params={"f": "json", **params}, timeout=35, attempts=2)
    feats = data.get("features") if isinstance(data, dict) else None
    if feats is None:
        raise SourceError(f"{collection}: no features array")
    return feats


def window_mean(daily: dict[date, float], centre: date, half: int) -> float | None:
    vals = [daily[d] for d in (centre + timedelta(days=k) for k in range(-half, half + 1)) if d in daily]
    return sum(vals) / len(vals) if len(vals) >= half else None


def percentile_rank(value: float, sample: list[float]) -> float:
    """Share of past years with a lower window mean, in percent (ties count half)."""
    below = sum(1 for x in sample if x < value)
    equal = sum(1 for x in sample if x == value)
    return 100 * (below + 0.5 * equal) / len(sample)


def flow_class(pct: float | None) -> str:
    if pct is None:
        return "unknown"
    if pct < 10:
        return "much_below"
    if pct < 25:
        return "below"
    if pct <= 75:
        return "usual"
    if pct <= 90:
        return "above"
    return "much_above"


def july_history(daily: dict[date, float], half: int, minimum: int) -> list[dict]:
    """July 31 replay. Only earlier years enter a year's seasonal reference."""
    past: list[float] = []
    out = []
    for year in sorted({day.year for day in daily}):
        end = date(year, 7, 31)
        week = [daily.get(end - timedelta(days=i)) for i in range(7)]
        if all(v is not None for v in week) and len(past) >= minimum:
            flow = sum(week) / 7
            out.append({"year": year, "flow": flow, "percentile": percentile_rank(flow, past),
                        "years": len(past)})
        ref = window_mean(daily, end, half)
        if ref is not None:
            past.append(ref)
    return out


def climatology(station: str, today: date, half: int) -> tuple[list[float], list[int], list[dict]]:
    # The most recent 30 years of the approved record: a fixed, comparable baseline.
    span = f"{today.year - 31}-01-01/{today.year}-12-31"
    feats = _features("hydrometric-daily-mean", {"STATION_NUMBER": station, "datetime": span, "limit": 12000, "properties": "DATE,DISCHARGE", "sortby": "DATE"})
    daily: dict[date, float] = {}
    for f in feats:
        p = f["properties"]
        if p.get("DISCHARGE") is not None:
            daily[date.fromisoformat(p["DATE"][:10])] = float(p["DISCHARGE"])
    if not daily:
        raise SourceError(f"{station}: no approved daily discharge")
    years = sorted({d.year for d in daily})
    sample, used = [], []
    for y in years:
        try:
            centre = today.replace(year=y)
        except ValueError:  # 29 February
            centre = date(y, 2, 28)
        if centre >= today - timedelta(days=30):
            continue  # only approved past years
        m = window_mean(daily, centre, half)
        if m is not None:
            sample.append(m)
            used.append(y)
    return sample, used, july_history(daily, half, config()["rivers_min_years"])


def recent(station: str, days: int) -> tuple[float | None, str | None, list[dict]]:
    since = (utc_now() - timedelta(days=days + 1)).strftime("%Y-%m-%dT%H:%M:%SZ")
    feats = _features("hydrometric-realtime", {"STATION_NUMBER": station, "datetime": f"{since}/..", "limit": 5000, "properties": "DATETIME_LST,DISCHARGE"})
    by_day: dict[str, list[float]] = defaultdict(list)
    for f in feats:
        p = f["properties"]
        if p.get("DISCHARGE") is not None:
            by_day[p["DATETIME_LST"][:10]].append(float(p["DISCHARGE"]))
    if not by_day:
        return None, None, []
    days_sorted = sorted(by_day)
    means = [{"t": d, "v": round(sum(v) / len(v), 3)} for d, v in ((d, by_day[d]) for d in days_sorted)]
    last = means[-days:]
    if len(last) != days or date.fromisoformat(last[-1]["t"]) - date.fromisoformat(last[0]["t"]) != timedelta(days=days-1):
        return None, days_sorted[-1], means
    return sum(x["v"] for x in last) / len(last), days_sorted[-1], means


def rivers() -> dict:
    cfg = config()
    half = cfg["rivers_climatology_halfwidth_days"]
    today = utc_now().date()
    out, failures = [], []
    for st in cfg["rivers"]:
        try:
            current, last_day, daily = recent(st["station"], cfg["rivers_window_days"])
            sample, years, history = climatology(st["station"], today, half)
            enough = len(sample) >= cfg["rivers_min_years"]
            pct = percentile_rank(current, sample) if (current is not None and enough) else None
            med = median(sample) if sample else None
            out.append({
                **st,
                "latest_day": last_day,
                "current_7day_m3s": None if current is None else round(current, 2),
                "median_m3s": None if med is None else round(med, 2),
                "share_of_median_pct": None if (current is None or not med) else round(100 * current / med, 1),
                "percentile": None if pct is None else round(pct, 1),
                "class": flow_class(pct),
                "years": len(sample),
                "first_year": years[0] if years else None,
                "last_year": years[-1] if years else None,
                "recent_daily": daily[-30:],
                "july": history,
            })
        except SourceError as exc:
            failures.append(f"{st['station']}: {exc}")
    if not out:
        raise SourceError("no river gauge answered: " + "; ".join(failures))
    latest = max((r["latest_day"] for r in out if r["latest_day"]), default=None)
    return {"retrieved": iso(utc_now()), "latest_period": latest, "stations": out, "partial_failures": failures}


def alerts() -> dict:
    feats = _features("weather-alerts", {"lang": "en", "limit": 2000})
    now = datetime.now(timezone.utc)
    grouped: dict[tuple, dict] = {}
    for f in feats:
        p = f.get("properties", {})
        if p.get("province") != "ON":
            continue
        exp = p.get("expiration_datetime")
        try:
            if exp and datetime.fromisoformat(exp.replace("Z", "+00:00")) < now:
                continue
        except ValueError:
            pass
        key = (p.get("alert_name_en") or "alert", p.get("alert_type") or "")
        g = grouped.setdefault(key, {"name": key[0], "type": key[1], "colour": p.get("risk_colour_en"), "areas": set(), "expires": exp, "published": p.get("publication_datetime")})
        if p.get("feature_name_en"):
            g["areas"].add(p["feature_name_en"])
        if exp and (g["expires"] is None or exp > g["expires"]):
            g["expires"] = exp
    items = sorted(
        ({**g, "areas": sorted(g["areas"])} for g in grouped.values()),
        key=lambda g: ({"warning": 0, "watch": 1, "advisory": 2, "statement": 3}.get(g["type"], 4), -len(g["areas"])),
    )
    return {"retrieved": iso(utc_now()), "latest_period": iso(utc_now())[:10], "alerts": items}
