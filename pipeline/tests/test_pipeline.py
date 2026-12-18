"""Offline tests. No network: connectors are replaced with fakes."""
from __future__ import annotations

from datetime import date

import pytest

from ofsl import build as B
from ofsl.connectors import eccc, omafa
from ofsl.core import SourceError


def test_monthly_change_uses_same_month_a_year_earlier():
    pts = [{"t": "2025-11-01", "v": 200.0}, {"t": "2026-10-01", "v": 205.0}, {"t": "2026-11-01", "v": 203.3}]
    c = B.compare(pts, "monthly")
    assert c["year_ago"]["t"] == "2025-11-01"
    assert c["change_pct"] == 1.65


def test_missing_values_are_skipped_not_zeroed():
    pts = [{"t": "2025-11-01", "v": 100.0}, {"t": "2026-11-01", "v": None}, {"t": "2026-10-01", "v": 110.0}]
    pts.sort(key=lambda p: p["t"])
    c = B.compare(pts, "monthly")
    assert c["latest"]["t"] == "2026-10-01"
    assert c["year_ago"] is None and c["change_pct"] is None


def test_weekly_change_takes_closest_week_within_seven_days():
    pts = [{"t": "2025-12-05", "v": 5.84}, {"t": "2026-12-04", "v": 5.76}]
    assert B.compare(pts, "weekly")["change_pct"] == -1.37


def test_percentile_and_flow_classes():
    sample = [float(x) for x in range(1, 21)]
    assert eccc.percentile_rank(0.5, sample) == 0
    assert eccc.percentile_rank(10.0, sample) == 47.5
    assert [eccc.flow_class(p) for p in (5, 20, 50, 80, 95, None)] == ["much_below", "below", "usual", "above", "much_above", "unknown"]


def test_window_mean_needs_enough_days():
    d0 = date(2020, 7, 31)
    daily = {date(2020, 7, 31): 2.0, date(2020, 8, 1): 4.0}
    assert eccc.window_mean(daily, d0, 7) is None
    daily.update({date(2020, 8, k): 3.0 for k in range(2, 8)})
    assert eccc.window_mean(daily, d0, 7) == pytest.approx(3.0)


def test_weekly_workbook_rows_skip_placeholders():
    rows = [("Year", "Week #", "x"), (2026, 48, 5.5), (2026, 49, 5.76), (2026, 50, "#N/A"), (2026, 51, 0)]
    pts = omafa.weekly(rows, 2, 10)
    assert [p["t"] for p in pts] == ["2026-11-27", "2026-12-04"]
    with pytest.raises(SourceError):
        omafa.weekly([("Year", "Week")], 2, 10)


def test_hay_table_compares_latest_with_five_prior_years():
    def sheet(y):
        return [("Hay",), ("Acres seeded", "Acres harvested", "Yield", "kt", "kt"), ("Peterborough", 100, 100, y, 1, 1)]
    sheets = {f"{yr}E": sheet(2.0) for yr in range(2020, 2025)} | {"2025E": sheet(1.0), "Sheet15": []}
    t = omafa.hay_table(sheets, ["Peterborough", "Nowhere"])
    pb, nowhere = t["counties"]
    assert t["year"] == 2025 and pb["pct_of_baseline"] == 50.0 and pb["baseline_years"] == 5
    assert nowhere["yield"] is None and nowhere["pct_of_baseline"] is None


def test_failed_source_keeps_last_good_data_and_says_so(monkeypatch):
    good = {"retrieved": "2026-12-16T10:00:00Z", "latest_period": "2026-12-15", "series": {"usdcad": {"label": "x", "unit": "CAD", "source": "ON-14", "points": [{"t": "2026-12-15", "v": 1.4}]}}}
    previous = {"sections": {"ON-14": good}, "sources": [{"id": "ON-14", "retrieved": good["retrieved"], "latest_period": good["latest_period"]}]}

    def boom(_sid):
        raise SourceError("timeout")

    monkeypatch.setitem(B.CONNECTORS, "boc", boom)
    rel = B.build(previous, only={"ON-14"})
    st = rel["sources"][0]
    assert st["status"] == "stale" and "last good data" in st["note"]
    assert rel["series"]["usdcad"]["latest"]["v"] == 1.4


