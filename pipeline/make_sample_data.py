"""Write small, deterministic sample rows for every non-geometry table.

These rows show the shape of each file and give the web app something to draw.
All of them are simulated. Later steps replace them with real Sentinel-2 and
weather data, the buoy simulator and the analysis output (plan steps 5 to 15).

The story is case A-17: on 18 Aug 2026 the north-east bay (Z1) shows a
chlorophyll spike from the satellite, buoy PN-02 sees oxygen falling and the
camera sees surface scum, so the case opens red and recommends a sample at S1.

Run:  python pipeline/make_sample_data.py   (after build_geometry.py)
"""
from __future__ import annotations

import math
import random
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lakewatch_data.tables import read_rows, write_rows  # noqa: E402

LAKE_ID = "brates"
META = {"generated_by": "pipeline/make_sample_data.py",
        "note": "Simulated sample rows for the foundation; replaced by plan steps 5-15."}
S2_LICENSE = "Contains modified Copernicus Sentinel data 2026 (values simulated for the demo)"
METEO_LICENSE = "Open-Meteo, CC BY 4.0 (values simulated for the demo)"

EVENT_DAY = datetime(2026, 8, 18, tzinfo=timezone.utc)
S2_PASS = EVENT_DAY.replace(hour=9, minute=2)  # Sentinel-2 overpass over Galați, ~09:00 UTC
BLOOM_START = datetime(2026, 8, 17, 6, tzinfo=timezone.utc)

# Typical summer chlorophyll-a (ug/L) per zone; Z1 is shallow and richer.
CHL_BASE = {"z1": 16.0, "z2": 9.5, "z3": 8.4, "z4": 11.0, "z5": 9.0}
TURB_BASE = {"z1": 9.0, "z2": 7.0, "z3": 6.5, "z4": 10.5, "z5": 7.5}


def iso(t: datetime) -> str:
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def stamp(t: datetime) -> str:
    return t.strftime("%Y%m%dT%H%M")


def satellite(rng: random.Random) -> list[dict]:
    rows = []
    passes = [S2_PASS - timedelta(days=5 * k) for k in range(15, -1, -1)]  # 16 passes, 5-day revisit
    for t in passes:
        cloudy_scene = rng.random() < 0.2 and t != S2_PASS
        for z in CHL_BASE:
            season = 1 + 0.25 * math.sin((t.timetuple().tm_yday - 150) / 365 * 2 * math.pi)
            chl = CHL_BASE[z] * season * rng.uniform(0.85, 1.15)
            turb = TURB_BASE[z] * rng.uniform(0.85, 1.2)
            if t == S2_PASS and z == "z1":
                chl, turb = 58.0, 14.2
            elif t == S2_PASS and z == "z3":
                chl = 8.4
            cloud = round(rng.uniform(45, 90), 1) if cloudy_scene else round(rng.uniform(0, 12), 1)
            quality = "cloudy" if cloud > 40 else "ok"
            ref = f"S2{'AB'[t.day % 2]}_MSIL2A_{t.strftime('%Y%m%dT%H%M%S')}"
            for param, value, unit in (("chl_a", chl, "ug/L"), ("turbidity", turb, "NTU")):
                rows.append({
                    "id": f"obs-s2-{stamp(t)}-{z}-{param}",
                    "lake_id": LAKE_ID, "zone_id": f"{LAKE_ID}-{z}",
                    "source": "sentinel2", "source_ref": ref,
                    "parameter": param, "value": round(value, 1), "unit": unit,
                    "observed_at": iso(t), "quality": quality, "cloud_pct": cloud,
                    "license": S2_LICENSE, "simulated": True, "geometry": None,
                })
    return rows


def weather(rng: random.Random) -> list[dict]:
    rows = []
    galati = {"type": "Point", "coordinates": [28.05, 45.44]}
    for d in range(14, -1, -1):
        t = EVENT_DAY - timedelta(days=d) + timedelta(hours=12)
        hot = d <= 4  # heat before the bloom
        values = (
            ("air_temp", round(rng.uniform(31, 34) if hot else rng.uniform(25, 29), 1), "degC"),
            ("precipitation", 0.0 if hot else round(max(0.0, rng.gauss(1.5, 3)), 1), "mm"),
            ("wind_speed", round(rng.uniform(1.0, 2.5) if hot else rng.uniform(2.5, 6.0), 1), "m/s"),
        )
        for param, value, unit in values:
            rows.append({
                "id": f"obs-meteo-{t.strftime('%Y%m%d')}-{param}",
                "lake_id": LAKE_ID, "zone_id": None,
                "source": "open_meteo", "source_ref": "daily mean, Galați",
                "parameter": param, "value": value, "unit": unit,
                "observed_at": iso(t), "quality": "ok", "cloud_pct": None,
                "license": METEO_LICENSE, "simulated": True, "geometry": galati,
            })
    return rows


