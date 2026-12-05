"""Plan step 9: buoy simulator with the A-17 bloom scenario.

Three PelaNode buoys (PN-01..03), one reading every 15 minutes for 7 days, plus
camera classifications. Every row has simulated = true.

The scenario is built around a real satellite signal: on 22 Aug 2026 Sentinel-2
saw chlorophyll in the north-east bay (Z1) at about 2.5 times its usual summer
level, after a hot spell (34 degC on 20-21 Aug at the Galați station). The
simulator makes buoy PN-02, moored in Z1, see the same bloom from the evening
of 20 Aug: water warming, chlorophyll rising, oxygen swinging high by day and
low at dawn, pH up, then surface scum on the camera. PN-01 and PN-03 stay normal.

Water temperature follows the real daily air temperature from the weather rows
when they exist. The run is deterministic (fixed random seed).

Run:  python pipeline/simulate_buoy.py   (after ingest_weather.py)
"""
from __future__ import annotations

import math
import random
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lakewatch_data.tables import read_rows, write_rows  # noqa: E402

UTC = timezone.utc
SCENARIO = {
    "id": "A-17",
    "node": "PN-02",
    "start": datetime(2026, 8, 16, tzinfo=UTC),
    "days": 7,
    "onset": datetime(2026, 8, 20, 15, tzinfo=UTC),   # after the 34 degC afternoon
    "peak": datetime(2026, 8, 22, 10, tzinfo=UTC),    # Sentinel-2 pass at 09:17 UTC
}
STEP = timedelta(minutes=15)

# Normal conditions per buoy: turbidity (NTU), chlorophyll (ug/L), conductivity (uS/cm)
NODES = {
    "PN-01": {"turbidity": 12.0, "chl": 18.0, "cond": 575.0},  # south-west shore, run-off
    "PN-02": {"turbidity": 10.0, "chl": 16.0, "cond": 560.0},  # north-east bay
    "PN-03": {"turbidity": 9.0, "chl": 15.0, "cond": 555.0},   # centre
}
BLOOM = {"chl": 32.0, "turbidity": 9.0, "temp": 1.2, "do_mean": -1.3, "do_swing": 2.2, "ph": 0.5, "ph_swing": 0.25}


def iso(t: datetime) -> str:
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def stamp(t: datetime) -> str:
    return t.strftime("%Y%m%dT%H%M")


def do_saturation(temp_c: float) -> float:
    """Oxygen solubility in fresh water at sea level, mg/L (APHA polynomial)."""
    t = temp_c
    return 14.62 - 0.3898 * t + 0.006969 * t ** 2 - 0.00005897 * t ** 3


def bloom_strength(t: datetime) -> float:
    """0 before onset, smooth rise to 1 at the peak, then stays."""
    if t <= SCENARIO["onset"]:
        return 0.0
    x = (t - SCENARIO["onset"]) / (SCENARIO["peak"] - SCENARIO["onset"])
    x = min(x, 1.0)
    return x * x * (3 - 2 * x)


def daily_air_temp() -> dict[str, float]:
    """Daily mean air temperature from the weather rows (mean of max and min if the mean is missing)."""
    try:
        obs = read_rows("observation")
    except FileNotFoundError:
        return {}
    by_day: dict[str, dict[str, float]] = {}
    for r in obs:
        if r["source"] in ("noaa_ghcn", "open_meteo") and r["parameter"].startswith("air_temp"):
            by_day.setdefault(r["observed_at"][:10], {})[r["parameter"]] = r["value"]
    out = {}
    for day, v in by_day.items():
        if "air_temp" in v:
            out[day] = v["air_temp"]
        elif "air_temp_max" in v and "air_temp_min" in v:
            out[day] = (v["air_temp_max"] + v["air_temp_min"]) / 2
    return out


def water_temps(start: datetime, days: int, air: dict[str, float]) -> dict[str, float]:
    """Daily water temperature: the shallow lake follows a 3-day smoothed air temperature."""
    out = {}
    w = None
    for d in range(-10, days + 1):
        day = (start + timedelta(days=d)).strftime("%Y-%m-%d")
        a = air.get(day, 24.0 if w is None else w - 0.5)
        w = a + 0.5 if w is None else w + (a + 0.5 - w) / 3
        out[day] = w
    return out


