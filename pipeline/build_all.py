"""Rebuild every table from the files in data/raw/, then validate. Works offline.

Run:  python pipeline/build_all.py

To fetch new data first (needs internet):
    python pipeline/ingest_sentinel2.py     new Sentinel-2 scenes (needs requirements-ingest.txt)
    python pipeline/onboard_zaghen.py       Lake Zaghen from Sentinel-2 (same requirements)
    python pipeline/ingest_weather.py       new weather days

The last step writes data/bundle.js, the data the dashboard (index.html) shows.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import analyse  # noqa: E402
import build_bundle  # noqa: E402
import build_exports  # noqa: E402
import build_geometry  # noqa: E402
import build_private  # noqa: E402
import build_schemas  # noqa: E402
import import_organiser  # noqa: E402
import onboard_zaghen  # noqa: E402
import import_pcl_database  # noqa: E402
import ingest_sentinel2  # noqa: E402
import ingest_weather  # noqa: E402
import make_sample_data  # noqa: E402
import simulate_buoy  # noqa: E402
import validate_data  # noqa: E402
from lakewatch_data.tables import RAW_DIR  # noqa: E402

PCL_XLSX = RAW_DIR.parent / "private" / "Database_PCL_HackatonVersion.xlsx"

STEPS = [
    (build_schemas, []),
    (build_geometry, []),
    (ingest_sentinel2, ["--offline"]),
    (ingest_weather, ["--from-file", str(RAW_DIR / "noaa_ghcn" / "ROE00108895.csv")]),
    (import_organiser, []),
    (import_pcl_database, [str(PCL_XLSX)]),
    (simulate_buoy, []),
    (make_sample_data, []),
    (analyse, []),
    (onboard_zaghen, ["--offline"]),
    (build_exports, []),
    (build_bundle, []),
    (build_private, []),   # data/private/confidential.js, git-ignored, only when the Excel is there
]

if __name__ == "__main__":
    for module, argv in STEPS:
        if module is import_pcl_database and not PCL_XLSX.exists():
            print(f"== {module.__name__}: {PCL_XLSX.name} not in data/private/, keeping the rows already in the table")
            continue
        print(f"== {module.__name__} {' '.join(argv)}")
        sys.argv = [module.__file__, *argv]
        module.main()
    print("== validate_data")
    sys.exit(validate_data.main())
