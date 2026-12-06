"""Import the ProCleanLakes hackathon database (Excel) for Lake Brateș.

The organisers' workbook "Database PCL_HackatonVersion.xlsx" collects published
studies and unpublished monitoring for the six ProCleanLakes sites. This script
reads the Brateș water sheet ("Brates - physicochemical", WATER block) and
writes observation rows with source "organiser".

How the sheet is read:
- one row = one sample; each filled parameter cell = one observation
- date from Sampling Day / Month / Year; a missing day becomes the 15th and a
  missing month becomes 1 July, and those rows are flagged "suspect"
- "<LOQ" (below the limit of quantification) has no number and is skipped
- decimal commas ("0,05") are accepted
- sample point: only "middle of the lake" can be placed (centre zone, approximate);
  "Costi village" and "lake dam" have no coordinates in the file, so zone and
  geometry stay empty until the organisers give positions
- the SEDIMENT block and the biological sheet are not imported (not water-column
  values we compare against the satellite)

Rows whose author is "Confidential data - unpublished" NEVER go to data/tables/,
because data/tables/ is published on GitHub Pages. The organisers (Alexandru,
Dec 2026) allowed using them in the demo on condition they are not made public,
so they are written to data/private/pcl_confidential.json (git-ignored) and
shown only in the Manager and Researcher views of a local copy (see
pipeline/build_private.py). --skip-confidential leaves them out entirely.

The workbook itself is not committed: keep it in data/private/ (git-ignored).

Run:  python pipeline/import_pcl_database.py data/private/Database_PCL_HackatonVersion.xlsx
Needs: openpyxl (in requirements-ingest.txt)
"""
from __future__ import annotations

import argparse
import re
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from import_organiser import convert, parse_value  # noqa: E402
from lakewatch_data.tables import read_rows, replace_rows  # noqa: E402

SHEET = "Brates - physicochemical"
ID_PREFIX = "pcl-"
LICENSE_PUBLIC = "ProCleanLakes hackathon database (organisers, 2026); original: {ref}"
CONFIDENTIAL = "confidential"
CENTRE = [28.069, 45.481]  # "middle of the lake", approximate

# column header (normalised) -> (parameter, unit in the sheet)
COLUMNS = {
    "water temperature (°c)": ("water_temp", "degC"),
    "ph": ("ph", "1"),
    "conductivity (µs/cm)": ("conductivity", "uS/cm"),
    "transparency (cm)": ("secchi", "cm"),
    "alkalinity (mg/l)": ("alkalinity", "mg/L"),
    "suspended solids (mg/l)": ("tss", "mg/L"),
    "total disolved solids (tds) (mg/l)": ("tds", "mg/L"),
    "dissolved oxygen (do) (mg/l)": ("dissolved_oxygen", "mg/L"),
    "oxygen saturation level (%)": ("oxygen_saturation", "%"),
    "biochemical oxygen demand (bod) (mg/l)": ("bod", "mg/L"),
    "chemical oxygen demand (cod) (mg/l)": ("cod", "mg/L"),
    "water hardness (mg/l)": ("hardness", "mg/L"),
    "turbidity (ftu)": ("turbidity", "FNU"),
    "oxydability (mg/l)": ("oxidability", "mg/L"),
    "dissolved co2 (mg/l)": ("co2", "mg/L"),
    "cl- (mg/l)": ("chloride", "mg/L"),
    "hco3 (mg/l)": ("bicarbonate", "mg/L"),
    "total nitrogen (mg/l)": ("total_n", "mg/L"),
    "n-no2 (mg/l)": ("nitrite_n", "mg/L"),
    "no2 (mg/l)": ("nitrite", "mg/L"),
    "n-no3 (mg/l)": ("nitrate_n", "mg/L"),
    "no3 (mg/l)": ("nitrate", "mg/L"),
    "total phosphorus (mg/l)": ("total_p", "mg/L"),
    "p-po4 (mg/l)": ("phosphate_p", "mg/L"),
    "po4 (mg/l)": ("po4", "mg/L"),
    "so4 (mg/l)": ("sulphate", "mg/L"),
    "n-nh4 (mg/l)": ("ammonium_n", "mg/L"),
    "nh4 (mg/l)": ("ammonium", "mg/L"),
    "total organic carbon (toc) (mg/l)": ("toc", "mg/L"),
    "ca (mg/l)": ("calcium", "mg/L"),
    "mg (mg/l)": ("magnesium", "mg/L"),
    "fe (mg/l)": ("iron", "mg/L"),
    "mn (mg/l)": ("manganese", "mg/L"),
    "cr (µg/l)": ("chromium", "ug/L"),
    "cu (µg/l)": ("copper", "ug/L"),
    "ni (µg/l)": ("nickel", "ug/L"),
    "zn (µg/l)": ("zinc", "ug/L"),
    "as (µg/l)": ("arsenic", "ug/L"),
    "al (µg/l)": ("aluminium", "ug/L"),
    "phenol (mg/l)": ("phenol", "mg/L"),
    "ana detergents (mg/l)": ("anionic_detergents", "mg/L"),
}
MONTHS = {m: i for i, m in enumerate(
    ("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"), start=1)}


def norm(header) -> str:
    return re.sub(r"\s+", " ", str(header or "")).strip().lower()


