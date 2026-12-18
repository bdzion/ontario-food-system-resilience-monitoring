"""Assemble one dated release from every connector.

Rules
-----
* A source that fails keeps its last good data from the previous release and is
  marked "stale", with the date and the error. It is never shown as current.
* Missing values stay missing. Comparisons are made only between published
  values for the same period one year apart.
* Each source carries its own latest period. The release date is the date the
  pipeline ran; it is never presented as the date of the data.
"""
from __future__ import annotations

import json
import math
from datetime import date, timedelta
from pathlib import Path

from .core import SourceError, config, iso, utc_now, month_back
from .connectors import eccc, omafa, others, statcan, provincial

FREQ = {
    "cpi_food_stores_on": "monthly", "cpi_all_on": "monthly", "cpi_fresh_veg_on": "monthly", "cpi_all_tb": "monthly",
    "diesel_tor": "monthly", "gasoline_tb": "monthly",
    "fipi_total_on": "quarterly", "fipi_fert_on": "quarterly", "fipi_feed_on": "quarterly",
    "fcr_total_on": "quarterly",
    "crop_corn_on": "annual", "crop_soy_on": "annual", "crop_wheat_on": "annual", "crop_hay_on": "annual",
    "cattle_jan_on": "annual", "cattle_jul_on": "annual",
    "milk_on": "monthly", "foodmfg_on": "monthly", "grocery_on": "monthly", "jobs_ag_on": "monthly",
    "food_insecurity_on": "annual",
    "corn_cash": "weekly", "fed_steer": "weekly", "hog_formula": "weekly",
    "usdcad": "daily",
}


def _valid(points: list[dict]) -> list[dict]:
    return [p for p in points if p.get("v") is not None]


def compare(points: list[dict], freq: str) -> dict:
    """Latest value against the value one year earlier for the same period."""
    pts = _valid(points)
    if not pts:
        return {"latest": None, "year_ago": None, "change_pct": None}
    last = pts[-1]
    t = date.fromisoformat(last["t"])
    prior = None
    if freq in ("monthly", "quarterly", "annual"):
        want = t.replace(year=t.year - 1).isoformat()
        prior = next((p for p in pts if p["t"] == want), None)
    else:  # weekly or daily: closest published value 358–372 days earlier
        target = t - timedelta(days=365)
        best = None
        for p in pts:
            d = abs((date.fromisoformat(p["t"]) - target).days)
            if d <= 7 and (best is None or d < best[0]):
                best = (d, p)
        prior = best[1] if best else None
    pct = None
    if prior and prior["v"]:
        pct = round(100 * (last["v"] - prior["v"]) / prior["v"], 2)
    return {"latest": last, "year_ago": prior, "change_pct": pct}


CONNECTORS = {
    "provincial": provincial.run,
    "statcan": lambda sid: statcan.run(sid),
    "rivers": lambda sid: eccc.rivers(),
    "alerts": lambda sid: eccc.alerts(),
    "boc": lambda sid: others.boc(),
    "omafa_prices": lambda sid: omafa.prices(),
    "omafa_hay": lambda sid: omafa.hay(),
    "canada": lambda sid: others.canada(),
    "global": lambda sid: others.global_release(),
}


def age_days(latest_period: str | None, today: date) -> int | None:
    if not latest_period:
        return None
    try:
        return (today - date.fromisoformat(latest_period[:10])).days
    except ValueError:
        return None


def capture_month(previous: dict, series: dict, statuses: list, now) -> list:
    """Retain as-seen price pairs without filling any earlier decision month.

    A month is open for updates only until its UTC boundary. The independent
    grocery record can become a future outcome even if farm prices are absent.
    """
    snapshots = {m["month"]: dict(m) for m in previous.get("observations", [])}
    today = now.date()
    month = today.strftime("%Y-%m")
    slot = snapshots.get(month, {"month": month})
    ok = {s["id"] for s in statuses if s.get("status") == "ok"}
    for key, lag in [("farm_total_on", 3), ("cpi_food_stores_on", 1)]:
        s = series.get(key)
        if not s or s["source"] not in ok:
            continue
        points = {p["t"]: p for p in s["points"]}
        pair = [points.get(month_back(today, offset).isoformat()) for offset in (lag, lag+12)]
        if not all(p and p.get("released") and p["released"] <= today.isoformat()
                   and p.get("v") is not None and p["v"] > 0 for p in pair):
            continue
        slot[key] = {"seen": iso(now), "current": pair[0], "prior": pair[1]}
    if len(slot) > 1:
        snapshots[month] = slot
    return [snapshots[k] for k in sorted(snapshots)]


