"""Checks for the ProCleanLakes Excel importer, on a small workbook built here."""
import json
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import build_private  # noqa: E402
import import_pcl_database as pcl  # noqa: E402
from lakewatch_data.tables import read_rows  # noqa: E402

HEADER = ["A/A", "Author/Year/Title", "National Name Station", "Sampling Day", "Sampling Month", "Sampling Year",
          "Sample Depth (m)", "Sample point", "Water temperature (°C)", "pH", "Transparency (cm)",
          "Total Phosphorus (mg/L)", "N-NO2 (mg/L)", "     Cl-            (mg/L)"]


@pytest.fixture
def workbook(tmp_path):
    openpyxl = pytest.importorskip("openpyxl")
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Brates - physicochemical "
    ws.append(["WATER"])
    ws.append(HEADER)
    ws.append([1, "Author A. 2014. Study", "Brateș lake", 26, "June", 2020, None, "middle of the lake", 24.5, "9,04", 40, 0.21, "<LOQ", 55])
    ws.append([2, "Author B. 2008", "Brateș lake", None, "august ", 2010, None, None, 23.0, None, None, None, None, None])
    ws.append([3, "Confidential data - unpublished", "Brateș lake", 3, "may", 2023, None, "lake dam", 19.0, 8.4, None, 0.3, None, None])
    ws.append([4, "Author C.", "Brateș lake", None, None, None, None, None, 20.0, None, None, None, None, None])
    ws.append(["SEDIMENT"])
    ws.append([1, "Author A.", "Brateș lake", 1, "July", 2010, None, 7.66])
    path = tmp_path / "db.xlsx"
    wb.save(path)
    return path


def test_reads_water_block_and_normalises(workbook):
    rows, stats = pcl.load(workbook, include_confidential=False)
    by = {(r["source_ref"].split(",")[1].strip(), r["parameter"]): r for r in rows}
    r1 = {p: r for (row, p), r in by.items() if row == "row 1"}
    assert set(r1) == {"water_temp", "ph", "secchi", "total_p", "chloride"}
    assert r1["ph"]["value"] == pytest.approx(9.04)
    assert r1["secchi"]["value"] == pytest.approx(0.4) and r1["secchi"]["unit"] == "m"
    assert r1["water_temp"]["observed_at"] == "2020-06-26T12:00:00Z" and r1["water_temp"]["quality"] == "ok"
    assert r1["water_temp"]["zone_id"] == "brates-z3"
    r2 = by[("row 2", "water_temp")]
    assert r2["observed_at"] == "2010-08-15T12:00:00Z" and r2["quality"] == "suspect" and r2["zone_id"] is None
    assert stats["below LOQ, skipped"] == 1 and stats["no year, skipped"] == 1
    assert stats["confidential, skipped"] == 1
    assert all(r["source"] == "organiser" and r["simulated"] is False for r in rows)


def test_confidential_rows_only_on_request(workbook):
    rows, _ = pcl.load(workbook, include_confidential=True)
    assert any("confidential" in r["license"] for r in rows)


def test_confidential_rows_go_to_private_file_only(workbook, tmp_path):
    rows, _ = pcl.load(workbook, include_confidential=True)
    secret = [r for r in rows if pcl.is_confidential(r)]
    assert len(secret) == 3 and all(r["source_ref"].startswith(pcl.SHEET + ", row 3") for r in secret)
    out = tmp_path / "private" / "pcl_confidential.json"
    pcl.write_private(secret, out, "db.xlsx")
    data = json.loads(out.read_text(encoding="utf-8"))
    assert len(data["rows"]) == 3 and "CONFIDENTIAL" in data["note"]
    # and the summary the dashboard shows
    summary = build_private.build(data["rows"])
    assert summary["confidential"] is True and summary["n_samples"] == 1
    assert summary["trophic"]["tp_mean_ug"] == 300 and summary["trophic"]["class"] == "hypertrophic"
    assert summary["samples"][0]["point"] == "dam"


def test_private_folder_is_never_published():
    root = Path(__file__).resolve().parents[2]
    assert "data/private/" in (root / ".gitignore").read_text(encoding="utf-8").splitlines()
    tracked = subprocess.run(["git", "ls-files"], cwd=root, capture_output=True, text=True).stdout.split()
    assert not any(f.startswith("data/private/") for f in tracked)
    public = (root / "data" / "bundle.js").read_text(encoding="utf-8")
    assert "LW_PRIVATE" not in public and "Confidential data" not in public
    for f in (root / "data" / "exports").glob("*.csv"):
        assert "confidential" not in f.read_text(encoding="utf-8").lower(), f.name
    # the dashboard asks for the private file only outside the Public view
    ui = (root / "assets" / "lakewatch-ui.js").read_text(encoding="utf-8")
    assert 'if (v === "public") { renderSubs(); renderReps(); }\n      else loadPrivate();' in ui
    assert 'if (location.hash.slice(1) !== "public") loadPrivate();' in ui


def test_published_table_has_no_confidential_rows():
    assert not any("confidential" in r["license"].lower() for r in read_rows("observation"))
