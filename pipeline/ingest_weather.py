"""Plan step 8: daily weather for Galați.

Two sources, pick one with --source (the last run replaces the weather rows):
- ghcn (default): measured values from the Galați weather station (WMO 15310,
  GHCN-Daily ROE00108895) in NOAA's open bucket. Air temperature and rain; no
  wind. Published with a delay of a few weeks.
- open_meteo: the Open-Meteo archive (ERA5 reanalysis) for the lake centre.
  Adds wind and solar radiation and is more recent, but is modelled, not measured.

Daily values are enough for the analysis (rain before a sample, heat before a
bloom) and keep the observation file small. The raw download is saved in
data/raw/, so the table can be rebuilt offline with --from-file.

Run:  python pipeline/ingest_weather.py [--source ghcn|open_meteo] [--start 2025-12-01] [--end 2026-12-03]
No account or key needed.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import sys
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lakewatch_data.tables import RAW_DIR, read_rows, replace_rows  # noqa: E402


GHCN_STATION = "ROE00108895"  # GALATI, 45.50 N 28.02 E, 71 m
GHCN_URL = f"https://noaa-ghcn-pds.s3.amazonaws.com/csv/by_station/{GHCN_STATION}.csv"
GHCN_RAW = RAW_DIR / "noaa_ghcn" / f"{GHCN_STATION}.csv"
GHCN_POINT = {"type": "Point", "coordinates": [28.02, 45.5]}
GHCN_LICENSE = "NOAA GHCN-Daily (Menne et al. 2012), public domain; station Galați WMO 15310"
# element -> (parameter, unit, scale); values are in tenths
GHCN_ELEMENTS = {
    "TAVG": ("air_temp", "degC", 0.1),
    "TMAX": ("air_temp_max", "degC", 0.1),
    "TMIN": ("air_temp_min", "degC", 0.1),
    "PRCP": ("precipitation", "mm", 0.1),
}

API = "https://archive-api.open-meteo.com/v1/archive"
LAT, LON = 45.48, 28.07  # centre of Lake Brateș, next to Galați
RAW = RAW_DIR / "open_meteo" / "galati_daily.json"
ID_PREFIX = "meteo-"
LICENSE = "Open-Meteo (open-meteo.com), CC BY 4.0; ERA5 reanalysis"

# Open-Meteo daily variable -> (parameter code, unit)
VARIABLES = {
    "temperature_2m_mean": ("air_temp", "degC"),
    "temperature_2m_max": ("air_temp_max", "degC"),
    "precipitation_sum": ("precipitation", "mm"),
    "wind_speed_10m_mean": ("wind_speed", "m/s"),
    "shortwave_radiation_sum": ("solar_radiation", "MJ/m2"),
}


def api_url(start: date, end: date) -> str:
    q = {
        "latitude": LAT, "longitude": LON,
        "start_date": start.isoformat(), "end_date": end.isoformat(),
        "daily": ",".join(VARIABLES), "timezone": "GMT", "wind_speed_unit": "ms",
    }
    return f"{API}?{urllib.parse.urlencode(q, safe=',')}"


def to_rows(raw: dict, lake_id: str) -> list[dict]:
    daily = raw["daily"]
    point = {"type": "Point", "coordinates": [round(raw.get("longitude", LON), 4), round(raw.get("latitude", LAT), 4)]}
    rows = []
    for i, day in enumerate(daily["time"]):
        for var, (param, unit) in VARIABLES.items():
            value = daily.get(var, [None] * len(daily["time"]))[i]
            if value is None:
                continue
            rows.append({
                "id": f"{ID_PREFIX}{day.replace('-', '')}-{param}",
                "lake_id": lake_id, "zone_id": None,
                "source": "open_meteo", "source_ref": f"archive daily {var}",
                "parameter": param, "value": round(float(value), 2), "unit": unit,
                "observed_at": f"{day}T12:00:00Z", "quality": "ok", "cloud_pct": None,
                "license": LICENSE, "simulated": False, "geometry": point,
            })
    return rows


def ghcn_rows(text: str, start: date, end: date, lake_id: str) -> tuple[list[dict], str]:
    """Rows from a GHCN-Daily by_station CSV; also returns the trimmed CSV to keep as raw."""
    lo, hi = start.strftime("%Y%m%d"), end.strftime("%Y%m%d")
    reader = csv.DictReader(io.StringIO(text))
    kept = [r for r in reader if lo <= r["DATE"] <= hi and r["ELEMENT"] in GHCN_ELEMENTS]
    rows = []
    for r in kept:
        param, unit, scale = GHCN_ELEMENTS[r["ELEMENT"]]
        d = r["DATE"]
        rows.append({
            "id": f"{ID_PREFIX}{d}-{param}",
            "lake_id": lake_id, "zone_id": None,
            "source": "noaa_ghcn", "source_ref": f"{GHCN_STATION} {r['ELEMENT']}",
            "parameter": param, "value": round(int(r["DATA_VALUE"]) * scale, 1), "unit": unit,
            "observed_at": f"{d[:4]}-{d[4:6]}-{d[6:]}T12:00:00Z",
            "quality": "suspect" if r["Q_FLAG"] else "ok", "cloud_pct": None,
            "license": GHCN_LICENSE, "simulated": False, "geometry": GHCN_POINT,
        })
    out = io.StringIO()
    w = csv.DictWriter(out, fieldnames=reader.fieldnames, lineterminator="\n")
    w.writeheader()
    w.writerows(kept)
    return rows, out.getvalue()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--source", choices=("ghcn", "open_meteo"), default="ghcn")
    ap.add_argument("--start", default="2025-12-01")
    ap.add_argument("--end", default=(date.today() - timedelta(days=2)).isoformat())
    ap.add_argument("--from-file", type=Path, help="use a saved download instead of the internet")
    args = ap.parse_args()
    start, end = date.fromisoformat(args.start), date.fromisoformat(args.end)
    lake_id = read_rows("lake")[0]["id"]

    if args.source == "ghcn":
        if args.from_file:
            text = args.from_file.read_text(encoding="utf-8")
        else:
            print(GHCN_URL)
            with urllib.request.urlopen(GHCN_URL, timeout=120) as r:
                text = r.read().decode("utf-8")
        rows, trimmed = ghcn_rows(text, start, end, lake_id)
        GHCN_RAW.parent.mkdir(parents=True, exist_ok=True)
        GHCN_RAW.write_text(trimmed, encoding="utf-8", newline="\n")
        days = sorted({r["observed_at"][:10] for r in rows})
        replace_rows("observation", rows, ID_PREFIX, meta_key="weather", sort_key="observed_at", meta_value={
            "script": "pipeline/ingest_weather.py", "source": "noaa_ghcn", "station": GHCN_STATION,
            "start": days[0], "end": days[-1], "days": len(days),
        })
        print(f"{len(days)} days ({days[0]} to {days[-1]}), {len(rows)} observation rows")
        return

    if args.from_file:
        raw = json.loads(args.from_file.read_text(encoding="utf-8"))
    else:
        url = api_url(start, end)
        print(url)
        with urllib.request.urlopen(url, timeout=60) as r:
            raw = json.loads(r.read())
    if raw.get("error"):
        raise SystemExit(f"Open-Meteo error: {raw.get('reason')}")
    if args.from_file is None or args.from_file.resolve() != RAW.resolve():
        RAW.parent.mkdir(parents=True, exist_ok=True)
        RAW.write_text(json.dumps(raw, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")

    rows = to_rows(raw, lake_id)
    days = raw["daily"]["time"]
    replace_rows("observation", rows, ID_PREFIX, meta_key="weather", sort_key="observed_at", meta_value={
        "script": "pipeline/ingest_weather.py", "source": "open_meteo",
        "start": days[0], "end": days[-1], "days": len(days),
    })
    print(f"{len(days)} days ({days[0]} to {days[-1]}), {len(rows)} observation rows")


if __name__ == "__main__":
    main()
