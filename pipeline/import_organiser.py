"""Plan step 7: import a data file from the organisers (WP1, ICRA/PANGAEA, ...).

Every source file comes with a small mapping file that says which column is the
time, where the location is and which columns hold which parameters. The
importer normalises units, puts each point in its zone and writes observation
rows with source "organiser", keeping the source's licence on every row.

Put new data in data/raw/organiser/:
    wp1_2026.csv
    wp1_2026.mapping.json
then run:
    python pipeline/import_organiser.py            (imports every mapping in that folder)
    python pipeline/import_organiser.py --check pipeline/examples/organiser/example_wp1.mapping.json
                                                    (shows what would be imported, writes nothing)

Mapping format (see pipeline/examples/organiser/example_wp1.mapping.json):
{
  "dataset": "wp1-2026",                 short id, becomes part of every row id
  "file": "wp1_2026.csv",                next to the mapping file
  "license": "CC BY 4.0, ProCleanLakes WP1",
  "simulated": false,
  "csv": {"delimiter": ";", "decimal": ",", "encoding": "utf-8"},
  "time": {"column": "Data", "format": "%d.%m.%Y", "time_column": "Ora", "time_format": "%H:%M",
           "timezone": "Europe/Bucharest"},
  "location": {"lon": "Lon", "lat": "Lat"}          or
  "location": {"station": "Statie", "stations": {"P1": [28.07, 45.49]}},
  "wide": {"Chl-a (ug/L)": {"parameter": "chl_a", "unit": "ug/L"}, ...}     columns -> parameters, or
  "long": {"parameter": "Parametru", "value": "Valoare", "unit": "UM",
           "parameters": {"Clorofila a": "chl_a", "Fosfor total": "total_p"}}
}
Coordinates must be WGS84 (EPSG:4326). Values below a detection limit ("<0,5")
are imported at half the limit and flagged "suspect".
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lakewatch_data import geo  # noqa: E402
from lakewatch_data.tables import RAW_DIR, read_rows, replace_rows  # noqa: E402

ORGANISER_DIR = RAW_DIR / "organiser"
ID_PREFIX = "org-"

# Canonical unit per parameter, and how to convert other spellings into it.
CANONICAL = {
    "chl_a": "ug/L", "phycocyanin": "ug/L", "total_p": "mg/L", "po4": "mg/L", "total_n": "mg/L",
    "nitrate": "mg/L", "nitrite": "mg/L", "ammonium": "mg/L", "turbidity": "NTU", "water_temp": "degC",
    "dissolved_oxygen": "mg/L", "ph": "1", "conductivity": "uS/cm", "secchi": "m", "tss": "mg/L",
    "pfas_sum": "ng/L",
}
UNIT_ALIASES = {
    "µg/l": "ug/L", "ug/l": "ug/L", "μg/l": "ug/L", "mg/m3": "ug/L", "mg/m^3": "ug/L", "mg m-3": "ug/L",
    "mg/l": "mg/L", "g/m3": "mg/L", "ng/l": "ng/L", "ntu": "NTU", "fnu": "NTU", "°c": "degC", "c": "degC",
    "degc": "degC", "us/cm": "uS/cm", "µs/cm": "uS/cm", "μs/cm": "uS/cm", "ms/cm": "mS/cm", "m": "m",
    "cm": "cm", "": "1", "-": "1", "1": "1", "ph": "1", "upH": "1",
}
FACTORS = {  # (from, to): factor
    ("ug/L", "mg/L"): 0.001, ("mg/L", "ug/L"): 1000.0, ("ng/L", "ug/L"): 0.001, ("ug/L", "ng/L"): 1000.0,
    ("mg/L", "ng/L"): 1e6, ("mS/cm", "uS/cm"): 1000.0, ("cm", "m"): 0.01,
}
NUMBER = re.compile(r"^\s*(<)?\s*(-?\d+(?:[.,]\d+)?(?:[eE][-+]?\d+)?)\s*$")


def normalise_unit(unit: str) -> str:
    u = (unit or "").strip()
    return UNIT_ALIASES.get(u.lower(), u)


def convert(value: float, unit: str, parameter: str) -> tuple[float, str]:
    target = CANONICAL.get(parameter)
    unit = normalise_unit(unit)
    if target is None or unit == target:
        return value, unit
    if (unit, target) in FACTORS:
        return value * FACTORS[(unit, target)], target
    raise ValueError(f"cannot convert {unit} to {target} for {parameter}")


def parse_value(text: str, decimal: str) -> tuple[float, bool] | None:
    """Returns (value, below_detection_limit) or None for an empty cell."""
    text = (text or "").strip()
    if text in ("", "-", "NA", "n/a", "nd", "N/A"):
        return None
    if decimal == ",":
        text = text.replace(".", "").replace(",", ".") if text.count(",") == 1 and "." in text else text.replace(",", ".")
    m = NUMBER.match(text)
    if not m:
        raise ValueError(f"not a number: {text!r}")
    value = float(m.group(2))
    below = bool(m.group(1))
    return (value / 2 if below else value), below


def parse_time(row: dict, spec: dict) -> datetime:
    text = row[spec["column"]].strip()
    fmt = spec.get("format", "%Y-%m-%d")
    if spec.get("time_column") and row.get(spec["time_column"], "").strip():
        text += " " + row[spec["time_column"]].strip()
        fmt += " " + spec.get("time_format", "%H:%M")
    elif "%H" not in fmt:
        text += " 12:00"  # date only: noon local time
        fmt += " %H:%M"
    t = datetime.strptime(text, fmt)
    if t.tzinfo is None:
        t = t.replace(tzinfo=ZoneInfo(spec.get("timezone", "UTC")))
    return t.astimezone(timezone.utc)


def location(row: dict, spec: dict) -> tuple[float, float, str | None]:
    if "station" in spec:
        name = row[spec["station"]].strip()
        if name not in spec["stations"]:
            raise ValueError(f"unknown station {name!r}; add it to location.stations")
        lon, lat = spec["stations"][name]
        return float(lon), float(lat), name
    lon = parse_value(row[spec["lon"]], spec.get("decimal", "."))
    lat = parse_value(row[spec["lat"]], spec.get("decimal", "."))
    if lon is None or lat is None:
        raise ValueError("missing coordinates")
    return lon[0], lat[0], None


def load(mapping_path: Path, lake_id: str, zones: list[dict]) -> tuple[list[dict], list[str]]:
    """Returns (rows, warnings)."""
    m = json.loads(mapping_path.read_text(encoding="utf-8"))
    csv_opts = m.get("csv", {})
    decimal = csv_opts.get("decimal", ".")
    data_path = mapping_path.parent / m["file"]
    dataset = re.sub(r"[^a-z0-9-]+", "-", m["dataset"].lower()).strip("-")
    rows, warnings = [], []
    seen: dict[str, int] = {}

    with data_path.open(encoding=csv_opts.get("encoding", "utf-8-sig"), newline="") as f:
        reader = csv.DictReader(f, delimiter=csv_opts.get("delimiter", ","))
        for line_no, rec in enumerate(reader, start=2):
            try:
                t = parse_time(rec, m["time"])
                lon, lat, station = location(rec, {**m["location"], "decimal": decimal})
            except (ValueError, KeyError) as e:
                warnings.append(f"line {line_no}: skipped ({e})")
                continue
            zone_id = next((z["id"] for z in zones if geo.point_in_polygon(lon, lat, z["geometry"]["coordinates"])), None)

            cells = []
            if "wide" in m:
                for col, p in m["wide"].items():
                    cells.append((p["parameter"], rec.get(col, ""), p.get("unit", "")))
            else:
                lg = m["long"]
                name = rec[lg["parameter"]].strip()
                if name not in lg["parameters"]:
                    warnings.append(f"line {line_no}: unknown parameter {name!r}, skipped")
                    continue
                cells.append((lg["parameters"][name], rec[lg["value"]], rec.get(lg.get("unit", ""), "")))

            for parameter, text, unit in cells:
                try:
                    parsed = parse_value(text, decimal)
                    if parsed is None:
                        continue
                    value, below = parsed
                    value, unit_out = convert(value, unit, parameter)
                except ValueError as e:
                    warnings.append(f"line {line_no} {parameter}: {e}")
                    continue
                key = f"{ID_PREFIX}{dataset}-{t.strftime('%Y%m%dT%H%M')}-{station or f'{lon:.4f}_{lat:.4f}'}-{parameter}"
                key = re.sub(r"[^A-Za-z0-9_.-]+", "-", key)
                seen[key] = seen.get(key, 0) + 1
                if seen[key] > 1:
                    key += f"-{seen[key]}"
                rows.append({
                    "id": key, "lake_id": lake_id, "zone_id": zone_id,
                    "source": "organiser", "source_ref": f"{m['dataset']} line {line_no}" + (f", station {station}" if station else ""),
                    "parameter": parameter, "value": round(value, 6), "unit": unit_out,
                    "observed_at": t.strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "quality": "suspect" if below else "ok", "cloud_pct": None,
                    "license": m["license"], "simulated": bool(m.get("simulated", False)),
                    "geometry": {"type": "Point", "coordinates": [round(lon, 6), round(lat, 6)]},
                })
            if zone_id is None:
                warnings.append(f"line {line_no}: point {lon:.5f},{lat:.5f} is outside the lake zones (kept, zone empty)")
    return rows, warnings


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", type=Path, help="parse one mapping and report, without writing")
    args = ap.parse_args()
    lake_id = read_rows("lake")[0]["id"]
    zones = read_rows("zone")

    if args.check:
        rows, warnings = load(args.check, lake_id, zones)
        for w in warnings:
            print("WARN", w)
        params = sorted({(r["parameter"], r["unit"]) for r in rows})
        print(f"{len(rows)} rows; parameters: {', '.join(f'{p} [{u}]' for p, u in params)}")
        for r in rows[:5]:
            print(" ", r["observed_at"], r["zone_id"], r["parameter"], r["value"], r["unit"], r["quality"])
        return

    mappings = sorted(ORGANISER_DIR.glob("*.mapping.json")) if ORGANISER_DIR.exists() else []
    all_rows, parts = [], {}
    for mp in mappings:
        rows, warnings = load(mp, lake_id, zones)
        for w in warnings:
            print(f"WARN {mp.name}: {w}")
        print(f"{mp.name}: {len(rows)} rows")
        all_rows += rows
        parts[mp.name] = len(rows)
    replace_rows("observation", all_rows, ID_PREFIX, meta_key="organiser", sort_key="observed_at",
                 meta_value={"script": "pipeline/import_organiser.py", "files": parts})
    if not mappings:
        print(f"No organiser data yet: put a CSV and its .mapping.json in {ORGANISER_DIR.relative_to(RAW_DIR.parents[1])}")


if __name__ == "__main__":
    main()