def readings(rng: random.Random, air: dict[str, float]) -> list[dict]:
    start, days = SCENARIO["start"], SCENARIO["days"]
    wt = water_temps(start, days, air)
    rows = []
    for node, base in NODES.items():
        for i in range(days * 96):
            t = start + STEP * i
            h = t.hour + t.minute / 60
            sun = math.sin((h - 6) / 24 * 2 * math.pi)  # peaks 12:00 UTC (15:00 local)
            k = bloom_strength(t) if node == SCENARIO["node"] else 0.0
            temp = wt[t.strftime("%Y-%m-%d")] + 0.6 * sun + BLOOM["temp"] * k
            sat = do_saturation(temp)
            do = 0.95 * sat + BLOOM["do_mean"] * k + (0.7 + BLOOM["do_swing"] * k) * sun
            ph = 8.35 + BLOOM["ph"] * k + (0.12 + BLOOM["ph_swing"] * k) * sun
            chl = base["chl"] + BLOOM["chl"] * k
            turb = base["turbidity"] + BLOOM["turbidity"] * k
            rows.append({
                "id": f"{node}-{stamp(t)}",
                "node_id": node, "observed_at": iso(t),
                "water_temp_c": round(temp + rng.gauss(0, 0.05), 2),
                "dissolved_oxygen_mg_l": round(max(0.5, do + rng.gauss(0, 0.08)), 2),
                "ph": round(ph + rng.gauss(0, 0.02), 2),
                "conductivity_us_cm": round(base["cond"] + rng.gauss(0, 3)),
                "turbidity_ntu": round(max(0.0, turb * rng.uniform(0.92, 1.08)), 1),
                "chlorophyll_ug_l": round(max(0.0, chl * rng.uniform(0.9, 1.1)), 1),
                "simulated": True,
            })
    return rows


def camera_events(rng: random.Random) -> list[dict]:
    """Daylight (05-16 UTC) camera classifications: hourly on PN-02, at noon on the others."""
    start, days = SCENARIO["start"], SCENARIO["days"]
    rows = []
    for node in NODES:
        hours = range(5, 17) if node == SCENARIO["node"] else (10,)
        for d in range(days):
            for hr in hours:
                t = start + timedelta(days=d, hours=hr)
                k = bloom_strength(t) if node == SCENARIO["node"] else 0.0
                for cam in ("surface", "underwater"):
                    if cam == "surface":
                        label = "surface_scum" if k > 0.6 else "green_tint" if k > 0.25 else "clear_water"
                    else:
                        label = "dense_algae" if k > 0.5 else "green_tint" if k > 0.25 else "clear_water"
                    conf = 0.70 + 0.25 * (k if label != "clear_water" else 1 - k) + rng.uniform(-0.04, 0.04)
                    rows.append({
                        "id": f"ev-{node}-{stamp(t)}-{cam}",
                        "node_id": node, "observed_at": iso(t),
                        "kind": "camera", "camera": cam, "label": label,
                        "confidence": round(min(0.99, conf), 2),
                        "image_url": None, "simulated": True,
                    })
    return rows


def build() -> dict[str, list[dict]]:
    rng = random.Random(17)
    air = daily_air_temp()
    return {"node_reading": readings(rng, air), "node_event": camera_events(rng)}


def main() -> None:
    meta = {"generated_by": "pipeline/simulate_buoy.py", "scenario": SCENARIO["id"],
            "start": iso(SCENARIO["start"]), "days": SCENARIO["days"],
            "note": "Simulated buoy data. PN-02 sees the A-17 bloom from 20 Aug 15:00 UTC."}
    for name, rows in build().items():
        path = write_rows(name, rows, meta=meta)
        print(f"{path.relative_to(path.parents[2])}: {len(rows)} rows")


if __name__ == "__main__":
    main()