def test_failed_source_without_history_is_marked_failed(monkeypatch):
    monkeypatch.setitem(B.CONNECTORS, "boc", lambda _sid: (_ for _ in ()).throw(SourceError("down")))
    rel = B.build(None, only={"ON-14"})
    assert rel["sources"][0]["status"] == "failed"
    assert "usdcad" not in rel["series"]
    assert B.validate(rel) == ["no source answered"]


def test_validation_catches_disorder_and_bad_percentiles():
    rel = {"sources_ok": 1, "series": {"x": {"points": [{"t": "2026-02-01", "v": 1}, {"t": "2026-01-01", "v": 2}]}}, "rivers": {"stations": [{"station": "s", "percentile": 140}]}}
    problems = B.validate(rel)
    assert "x: points out of order" in problems and "s: percentile out of range" in problems


def test_july_replay_excludes_future_years_and_requires_complete_current_week():
    from datetime import timedelta
    record = {date(y, 7, 31) + timedelta(days=k): float(y-2000)
              for y in range(2001, 2014) for k in range(-7, 8)}
    record.pop(date(2012, 7, 30))
    result = eccc.july_history(record, 7, 10)
    assert [row["year"] for row in result] == [2011, 2013]
    assert result[0]["years"] == 10
    assert result[0]["percentile"] == 100
    # Extremely high future flow cannot alter the earlier percentile.
    record[date(2013, 7, 28)] = 1000
    assert eccc.july_history(record, 7, 10)[0] == result[0]


def test_seven_days_cannot_bridge_a_gap(monkeypatch):
    fake = [{"properties": {"DATETIME_LST": f"2026-12-{i:02d}", "DISCHARGE": 2}} for i in [1, 2, 3, 4, 5, 6, 8]]
    monkeypatch.setattr(eccc, "_features", lambda *a: fake)
    assert eccc.recent("test", 7)[0] is None
    fake.append({"properties": {"DATETIME_LST": "2026-12-07", "DISCHARGE": 2}})
    assert eccc.recent("test", 7)[0] == 2


def test_partial_outage_labels_only_the_missing_gauge(monkeypatch):
    cfg = B.config()["rivers"]
    x, y = cfg[0]["station"], cfg[1]["station"]
    old = {"sections": {"ON-12": {"stations": [{"station": x}, {"station": y}]}}}
    now = {"retrieved": "2026-12-17T12:00:00Z", "stations": [{"station": x}], "partial_failures": [y]}
    monkeypatch.setitem(B.CONNECTORS, "rivers", lambda sid: now)
    release = B.build(old, {"ON-12"})
    assert release["rivers"]["stations"] == [{"station": x}, {"station": y, "retained": True}]


def test_monthly_snapshot_never_backfills_or_replaces_a_closed_month():
    from datetime import datetime, timezone
    statuses = [{"id": "ON-18", "status": "ok"}]
    source = {"farm_total_on": {"source": "ON-18", "points": [
        {"t": "2025-09-01", "v": 100, "released": "2026-12-07"},
        {"t": "2026-09-01", "v": 109, "released": "2026-12-07"}]}}
    def collect(previous, month, day):
        now = datetime(2026, month, day, tzinfo=timezone.utc)
        return B.capture_month({"observations": previous}, source, statuses, now)
    assert collect([], 12, 1) == []
    first = collect([], 12, 8)
    assert first[0]["month"] == "2026-12"
    assert first[0]["farm_total_on"]["current"]["v"] == 109
    statuses[0]["status"] = "stale"
    assert collect(first, 12, 10) == first
    statuses[0]["status"] = "ok"
    revised = {"farm_total_on": {"source": "ON-18", "points": [
        {"t": "2025-09-01", "v": 100, "released": "2027-01-04"},
        {"t": "2026-09-01", "v": 112, "released": "2027-01-04"}]}}
    assert B.capture_month({"observations": first}, revised, statuses, datetime(2027, 1, 5, tzinfo=timezone.utc)) == first
