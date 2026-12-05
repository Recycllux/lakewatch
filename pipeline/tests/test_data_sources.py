"""Section B checks: Sentinel-2, weather, organiser import and the buoy simulator.

All tests run offline from the files in data/raw/.
Run:  python -m pytest pipeline/tests
"""
import json
import sys
from datetime import date
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import import_organiser  # noqa: E402
import ingest_sentinel2 as s2  # noqa: E402
import ingest_weather  # noqa: E402
from lakewatch_data.tables import RAW_DIR, read_meta, read_rows  # noqa: E402

EXAMPLE = Path(__file__).resolve().parents[1] / "examples" / "organiser" / "example_wp1.mapping.json"


def _rows(prefix):
    return [r for r in read_rows("observation") if r["id"].startswith(prefix)]


def _same(a, b):
    key = lambda r: r["id"]  # noqa: E731
    return json.loads(json.dumps(sorted(a, key=key))) == json.loads(json.dumps(sorted(b, key=key)))


# --- Sentinel-2 -------------------------------------------------------------

def test_sentinel2_rows_rebuild_from_cache():
    meta = read_meta("observation")["parts"]["sentinel2"]
    cache = s2.load_cache()
    in_range = {k: v for k, v in cache.items() if meta["start"] <= v["datetime"][:10] <= meta["end"]}
    zones = {z["id"]: z["code"] for z in read_rows("zone")}
    rebuilt = s2.to_rows(s2.best_per_day(in_range), "brates", zones)
    assert _same(rebuilt, _rows("s2-"))


def test_sentinel2_covers_twelve_months_per_zone():
    rows = [r for r in _rows("s2-") if r["parameter"] == "chl_a" and r["quality"] == "ok"]
    months = {r["observed_at"][:7] for r in rows}
    assert len(months) >= 12
    for z in ("z1", "z2", "z3", "z4", "z5"):
        assert sum(r["zone_id"].endswith(z) for r in rows) >= 40, z


def test_sentinel2_values_are_physical():
    for r in _rows("s2-"):
        if r["parameter"] == "ndci":
            assert -1 <= r["value"] <= 1, r["id"]
        else:
            assert r["value"] >= 0, r["id"]
        assert 0 <= r["cloud_pct"] <= 100