def buoy_readings(rng: random.Random) -> list[dict]:
    rows = []
    start = EVENT_DAY - timedelta(days=1)
    for node in ("PN-01", "PN-02", "PN-03"):
        for i in range(48 * 4):  # 48 h every 15 min
            t = start + timedelta(minutes=15 * i)
            hour = t.hour + t.minute / 60
            diurnal = math.sin((hour - 9) / 24 * 2 * math.pi)  # warmest mid-afternoon
            temp = 23.0 + 0.8 * diurnal
            do = 7.6 + 0.4 * diurnal
            ph = 8.1 + 0.1 * diurnal
            turb = 7.0
            if node == "PN-02" and t >= BLOOM_START:
                k = min(1.0, (t - BLOOM_START).total_seconds() / (27 * 3600))
                temp += 1.6 * k
                do -= 2.5 * k
                ph += 0.5 * k
                turb += 6.0 * k
            rows.append({
                "id": f"{node}-{stamp(t)}",
                "node_id": node, "observed_at": iso(t),
                "water_temp_c": round(temp + rng.gauss(0, 0.05), 2),
                "dissolved_oxygen_mg_l": round(do + rng.gauss(0, 0.05), 2),
                "ph": round(ph + rng.gauss(0, 0.02), 2),
                "conductivity_us_cm": round(540 + rng.gauss(0, 4), 0),
                "turbidity_ntu": round(turb + rng.gauss(0, 0.3), 1),
                "simulated": True,
            })
    return rows


def node_events() -> list[dict]:
    def ev(node, t, label, conf):
        return {"id": f"ev-{node}-{stamp(t)}", "node_id": node, "observed_at": iso(t),
                "kind": "camera", "label": label, "confidence": conf,
                "image_url": None, "simulated": True}
    return [
        ev("PN-02", EVENT_DAY - timedelta(hours=16), "clear_water", 0.91),
        ev("PN-02", EVENT_DAY + timedelta(hours=8, minutes=15), "surface_scum", 0.87),
        ev("PN-03", EVENT_DAY + timedelta(hours=8, minutes=15), "clear_water", 0.93),
    ]


def case_tables(readings: list[dict], events: list[dict]) -> dict[str, list[dict]]:
    opened = EVENT_DAY.replace(hour=9, minute=30)
    reading = next(r for r in readings if r["node_id"] == "PN-02" and r["observed_at"] == iso(EVENT_DAY.replace(hour=9)))
    scum = next(e for e in events if e["label"] == "surface_scum")
    case = {
        "id": "A-17", "lake_id": LAKE_ID, "zone_id": f"{LAKE_ID}-z1",
        "opened_at": iso(opened), "level": "red", "score": 4.2, "status": "open",
        "title": "Algae bloom in the north-east bay",
        "recommended_action": "Take a water sample at S1 within 48 h (chlorophyll-a, nutrients).",
        "model_output": {"scores": {"sentinel2": 3.9, "buoy": 4.4, "camera": 0.87},
                         "baseline_chl_a_ug_l": 16.0, "ratio_to_baseline": 3.6},
        "closed_at": None, "simulated": True,
    }
    evidence = [
        {"id": "A-17-e1", "case_id": "A-17", "ref_table": "observation",
         "ref_id": f"obs-s2-{stamp(S2_PASS)}-z1-chl_a", "note": "Chlorophyll-a 58 ug/L, 3.6x the zone baseline."},
        {"id": "A-17-e2", "case_id": "A-17", "ref_table": "node_reading",
         "ref_id": reading["id"], "note": "Dissolved oxygen down from 7.6 to about 5 mg/L since 17 Aug."},
        {"id": "A-17-e3", "case_id": "A-17", "ref_table": "node_event",
         "ref_id": scum["id"], "note": "Camera sees surface scum (confidence 0.87)."},
    ]
    alerts = [
        {"id": f"A-17-{ch}", "case_id": "A-17", "channel": ch, "recipient": "Lake manager (on duty)",
         "sent_at": iso(opened + timedelta(minutes=1)),
         "message": "LakeWatch RED, Brateș NE bay (Z1): algae bloom likely. Sample S1 within 48 h. Case A-17.",
         "status": "simulated", "simulated": True}
        for ch in ("sms", "email")
    ]
    return {"case": [case], "case_evidence": evidence, "alert": alerts}


def lab_results() -> list[dict]:
    t = datetime(2026, 7, 21, 8, 30, tzinfo=timezone.utc)
    return [
        {"id": f"lab-s3-{t.strftime('%Y%m%d')}-{p}", "sampling_point_id": f"{LAKE_ID}-s3", "case_id": None,
         "sampled_at": iso(t), "parameter": p, "value": v, "unit": u,
         "lab": "Partner laboratory (simulated)", "method": m, "simulated": True}
        for p, v, u, m in (("chl_a", 9.1, "ug/L", "ISO 10260"), ("total_p", 0.08, "mg/L", "ISO 6878"))
    ]


def build() -> dict[str, list[dict]]:
    rng = random.Random(17)
    zones = {z["id"] for z in read_rows("zone")}
    assert {f"{LAKE_ID}-{z}" for z in CHL_BASE} == zones, "run build_geometry.py first"
    readings = buoy_readings(rng)
    events = node_events()
    tables = {
        "observation": satellite(rng) + weather(rng),
        "node_reading": readings,
        "node_event": events,
        "review": [],
        "lab_result": lab_results(),
    }
    tables.update(case_tables(readings, events))
    return tables


def main() -> None:
    for name, rows in build().items():
        path = write_rows(name, rows, meta=META)
        print(f"{path.relative_to(path.parents[2])}: {len(rows)} rows")


if __name__ == "__main__":
    main()
