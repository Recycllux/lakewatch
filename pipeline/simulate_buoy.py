"""Plan step 9: buoy simulator with the A-17 bloom scenario.

Three PelaNode buoys (PN-01..03), one reading every 15 minutes for 7 days, plus
camera classifications. Every row has simulated = true.

The scenario is built around a real satellite signal: on 22 Aug 2026 Sentinel-2
saw chlorophyll in the north-east bay (Z1) at about 2.5 times its usual summer
level, after a hot spell (34 degC on 20-21 Aug at the Galați station). The
simulator makes buoy PN-02, moored in Z1, see the same bloom from the evening
of 20 Aug: water warming, chlorophyll rising, oxygen swinging high by day and
low at dawn, pH up, then surface scum on the camera. PN-01 and PN-03 stay normal.

Water temperature follows the real daily air temperature from the weather rows,
and the buoy chlorophyll follows the real Sentinel-2 values of its zone through a
fixed sensor bias (see SENSOR_GAIN). The run is deterministic (fixed random seed).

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

# Normal conditions per buoy: turbidity (NTU), chlorophyll (ug/L), conductivity (uS/cm).
# Conductivity and pH follow the organisers' published Brateș data (about 1,500 uS/cm,
# summer pH 8.3-9.4); see docs/analysis/baseline-check.md.
NODES = {
    "PN-01": {"turbidity": 12.0, "chl": 18.0, "cond": 1520.0},  # south-west shore, run-off
    "PN-02": {"turbidity": 10.0, "chl": 16.0, "cond": 1480.0},  # north-east bay
    "PN-03": {"turbidity": 9.0, "chl": 15.0, "cond": 1470.0},   # centre
}
PH_BASE = 8.7
# The buoy fluorometer reads lower than the uncalibrated satellite estimate:
# buoy = SENSOR_GAIN * satellite + SENSOR_OFFSET. This is the bias that the
# "buoy teaches the satellite" calibration (analyse.py, step 15) learns back.
SENSOR_GAIN, SENSOR_OFFSET = 0.65, 1.0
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


def satellite_chl() -> dict[str, list[tuple[datetime, float]]]:
    """Clear Sentinel-2 chlorophyll estimates per zone, sorted by time."""
    try:
        obs = read_rows("observation")
    except FileNotFoundError:
        return {}
    out: dict[str, list[tuple[datetime, float]]] = {}
    for r in obs:
        if r["source"] == "sentinel2" and r["parameter"] == "chl_a" and r["quality"] == "ok":
            t = datetime.fromisoformat(r["observed_at"].replace("Z", "+00:00"))
            out.setdefault(r["zone_id"], []).append((t, r["value"]))
    for v in out.values():
        v.sort()
    return out


def interpolate(series: list[tuple[datetime, float]], t: datetime, default: float, ramp_hours: float = 24) -> float:
    """Hold the last satellite value, then ramp to the next one over the last ramp_hours before that pass."""
    if not series:
        return default
    before = [p for p in series if p[0] <= t]
    after = [p for p in series if p[0] > t]
    if not before:
        return after[0][1]
    if not after:
        return before[-1][1]
    (t0, v0), (t1, v1) = before[-1], after[0]
    ramp_start = max(t0, t1 - timedelta(hours=ramp_hours))
    if t <= ramp_start:
        return v0
    return v0 + (v1 - v0) * (t - ramp_start) / (t1 - ramp_start)


def readings(rng: random.Random, air: dict[str, float]) -> list[dict]:
    start, days = SCENARIO["start"], SCENARIO["days"]
    wt = water_temps(start, days, air)
    sat_chl = satellite_chl()
    node_zone = {n["id"]: n["zone_id"] for n in read_rows("node")}
    window = (start - timedelta(days=20), start + timedelta(days=days + 10))
    rows = []
    for node, base in NODES.items():
        series = [p for p in sat_chl.get(node_zone[node], []) if window[0] <= p[0] <= window[1]]
        if node == SCENARIO["node"]:
            # normal days follow the satellite before the bloom; the bloom itself is scripted
            peak_sat = max((v for t, v in series if t >= SCENARIO["onset"]), default=None)
            series = [p for p in series if p[0] < SCENARIO["onset"]]
        # a buoy measures one spot, the satellite a zone median: about 6 % day-to-day mismatch
        patch = {d: 1 + rng.gauss(0, 0.06) for d in range(days)}
        for i in range(days * 96):
            t = start + STEP * i
            h = t.hour + t.minute / 60
            sun = math.sin((h - 6) / 24 * 2 * math.pi)  # peaks 12:00 UTC (15:00 local)
            k = bloom_strength(t) if node == SCENARIO["node"] else 0.0
            temp = wt[t.strftime("%Y-%m-%d")] + 0.6 * sun + BLOOM["temp"] * k
            sat = do_saturation(temp)
            do = 0.95 * sat + BLOOM["do_mean"] * k + (0.7 + BLOOM["do_swing"] * k) * sun
            ph = PH_BASE + BLOOM["ph"] * k + (0.12 + BLOOM["ph_swing"] * k) * sun
            normal_chl = SENSOR_GAIN * interpolate(series, t, base["chl"] / SENSOR_GAIN) + SENSOR_OFFSET
            bloom_chl = SENSOR_GAIN * peak_sat + SENSOR_OFFSET if node == SCENARIO["node"] and peak_sat else normal_chl + BLOOM["chl"]
            chl = (normal_chl + (bloom_chl - normal_chl) * k) * patch[i // 96]
            turb = base["turbidity"] + BLOOM["turbidity"] * k
            rows.append({
                "id": f"{node}-{stamp(t)}",
                "node_id": node, "observed_at": iso(t),
                "water_temp_c": round(temp + rng.gauss(0, 0.05), 2),
                "dissolved_oxygen_mg_l": round(max(0.5, do + rng.gauss(0, 0.08)), 2),
                "ph": round(ph + rng.gauss(0, 0.02), 2),
                "conductivity_us_cm": round(base["cond"] + rng.gauss(0, 8)),
                "turbidity_ntu": round(max(0.0, turb * rng.uniform(0.92, 1.08)), 1),
                "chlorophyll_ug_l": round(max(0.0, chl * rng.uniform(0.96, 1.04)), 1),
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
