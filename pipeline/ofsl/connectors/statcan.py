"""Statistics Canada Web Data Service.

Series are pinned by product ID and coordinate in config.json. The service does
not return objects in request order, so results are matched by coordinate.
Suppressed or missing values stay missing; they are never filled with zero.
"""
from __future__ import annotations

import math
from datetime import date

from ..core import SourceError, config, fetch_json, iso, utc_now

URL = "https://www150.statcan.gc.ca/t1/wds/rest/getDataFromCubePidCoordAndLatestNPeriods"


def pull(group: dict) -> dict:
    body = [{"productId": group["product"], "coordinate": s["coordinate"], "latestN": group["n"]} for s in group["series"]]
    resp = fetch_json(URL, body=body)
    if not isinstance(resp, list):
        raise SourceError("Statistics Canada returned an unexpected response")
    by_coord = {}
    for item in resp:
        obj = item.get("object") or {}
        if item.get("status") == "SUCCESS" and obj.get("vectorDataPoint"):
            by_coord[obj["coordinate"]] = obj
    out = {}
    for s in group["series"]:
        obj = by_coord.get(s["coordinate"])
        if obj is None:
            raise SourceError(f"table {group['product']}: no data for {s['id']} ({s['coordinate']})")
        pts = []
        for p in obj["vectorDataPoint"]:
            v = p.get("value")
            pts.append({"t": p["refPer"][:10], "v": None if v is None else float(v), "released": (p.get("releaseTime") or "")[:10] or None})
        pts.sort(key=lambda x: x["t"])
        if len({p["t"] for p in pts}) != len(pts):
            raise SourceError(f"Duplicate reference period for {s['id']}")
        for p in pts:
            date.fromisoformat(p["t"])
            if p["released"]:
                date.fromisoformat(p["released"])
            if p["v"] is not None and not math.isfinite(p["v"]):
                raise SourceError(f"Non-finite value for {s['id']}")
        if not any(p["v"] is not None for p in pts):
            raise SourceError(f"table {group['product']}: {s['id']} has no published values")
        out[s["id"]] = {
            "label": s["label"],
            "unit": s["unit"],
            "source": group["source"],
            "table": group["product"],
            "vector": obj.get("vectorId"),
            "points": pts,
        }
    return out


def run(source_id: str) -> dict:
    groups = [g for g in config()["statcan"] if g["source"] == source_id]
    return collect(groups)


def collect(groups: list[dict]) -> dict:
    series: dict = {}
    for g in groups:
        series.update(pull(g))
    ends = [max(p["t"] for p in s["points"] if p["v"] is not None) for s in series.values()]
    released = [p["released"] for s in series.values() for p in s["points"] if p.get("released")]
    return {"retrieved": iso(utc_now()), "latest_period": max(ends), "published": max(released) if released else None, "series": series}
