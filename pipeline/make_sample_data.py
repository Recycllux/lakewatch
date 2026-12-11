"""Sample rows for tables nothing else fills yet: one simulated routine lab result
and an empty review table (reviews are saved in the browser in the demo).

Cases, evidence and alerts come from pipeline/analyse.py.

Run:  python pipeline/make_sample_data.py
"""
from __future__ import annotations

import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lakewatch_data.tables import write_rows  # noqa: E402

LAKE_ID = "brates"
META = {"generated_by": "pipeline/make_sample_data.py", "note": "Simulated sample rows."}


def iso(t: datetime) -> str:
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def build() -> dict[str, list[dict]]:
    t = datetime(2026, 7, 21, 8, 30, tzinfo=timezone.utc)
    lab = [
        {"id": f"lab-s3-{t.strftime('%Y%m%d')}-{p}", "sampling_point_id": f"{LAKE_ID}-s3", "case_id": None,
         "sampled_at": iso(t), "parameter": p, "value": v, "unit": u,
         "lab": "Partner laboratory (simulated)", "method": m, "simulated": True}
        for p, v, u, m in (("chl_a", 17.5, "ug/L", "ISO 10260"), ("total_p", 0.11, "mg/L", "ISO 6878"))
    ]
    return {"lab_result": lab, "review": []}


def main() -> None:
    for name, rows in build().items():
        path = write_rows(name, rows, meta=META)
        print(f"{path.relative_to(path.parents[2])}: {len(rows)} rows")


if __name__ == "__main__":
    main()
