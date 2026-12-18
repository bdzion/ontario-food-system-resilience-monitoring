"""Rebuild the small, offline Ontario locator from publisher boundaries.

Run from the project root. Requires Python 3.12, shapely 2.1, pyproj 3.7 and
pyshp 2.3. This is an editorial build step, separate from daily measurements.
"""
import io
import json
import zipfile
from pathlib import Path
from urllib.request import Request, urlopen

import shapefile
from pyproj import Transformer
from shapely import Point, box, union_all
from shapely.geometry import shape
from shapely.ops import transform

CD = "https://www12.statcan.gc.ca/census-recensement/2021/geo/sip-pis/boundary-limites/files-fichiers/lcd_000b21a_e.zip"
LAKES = "https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_lakes.zip"
STATIONS = "https://api.weather.gc.ca/collections/hydrometric-stations/items"
ROOT = Path(__file__).resolve().parents[1]


def read(url):
    return urlopen(Request(url, headers={"User-Agent": "Ontario Food System Resilience Lab research map"}), timeout=110).read()


def boundary_bytes():
    for url in [CD,
                "https://data.dataforcanada.org/archive/statistics_canada/boundaries/2021/lcd_000b21a_e.zip",
                "https://data.source.coop/dataforcanada/d4c-datapkg-statistical/archive/statcan/boundaries/2021/lcd_000b21a_e.zip"]:
        try:
            print("Reading", url)
            result = read(url)
            if result.startswith(b"PK"):
                print("Boundary file bytes", len(result))
                return result
        except OSError as exc:
            print(exc)
    raise ValueError("Statistics Canada boundary archive unavailable")


def features(url):
    with zipfile.ZipFile(io.BytesIO(boundary_bytes() if url == CD else read(url))) as archive:
        base = next(f[:-4] for f in archive.namelist() if f.lower().endswith(".shp"))
        files = {ext: io.BytesIO(archive.read(base + "." + ext)) for ext in ("shp", "shx", "dbf")}
        projection = archive.read(base + ".prj").decode()
        reader = shapefile.Reader(**files, encoding="latin1" if url == CD else "utf-8")
        return reader, Transformer.from_crs(projection, 3161, always_xy=True).transform


def pieces(poly):
    if poly.geom_type == "Polygon":
        yield poly
    elif hasattr(poly, "geoms"):
        for item in poly.geoms:
            yield from pieces(item)


def build():
    cds, project = features(CD)
    units = []
    for field in cds.iterRecords():
        if not field.CDUID.startswith("35"):
            continue
        geom = shape(cds.shape(field.oid).__geo_interface__)
        land = transform(project, union_all([p for p in pieces(geom) if p.area > 15e6]))
        units.append((field.CDUID, field.CDNAME, land))
    assert len(units) == 49
    province = union_all([g for _, _, g in units])
    x, y, right, top = province.bounds
    scale = 1000/(right-x)
    def xy(px, py):
        return [round((px-x)*scale), round((top-py)*scale)]
    def path(geom, tolerance=2500):
        result = []
        for p in pieces(geom.simplify(tolerance, preserve_topology=True)):
            if p.area < 22e6:
                continue
            data = [xy(px, py) for px, py, *_ in p.exterior.coords[:-1]]
            result.append("M" + " ".join(f"{u},{v}" for u, v in data) + "Z")
        return "".join(result)
    divisions = {}
    for code, name, geom in units:
        centre = max(pieces(geom), key=lambda p: p.area).representative_point()
        divisions[code] = dict(label=name, anchor=xy(centre.x,centre.y), d=path(geom,2100))
        print("CD", code, name, divisions[code]["anchor"])
    print("Height", xy(x,y)[1])
    lakes = {}
    water, reproject = features(LAKES)
    for f in water.iterShapeRecords():
        name = f.record.name or ""
        if name in ("Lake Superior", "Lake Huron", "Lake Michigan", "Lake Ontario", "Lake Erie", "Lake St. Clair"):
            geom = transform(reproject,shape(f.shape.__geo_interface__)).intersection(box(x-1e5,y-1e5,right+1e5,top+1e5))
            lakes[name] = path(geom)
            print("Lake", name, len(lakes[name]))
    stations = {}
    locate = Transformer.from_crs(4326, 3161, always_xy=True).transform
    for gauge in json.loads((ROOT / "pipeline/config.json").read_text())["rivers"]:
        code = gauge["station"]
        result = json.loads(read(f"{STATIONS}?f=json&STATION_NUMBER={code}&limit=1"))
        row = result["features"][0]
        assert row["properties"]["STATION_NUMBER"] == code
        lon, lat = row["geometry"]["coordinates"][:2]
        pt = Point(*locate(lon, lat))
        assert province.distance(pt) < 10000
        stations[code] = xy(pt.x,pt.y)
        print("Station",code,stations[code],lon,lat)
    return dict(height=xy(x,y)[1], divisions=divisions, lakes=lakes, stations=stations)


if __name__ == "__main__":
    data = build()
    output = ROOT / "data/ontario-map.json"
    output.write_text(json.dumps(data,ensure_ascii=False,sort_keys=True,indent=2)+"\n")
    print(output, output.stat().st_size)
