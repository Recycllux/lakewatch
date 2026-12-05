"""Section C checks: baselines, scores, cases, translations, sampling order, KPIs."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import analyse  # noqa: E402
from lakewatch_data import messages as M  # noqa: E402
from lakewatch_data.tables import ROOT, read_rows  # noqa: E402


def test_analysis_output_is_current():
    tables, text = analyse.build()
    own = {"baseline": "bl-", "zone_status": "st-"}  # these two tables also hold Zaghen rows ("zg-")
    for name, rows in tables.items():
        disk = [r for r in read_rows(name) if name not in own or r["id"].startswith(own[name])]
        assert json.loads(json.dumps(rows)) == json.loads(json.dumps(disk)), f"{name}: run pipeline/analyse.py"
    assert (ROOT / "docs" / "analysis" / "README.md").read_text(encoding="utf-8") == text


def test_level_rules():
    assert analyse.level_of(None, False, None) == ("unknown", None)
    assert analyse.level_of(1.0, False, None)[0] == "green"
    assert analyse.level_of(2.5, False, None)[0] == "yellow"
    assert analyse.level_of(4.0, False, None)[0] == "red"
    assert analyse.level_of(4.0, True, None)[0] == "yellow"      # low-confidence satellite alone
    assert analyse.level_of(2.5, False, 2.5)[0] == "red"         # satellite confirmed by buoy
    assert analyse.level_of(None, False, 5.0)[0] == "red"        # buoy alone


def test_baselines_cover_every_zone_in_summer():
    bl = [b for b in read_rows("baseline") if b["source"] == "sentinel2" and b["parameter"] == "chl_a"]
    for z in read_rows("zone"):
        for m in (6, 7, 8, 9):
            assert any(b["zone_id"] == z["id"] and b["month"] == m and b["n"] >= 8 for b in bl), (z["code"], m)


def test_zone_status_is_daily_and_complete():
    rows = [r for r in read_rows("zone_status") if r["zone_id"].startswith("brates-")]
    days = sorted({r["day"] for r in rows})
    assert len(rows) == 5 * len(days) and len(days) > 360
    zg = [r for r in read_rows("zone_status") if r["zone_id"].startswith("zaghen-")]
    zg_days = sorted({r["day"] for r in zg})
    assert len(zg) == 2 * len(zg_days) and len(zg_days) > 300


def test_a17_is_the_open_red_case_confirmed_by_the_buoy():
    cases = {c["id"]: c for c in read_rows("case")}
    a17 = cases["A-17"]
    assert a17["status"] == "open" and a17["level"] == "red" and a17["zone_id"] == "brates-z1"
    assert a17["model_output"]["confirmed_by_buoy"] and a17["model_output"]["trigger"] == "buoy"
    assert a17["opened_at"] < "2026-08-22T09:17"           # the buoy before the satellite pass
    assert [c for c in cases.values() if c["status"] == "open"] == [a17]
    ev = [e for e in read_rows("case_evidence") if e["case_id"] == "A-17"]
    assert {"observation", "node_reading", "node_event"} <= {e["ref_table"] for e in ev}
    assert any(e["ref_id"] == "s2-20260822-z1-chl_a" for e in ev)
    assert {a["channel"] for a in read_rows("alert") if a["case_id"] == "A-17"} == {"sms", "email"}


def test_every_case_speaks_six_languages():
    for c in read_rows("case"):
        assert set(c["i18n"]) == set(M.LANGS)
        assert all(v["title"] and v["action"] and "{" not in v["action"] for v in c["i18n"].values())
    for p in read_rows("sampling_priority"):
        assert set(p["i18n"]) == set(M.LANGS)


def test_sampling_order_puts_s1_first_for_a17():
    pr = sorted((p for p in read_rows("sampling_priority") if p["case_id"] == "A-17"), key=lambda p: p["rank"])
    assert [p["rank"] for p in pr] == [1, 2, 3] and pr[0]["sampling_point_id"] == "brates-s1"


def test_kpis_are_present_and_sensible():
    k = {x["id"]: x for x in read_rows("kpi")}
    assert k["kpi-calibration"]["value"] < k["kpi-calibration"]["value_before"]
    assert k["kpi-days-earlier"]["value"] > 0
    assert k["kpi-episodes-caught"]["value"] >= k["kpi-episodes-caught"]["value_before"]
    assert k["kpi-samples"]["value"] < k["kpi-samples"]["value_before"]
    assert 0 < k["kpi-buoy-lead"]["value"] < 72
    assert all(set(x["i18n"]) == set(M.LANGS) for x in k.values())


def test_messages_have_all_languages():
    for table in (M.TITLE, *M.ACTIONS.values(), *M.REASONS.values(), *M.KPI_LABELS.values(), *M.ZONE_NAMES.values()):
        assert set(table) == set(M.LANGS)
