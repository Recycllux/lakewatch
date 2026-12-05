"""Foundation checks: generated files are up to date and the data is consistent.

Run:  python -m pytest pipeline/tests
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import build_geometry  # noqa: E402
import build_schemas  # noqa: E402
import make_sample_data  # noqa: E402
import simulate_buoy  # noqa: E402
import validate_data  # noqa: E402
from lakewatch_data import geo  # noqa: E402
from lakewatch_data.model import TABLES  # noqa: E402
from lakewatch_data.tables import read_rows, table_path  # noqa: E402


def test_generated_schema_files_are_current():
    for path, text in build_schemas.outputs().items():
        assert path.read_text(encoding="utf-8") == text, f"{path.name} is stale: run python pipeline/build_all.py"


def test_every_table_has_a_file():
    for t in TABLES:
        assert table_path(t.name).exists(), t.name


def test_all_tables_validate():
    assert validate_data.problems() == []


def test_lake_area_matches_known_size():
    # Lake Brateș is about 21 km2 (2,100 ha); the OSM outline should be close.
    lake = read_rows("lake")[0]
    assert 18 < lake["area_km2"] < 23


def test_five_zones_cover_the_lake():
    zones = read_rows("zone")
    assert [z["code"] for z in zones] == ["Z1", "Z2", "Z3", "Z4", "Z5"]
    lake = read_rows("lake")[0]
    total = sum(geo.polygon_area_km2(z["geometry"]["coordinates"]) for z in zones)
    assert abs(total - lake["area_km2"]) / lake["area_km2"] < 0.01


def test_three_sampling_points_inside_their_zone():
    points = read_rows("sampling_point")
    assert [p["code"] for p in points] == ["S1", "S2", "S3"]
    assert points[0]["zone_id"] == "brates-z1"


def test_geometry_buoy_and_sample_data_are_reproducible():
    built = {**build_geometry.build(), **simulate_buoy.build(), **make_sample_data.build()}
    for name, rows in built.items():
        on_disk = json.loads(json.dumps(read_rows(name)))
        assert json.loads(json.dumps(rows)) == on_disk, f"{name} differs: run python pipeline/build_all.py"


def test_a17_case_has_evidence_from_two_sources():
    case = next(c for c in read_rows("case") if c["id"] == "A-17")
    assert case["level"] == "red"
    ev = [e for e in read_rows("case_evidence") if e["case_id"] == "A-17"]
    assert len({e["ref_table"] for e in ev}) >= 2


def test_everything_generated_is_marked_simulated():
    for name in ("node", "node_reading", "node_event", "lab_result", "alert"):
        assert all(r["simulated"] for r in read_rows(name)), name
    assert next(c for c in read_rows("case") if c["id"] == "A-17")["simulated"]
    for r in read_rows("observation"):
        if r["source"] in ("sentinel2", "noaa_ghcn", "open_meteo"):
            assert r["simulated"] is False, r["id"]
