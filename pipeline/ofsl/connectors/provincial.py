"""Resolve Ontario and product members by name before requesting WDS series."""
from __future__ import annotations

from ..core import SourceError, fetch_json
from . import statcan

META = "https://www150.statcan.gc.ca/t1/wds/rest/getCubeMetadata"
BASKET = {
    "retail_milk": "Milk, 2 litres",
    "retail_eggs": "Eggs, 1 dozen",
    "retail_apples": "Apples, per kilogram",
    "retail_tomatoes": "Tomatoes, per kilogram",
    "retail_carrots": "Carrots, per kilogram",
}
FARM = {
    "farm_total": "Total index",
    "farm_crops": "Total crops",
    "farm_grains": "Grains",
    "farm_oilseeds": "Oilseeds",
    "farm_livestock": "Total livestock and animal products",
}


def member(dimension: dict, name: str) -> int:
    matches = [m["memberId"] for m in dimension["member"] if m["memberNameEn"].strip().casefold() == name.casefold()]
    if len(matches) != 1:
        raise SourceError(f"Expected exactly one member named {name}")
    return matches[0]


def run(sid: str) -> dict:
    retail = sid == "ON-17"
    product, names = (18100245, BASKET) if retail else (32100098, FARM)
    data = fetch_json(META, body=[{"productId": product}])
    if not isinstance(data, list) or len(data) != 1 or data[0].get("status") != "SUCCESS":
        raise SourceError("Could not read table dimensions")
    dims = data[0]["object"]["dimension"]
    if len(dims) != 2:
        raise SourceError("Unexpected table dimensions")
    geo = member(dims[0], "Ontario")
    series = []
    for key, name in names.items():
        item = member(dims[1], name)
        series.append({"id": key + "_on", "coordinate": f"{geo}.{item}" + ".0" * 8,
                       "label": (name if retail else "Farm prices · " + name) + ", Ontario",
                       "unit": "CAD" if retail else "index, 2007=100"})
    group = {"product": product, "source": sid, "n": 60 if retail else 228, "series": series}
    return statcan.collect([group])