def sample_date(day, month, year) -> tuple[datetime, bool] | None:
    """Returns (time at noon UTC, exact) or None when there is no year."""
    if not isinstance(year, (int, float)):
        return None
    exact = True
    if isinstance(month, (int, float)):
        m = int(month)
    elif isinstance(month, str) and month.strip()[:3].lower() in MONTHS:
        m = MONTHS[month.strip()[:3].lower()]
    else:
        m, exact = 7, False
    if isinstance(day, (int, float)) and 1 <= int(day) <= 31:
        d = int(day)
    else:
        d, exact = 15, False
    return datetime(int(year), m, d, 12, tzinfo=timezone.utc), exact


def reference(author: str) -> str:
    author = re.sub(r"\s+", " ", author or "").strip()
    return author if len(author) <= 160 else author[:157] + "..."


def load(path: Path, include_confidential: bool, lake_id: str = "brates") -> tuple[list[dict], Counter]:
    import openpyxl

    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    ws = next(s for s in wb.worksheets if s.title.strip() == SHEET)
    rows = list(ws.iter_rows(values_only=True))
    header = [norm(h) for h in rows[1]]
    col = {name: header.index(name) for name in header if name}
    stats: Counter = Counter()
    out = []

    for r in rows[2:]:
        if r[0] and isinstance(r[0], str) and r[0].strip().upper() == "SEDIMENT":
            break
        author = str(r[col["author/year/title"]] or "")
        if not author.strip():
            stats["no author or date"] += 1
            continue
        confidential = "confidential" in author.lower()
        if confidential and not include_confidential:
            stats["confidential, skipped"] += 1
            continue
        when = sample_date(r[col["sampling day"]], r[col["sampling month"]], r[col["sampling year"]])
        if when is None:
            stats["no year, skipped"] += 1
            continue
        t, exact = when
        point = str(r[col["sample point"]] or "").strip()
        depth = r[col["sample depth (m)"]]
        geom = {"type": "Point", "coordinates": CENTRE} if point.lower() == "middle of the lake" else None
        zone = f"{lake_id}-z3" if geom else None
        src = f"{SHEET}, row {r[0]}" + (f", {point}" if point else "") + (f", depth {depth} m" if depth is not None else "")
        lic = "ProCleanLakes hackathon database (organisers, 2026); confidential, unpublished" if confidential \
            else LICENSE_PUBLIC.format(ref=reference(author))
        slug = re.sub(r"[^a-z0-9]+", "-", point.lower()).strip("-") or "lake"

        for name, (parameter, unit) in COLUMNS.items():
            if name not in col:
                continue
            cell = r[col[name]]
            if cell is None or (isinstance(cell, str) and not cell.strip()):
                continue
            if isinstance(cell, str) and "loq" in cell.lower():
                stats["below LOQ, skipped"] += 1
                continue
            try:
                parsed = (float(cell), False) if isinstance(cell, (int, float)) else parse_value(str(cell), ",")
                if parsed is None:
                    continue
                value, below = parsed
                value, unit_out = convert(value, unit, parameter)
            except ValueError:
                stats["unreadable value"] += 1
                continue
            out.append({
                "id": f"{ID_PREFIX}{t.strftime('%Y%m%d')}-r{r[0]}-{slug}-{parameter}",
                "lake_id": lake_id, "zone_id": zone,
                "source": "organiser", "source_ref": src,
                "parameter": parameter, "value": round(value, 6), "unit": unit_out,
                "observed_at": t.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "quality": "ok" if exact and not below else "suspect", "cloud_pct": None,
                "license": lic, "simulated": False, "geometry": geom,
            })
            stats["values imported"] += 1
        stats["samples imported"] += 1
    return out, stats


PRIVATE_OUT = Path(__file__).resolve().parents[1] / "data" / "private" / "pcl_confidential.json"


def is_confidential(row: dict) -> bool:
    return CONFIDENTIAL in row["license"].lower()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("xlsx", type=Path)
    ap.add_argument("--skip-confidential", action="store_true",
                    help="do not write the confidential rows to data/private/ either")
    ap.add_argument("--private-out", type=Path, default=PRIVATE_OUT, help=argparse.SUPPRESS)
    args = ap.parse_args()
    every, stats = load(args.xlsx, not args.skip_confidential, "brates")
    rows = [r for r in every if not is_confidential(r)]       # public: data/tables/ (GitHub Pages)
    secret = [r for r in every if is_confidential(r)]         # private: data/private/ only
    if not args.skip_confidential:
        write_private(secret, args.private_out, args.xlsx.name)
        print(f"{len(secret)} confidential rows -> {args.private_out} (git-ignored, never published)")
    years = sorted({r["observed_at"][:4] for r in rows})
    replace_rows("observation", rows, ID_PREFIX, meta_key="pcl_database", sort_key="observed_at", meta_value={
        "script": "pipeline/import_pcl_database.py", "file": args.xlsx.name, "sheet": SHEET,
        "confidential_included": False, "years": f"{years[0]}-{years[-1]}" if years else "",
    })
    for k, v in stats.items():
        print(f"{k}: {v}")
    print(f"{len(rows)} observation rows, years {', '.join(years)}")


def write_private(rows: list[dict], out: Path, source_file: str) -> None:
    import json

    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({
        "note": "CONFIDENTIAL - ProCleanLakes unpublished monitoring. Use in the demo only; never publish or commit.",
        "file": source_file, "sheet": SHEET, "rows": sorted(rows, key=lambda r: (r["observed_at"], r["id"])),
    }, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
