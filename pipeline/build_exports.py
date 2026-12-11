"""Write data/exports/*.csv: the tables a researcher downloads from the dashboard.

Plain CSV (UTF-8, comma, ISO times in UTC) so they open in Excel, R or pandas.
Same rows as data/tables/; only what is already published there.

Run:  python pipeline/build_exports.py
"""
from __future__ import annotations

import csv
import io
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lakewatch_data.tables import DATA, read_rows  # noqa: E402

OUT_DIR = DATA / "exports"

EXPORTS = [
    # file, table, columns, row filter, description
    ("observations_sentinel2.csv", "observation",
     ["id", "zone_id", "observed_at", "parameter", "value", "unit", "quality", "cloud_pct", "source_ref"],
     lambda r: r["source"] == "sentinel2", "Sentinel-2 zone medians per pass (real)"),
    ("observations_weather.csv", "observation",
     ["id", "observed_at", "parameter", "value", "unit", "source_ref"],
     lambda r: r["source"] == "noaa_ghcn", "Daily weather, Galați station (real)"),
    ("observations_field.csv", "observation",
     ["id", "zone_id", "observed_at", "parameter", "value", "unit", "source_ref"],
     lambda r: r["source"] == "organiser", "ProCleanLakes field measurements, public rows only (real)"),
    ("zone_status.csv", "zone_status",
     ["id", "zone_id", "day", "level", "score", "satellite_score", "buoy_score", "satellite_day", "case_id"],
     None, "Daily level per zone (analysis)"),
    ("baseline.csv", "baseline",
     ["id", "zone_id", "source", "parameter", "unit", "month", "median", "mad", "p10", "p90", "n"],
     None, "Monthly normal ranges (analysis)"),
    ("cases.csv", "case",
     ["id", "zone_id", "opened_at", "closed_at", "level", "score", "status", "title", "recommended_action", "simulated"],
     None, "Cases A-11 to A-18 (analysis)"),
    ("node_readings.csv", "node_reading",
     ["id", "node_id", "observed_at", "water_temp_c", "dissolved_oxygen_mg_l", "ph", "conductivity_us_cm",
      "turbidity_ntu", "chlorophyll_ug_l", "simulated"],
     None, "Buoy readings every 15 min (simulated)"),
]


def to_csv(rows: list[dict], columns: list[str]) -> str:
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(columns)
    for r in rows:
        w.writerow(["" if r.get(c) is None else r.get(c) for c in columns])
    return buf.getvalue()


def build() -> dict[str, tuple[str, int, str]]:
    """file name -> (csv text, row count, description)"""
    out = {}
    cache: dict[str, list[dict]] = {}
    for name, table, cols, keep, desc in EXPORTS:
        rows = cache.setdefault(table, read_rows(table))
        rows = [r for r in rows if keep is None or keep(r)]
        out[name] = (to_csv(rows, cols), len(rows), desc)
    return out


def manifest(built: dict) -> list[dict]:
    return [{"file": f"data/exports/{name}", "rows": n, "description": desc} for name, (_, n, desc) in built.items()]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, (text, n, _) in build().items():
        (OUT_DIR / name).write_text(text, encoding="utf-8", newline="")
        print(f"data/exports/{name}: {n} rows")


if __name__ == "__main__":
    main()