def test_a17_satellite_signal_is_real_and_high():
    row = next(r for r in _rows("s2-") if r["id"] == "s2-20260822-z1-chl_a")
    assert row["simulated"] is False and row["quality"] == "ok"
    summer = [r["value"] for r in _rows("s2-") if r["zone_id"] == "brates-z1" and r["parameter"] == "chl_a"
              and r["quality"] == "ok" and "2026-06" <= r["observed_at"][:7] <= "2026-08" and r["id"] != row["id"]]
    summer.sort()
    assert row["value"] > 2 * summer[len(summer) // 2]


def test_retrieval_formulas():
    assert s2.chl_from_ndci(0.0) == pytest.approx(14.039)
    assert s2.chl_from_ndci(0.2) > s2.chl_from_ndci(0.1) > s2.chl_from_ndci(0.0)
    assert s2.turbidity_from_red(0.0) == 0
    assert s2.turbidity_from_red(0.08) > s2.turbidity_from_red(0.04) > 0


# --- weather ----------------------------------------------------------------

def test_weather_rows_rebuild_from_raw_file():
    text = (RAW_DIR / "noaa_ghcn" / "ROE00108895.csv").read_text(encoding="utf-8")
    meta = read_meta("observation")["parts"]["weather"]
    rows, _ = ingest_weather.ghcn_rows(text, date.fromisoformat(meta["start"]), date.fromisoformat(meta["end"]), "brates")
    assert _same(rows, _rows("meteo-"))


def test_weather_is_plausible_for_galati():
    temps = {r["observed_at"][:10]: r["value"] for r in _rows("meteo-") if r["parameter"] == "air_temp_max"}
    assert len(temps) > 300
    assert max(v for d, v in temps.items() if d[5:7] in ("07", "08")) > 30
    assert min(v for d, v in temps.items() if d[5:7] in ("12", "01", "02")) < 5
    assert all(r["value"] >= 0 for r in _rows("meteo-") if r["parameter"] == "precipitation")


def test_open_meteo_conversion():
    raw = {"latitude": 45.48, "longitude": 28.07,
           "daily": {"time": ["2026-08-20"], "temperature_2m_mean": [27.1], "temperature_2m_max": [34.0],
                     "precipitation_sum": [0.0], "wind_speed_10m_mean": [2.3], "shortwave_radiation_sum": [None]}}
    rows = ingest_weather.to_rows(raw, "brates")
    assert {r["parameter"] for r in rows} == {"air_temp", "air_temp_max", "precipitation", "wind_speed"}
    assert all(r["source"] == "open_meteo" and r["observed_at"] == "2026-08-20T12:00:00Z" for r in rows)


# --- organiser import -------------------------------------------------------

def test_organiser_example_imports_with_units_normalised():
    rows, warnings = import_organiser.load(EXAMPLE, "brates", read_rows("zone"))
    assert len(rows) == 55
    by = {(r["observed_at"], r["parameter"], r["zone_id"]): r for r in rows}
    p1 = by[("2026-07-15T06:30:00Z", "total_p", "brates-z1")]  # 09:30 Bucharest summer time
    assert p1["value"] == pytest.approx(0.112) and p1["unit"] == "mg/L"
    cond = by[("2026-07-15T06:30:00Z", "conductivity", "brates-z1")]
    assert cond["value"] == pytest.approx(570) and cond["unit"] == "uS/cm"
    below = by[("2026-07-15T08:00:00Z", "nitrate", "brates-z4")]
    assert below["value"] == pytest.approx(0.025) and below["quality"] == "suspect"
    assert any("outside the lake" in w for w in warnings)
    assert all(r["source"] == "organiser" and r["simulated"] for r in rows)


def test_organiser_long_format(tmp_path):
    (tmp_path / "d.csv").write_text("date,lon,lat,param,value,unit\n2026-09-01,28.07,45.48,Chl a,12.5,mg/m3\n"
                                    "2026-09-01,28.07,45.48,TP,85,µg/l\n", encoding="utf-8")
    (tmp_path / "d.mapping.json").write_text(json.dumps({
        "dataset": "t", "file": "d.csv", "license": "test",
        "time": {"column": "date"}, "location": {"lon": "lon", "lat": "lat"},
        "long": {"parameter": "param", "value": "value", "unit": "unit",
                 "parameters": {"Chl a": "chl_a", "TP": "total_p"}}}), encoding="utf-8")
    rows, _ = import_organiser.load(tmp_path / "d.mapping.json", "brates", read_rows("zone"))
    assert [(r["parameter"], r["value"], r["unit"]) for r in rows] == [("chl_a", 12.5, "ug/L"), ("total_p", 0.085, "mg/L")]
    assert rows[0]["zone_id"] == "brates-z3" and rows[0]["simulated"] is False


# --- buoy simulator ---------------------------------------------------------

def _dawn_do(node, day):
    return min(r["dissolved_oxygen_mg_l"] for r in read_rows("node_reading")
               if r["node_id"] == node and r["observed_at"].startswith(day) and r["observed_at"][11:13] < "08")


def test_buoy_seven_days_every_15_minutes():
    rows = read_rows("node_reading")
    for node in ("PN-01", "PN-02", "PN-03"):
        assert sum(r["node_id"] == node for r in rows) == 7 * 96


def test_pn02_sees_the_bloom_and_the_others_do_not():
    assert _dawn_do("PN-02", "2026-08-22") < 5.5
    assert _dawn_do("PN-02", "2026-08-18") > 6.5
    for node in ("PN-01", "PN-03"):
        assert _dawn_do(node, "2026-08-22") > 6.5
    chl = {r["observed_at"]: r["chlorophyll_ug_l"] for r in read_rows("node_reading") if r["node_id"] == "PN-02"}
    assert chl["2026-08-22T09:00:00Z"] > 2 * chl["2026-08-18T09:00:00Z"]
    scum = [e for e in read_rows("node_event") if e["node_id"] == "PN-02" and e["label"] == "surface_scum"]
    assert scum and min(e["observed_at"] for e in scum) >= "2026-08-21"
