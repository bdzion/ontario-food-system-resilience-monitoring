"""Bank of Canada exchange rate and the sibling observatory releases.

The Canada and Global releases are read as published, with their own release
identifiers kept, so a reader can trace every figure back to the original
provider named in those releases.
"""
from __future__ import annotations

from ..core import SourceError, config, fetch_json, iso, utc_now


def boc() -> dict:
    data = fetch_json("https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json", params={"recent": 400})
    obs = data.get("observations") if isinstance(data, dict) else None
    if not obs:
        raise SourceError("Bank of Canada returned no observations")
    pts = []
    for o in obs:
        v = (o.get("FXUSDCAD") or {}).get("v")
        if v not in (None, ""):
            pts.append({"t": o["d"], "v": float(v)})
    pts.sort(key=lambda p: p["t"])
    return {"retrieved": iso(utc_now()), "latest_period": pts[-1]["t"], "series": {"usdcad": {"label": "Canadian dollars per US dollar", "unit": "CAD per USD", "source": "ON-14", "points": pts}}}


def _line(doc: dict, line_id: str, keep: int) -> list[dict]:
    for line in doc.get("lines", []):
        if line.get("id") == line_id:
            return [p for p in line.get("points", []) if p.get("v") is not None][-keep:]
    raise SourceError(f"{doc.get('id')}: no line {line_id}")


def canada() -> dict:
    cfg = config()["canada"]
    base = cfg["base"]
    manifest = fetch_json(base + "manifest.json")
    if not isinstance(manifest, dict) or "release_id" not in manifest:
        raise SourceError("Canada release has no manifest")
    get = lambda name: fetch_json(f"{base}series/{name}.json")  # noqa: E731
    world = get("world_prices")
    fert = get("world_fertilizer")
    rail = get("rail_freight")
    prov = get("provincial_prices")
    produce = get("produce_prices")
    produce_series = [
        {"id": s["id"], "label": s.get("label"), "package": s.get("package"), "points": [p for p in s.get("points", []) if p.get("mid") is not None][-90:]}
        for s in produce.get("series", [])
        if s.get("id") in cfg["produce_ids"]
    ]
    return {
        "retrieved": iso(utc_now()),
        "latest_period": manifest.get("generated_at", "")[:10],
        "release_id": manifest.get("release_id"),
        "generated_at": manifest.get("generated_at"),
        "sources_ok": manifest.get("sources_ok"),
        "sources_total": manifest.get("sources_total"),
        "world_food": {"label": "World food price index (World Bank)", "unit": "index", "points": _line(world, world.get("main", "food"), 40)},
        "world_fertilizer": {"label": "World fertilizer price index (World Bank)", "unit": "index", "points": _line(fert, fert.get("main", "fertilizers"), 40)},
        "rail_freight": {"label": "Canadian rail freight, all commodities", "unit": rail.get("unit", "tonnes"), "points": _line(rail, rail.get("main", "total"), 40)},
        "provincial_food_inflation": prov.get("rows", []),
        "toronto_wholesale": produce_series,
    }


def global_release() -> dict:
    cfg = config()["global"]
    base = cfg["base"]
    manifest = fetch_json(base + "manifest.json")
    if not isinstance(manifest, dict) or "release_id" not in manifest:
        raise SourceError("Global release has no manifest")
    monitor = fetch_json(base + "monitor.json")
    feeds = []
    for key in cfg["monitor_keys"]:
        m = (monitor.get("sources") or {}).get(key)
        if not m:
            continue
        feeds.append({k: m.get(k) for k in ("label", "status", "latest", "frequency", "kind", "scope", "url", "credit")} | {"key": key})
    return {
        "retrieved": iso(utc_now()),
        "latest_period": (manifest.get("generated_at_utc") or "")[:10],
        "release_id": manifest.get("release_id"),
        "generated_at": manifest.get("generated_at_utc"),
        "coverage": manifest.get("coverage", {}),
        "feeds": feeds,
    }