def build(previous: dict | None = None, only: set[str] | None = None) -> dict:
    now = utc_now()
    today = now.date()
    prev_sections = (previous or {}).get("sections", {})
    prev_status = {s["id"]: s for s in (previous or {}).get("sources", [])}
    sections: dict[str, dict] = {}
    statuses = []
    for src in config()["sources"]:
        sid = src["id"]
        status = {k: src[k] for k in ("id", "label", "owner", "table", "url", "licence", "frequency", "expected_days")}
        if only and sid not in only:
            continue
        try:
            data = CONNECTORS[src["kind"]](sid)
            if sid == "ON-12" and data.get("partial_failures"):
                previous_gauges = {row["station"]: row for row in prev_sections.get(sid, {}).get("stations", [])}
                added = {row["station"] for row in data["stations"]}
                for st in config()["rivers"]:
                    key = st["station"]
                    if key in previous_gauges and key not in added:
                        data["stations"].append({**previous_gauges[key], "retained": True})
            sections[sid] = data
            status.update(status="ok", retrieved=data["retrieved"], latest_period=data.get("latest_period"), published=data.get("published"), note=None)
            if data.get("partial_failures"):
                status["note"] = "Some items failed: " + "; ".join(data["partial_failures"])[:400]
        except (SourceError, KeyError, ValueError, TypeError) as exc:
            if sid in prev_sections:
                sections[sid] = prev_sections[sid]
                old = prev_status.get(sid, {})
                status.update(status="stale", retrieved=old.get("retrieved"), latest_period=old.get("latest_period"), published=old.get("published"),
                              note=f"Source failed on {today.isoformat()} ({str(exc)[:200]}). Showing the last good data.")
            else:
                status.update(status="failed", retrieved=None, latest_period=None, note=f"Source failed on {today.isoformat()} ({str(exc)[:200]}). No earlier data.")
        # Age counts from the provider's last publication when known, otherwise from the data period.
        a = age_days(status.get("published") or status.get("latest_period"), today)
        status["age_days"] = a
        status["late"] = bool(a is not None and a > src["expected_days"])
        statuses.append(status)

    series: dict[str, dict] = {}
    for sec in sections.values():
        for key, s in (sec.get("series") or {}).items():
            freq = FREQ.get(key, "monthly")
            series[key] = {**s, "freq": freq, **compare(s["points"], freq)}

    return {
        "schema_version": 1,
        "observations": capture_month(previous or {}, series, statuses, now),
        "release_id": now.strftime("%Y%m%dT%H%MZ"),
        "generated_at": iso(now),
        "sources_ok": sum(1 for s in statuses if s["status"] == "ok"),
        "sources_total": len(statuses),
        "sources": statuses,
        "series": series,
        "rivers": sections.get("ON-12"),
        "alerts": sections.get("ON-13"),
        "hay": sections.get("ON-16"),
        "canada": sections.get("CA-REL"),
        "global": sections.get("GL-REL"),
        "sections": sections,
    }


def validate(release: dict) -> list[str]:
    """Problems that should stop a release from being published."""
    problems = []
    if release["sources_ok"] == 0:
        problems.append("no source answered")
    for key, s in release["series"].items():
        ts = [p["t"] for p in s["points"]]
        if ts != sorted(ts):
            problems.append(f"{key}: points out of order")
        for p in s["points"]:
            v = p.get("v")
            if v is not None and (not isinstance(v, (int, float)) or not math.isfinite(v)):
                problems.append(f"{key}: non-numeric value at {p['t']}")
    for r in (release.get("rivers") or {}).get("stations", []):
        if r.get("percentile") is not None and not 0 <= r["percentile"] <= 100:
            problems.append(f"{r['station']}: percentile out of range")
    return problems


def write(release: dict, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    public = {k: v for k, v in release.items() if k != "sections"}
    (out_dir / "latest.json").write_text(json.dumps(public, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    # The full release, with raw sections, is what the next run falls back on.
    (out_dir / "release-full.json").write_text(json.dumps(release, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    archive = out_dir / "archive"
    archive.mkdir(exist_ok=True)
    (archive / f"{release['generated_at'][:10]}.json").write_text(json.dumps(public, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    index = sorted(p.stem for p in archive.glob("20*.json"))
    (archive / "index.json").write_text(json.dumps({"releases": index}), encoding="utf-8")
