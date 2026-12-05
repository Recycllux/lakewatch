"""Placeholder rows for the tables the analysis will fill later (plan steps 12-13).

Writes case A-17 with its evidence and alerts, one routine lab result and an
empty review table. The evidence points at real rows: the Sentinel-2 pass of
22 Aug 2026 and the simulated PN-02 readings. Step 12 (case engine) will replace
this script's case, evidence and alert rows with computed ones.

Run:  python pipeline/make_sample_data.py   (after ingest_sentinel2.py and simulate_buoy.py)
"""
from __future__ import annotations

import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lakewatch_data.tables import read_rows, write_rows  # noqa: E402

LAKE_ID = "brates"
META = {"generated_by": "pipeline/make_sample_data.py",
        "note": "Placeholder rows; the case engine (plan step 12) will compute these."}
S2_ROW = "s2-20260822-z1-chl_a"
OPENED = datetime(2026, 8, 22, 10, 30, tzinfo=timezone.utc)


def iso(t: datetime) -> str:
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def build() -> dict[str, list[dict]]:
    obs = {r["id"]: r for r in read_rows("observation") if r["id"].startswith("s2-20260822-z1")}
    if S2_ROW not in obs:
        raise SystemExit(f"{S2_ROW} missing: run ingest_sentinel2.py first")
    sat = obs[S2_ROW]
    readings = [r for r in read_rows("node_reading") if r["node_id"] == "PN-02"]
    dawn = min((r for r in readings if r["observed_at"].startswith("2026-08-22")),
               key=lambda r: r["dissolved_oxygen_mg_l"])
    scum = next(e for e in read_rows("node_event")
                if e["node_id"] == "PN-02" and e["label"] == "surface_scum" and e["camera"] == "surface")

    case = {
        "id": "A-17", "lake_id": LAKE_ID, "zone_id": f"{LAKE_ID}-z1",
        "opened_at": iso(OPENED), "level": "red", "score": 4.1, "status": "open",
        "title": "Algae bloom in the north-east bay",
        "recommended_action": "Take a water sample at S1 within 48 h (chlorophyll-a, nutrients).",
        "model_output": {"placeholder": True, "satellite_chl_a_ug_l": sat["value"],
                         "buoy_min_do_mg_l": dawn["dissolved_oxygen_mg_l"], "camera": scum["label"]},
        "closed_at": None, "simulated": True,
    }
    evidence = [
        {"id": "A-17-e1", "case_id": "A-17", "ref_table": "observation", "ref_id": S2_ROW,
         "note": f"Sentinel-2, 22 Aug: chlorophyll-a estimate {sat['value']} ug/L in Z1 (real data)."},
        {"id": "A-17-e2", "case_id": "A-17", "ref_table": "node_reading", "ref_id": dawn["id"],
         "note": f"PN-02 dawn oxygen down to {dawn['dissolved_oxygen_mg_l']} mg/L (simulated)."},
        {"id": "A-17-e3", "case_id": "A-17", "ref_table": "node_event", "ref_id": scum["id"],
         "note": f"PN-02 camera: surface scum, confidence {scum['confidence']} (simulated)."},
    ]
    alerts = [
        {"id": f"A-17-{ch}", "case_id": "A-17", "channel": ch, "recipient": "Lake manager (on duty)",
         "sent_at": iso(OPENED + timedelta(minutes=1)),
         "message": "LakeWatch RED, Brateș NE bay (Z1): algae bloom likely. Sample S1 within 48 h. Case A-17.",
         "status": "simulated", "simulated": True}
        for ch in ("sms", "email")
    ]
    t = datetime(2026, 7, 21, 8, 30, tzinfo=timezone.utc)
    lab = [
        {"id": f"lab-s3-{t.strftime('%Y%m%d')}-{p}", "sampling_point_id": f"{LAKE_ID}-s3", "case_id": None,
         "sampled_at": iso(t), "parameter": p, "value": v, "unit": u,
         "lab": "Partner laboratory (simulated)", "method": m, "simulated": True}
        for p, v, u, m in (("chl_a", 17.5, "ug/L", "ISO 10260"), ("total_p", 0.11, "mg/L", "ISO 6878"))
    ]
    return {"case": [case], "case_evidence": evidence, "alert": alerts, "lab_result": lab, "review": []}


def main() -> None:
    for name, rows in build().items():
        path = write_rows(name, rows, meta=META)
        print(f"{path.relative_to(path.parents[2])}: {len(rows)} rows")


if __name__ == "__main__":
    main()
