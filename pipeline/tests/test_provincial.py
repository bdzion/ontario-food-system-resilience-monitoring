import pytest

from ofsl.connectors import provincial as P, statcan
from ofsl.core import SourceError


def dim(*names):
    return {"member": [{"memberNameEn": name, "memberId": i + 1} for i, name in enumerate(names)]}


def test_match_exact_package_and_province(monkeypatch):
    dims = [dim("Alberta", "Ontario"), dim("Milk, 4 litres", *P.BASKET.values())]
    monkeypatch.setattr(P, "fetch_json", lambda *a, **k: [{"status": "SUCCESS", "object": {"dimension": dims}}])
    monkeypatch.setattr(statcan, "collect", lambda groups: groups[0])
    g = P.run("ON-17")
    assert g["series"][0]["coordinate"] == "2.2.0.0.0.0.0.0.0.0"
    assert g["product"] == 18100245
    with pytest.raises(SourceError):
        P.member(dim("Ontario", "Ontario"), "Ontario")
    with pytest.raises(SourceError):
        P.member(dim("Milk, 4 litres"), "Milk, 2 litres")


@pytest.mark.parametrize("values", [[1, 2], [float("inf")], [None]])
def test_bad_wds_series_cannot_replace_previous(monkeypatch, values):
    pts = [{"refPer": "2025-06-01", "value": v} for v in values]
    monkeypatch.setattr(statcan, "fetch_json", lambda *a, **k: [{"status": "SUCCESS", "object": {"coordinate": "a", "vectorDataPoint": pts}}])
    with pytest.raises(SourceError):
        statcan.pull({"product": 1, "n": 2, "series": [{"coordinate": "a", "id": "test"}]})
