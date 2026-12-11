"""Check every file in data/tables/ against its schema and the foreign keys.

Run:  python pipeline/validate_data.py
Needs the jsonschema package (pip install -r requirements.txt).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lakewatch_data import geo  # noqa: E402
from lakewatch_data.model import TABLES  # noqa: E402
from lakewatch_data.tables import SCHEMA_DIR, read_rows, table_path  # noqa: E402


def problems() -> list[str]:
    from jsonschema import Draft202012Validator

    errors: list[str] = []
    rows = {}
    for t in TABLES:
        path = table_path(t.name)
        if not path.exists():
            errors.append(f"{t.name}: missing {path.name}")
            continue
        schema = json.loads((SCHEMA_DIR / f"{t.name}.schema.json").read_text(encoding="utf-8"))
        doc = json.loads(path.read_text(encoding="utf-8"))
        for e in sorted(Draft202012Validator(schema).iter_errors(doc), key=lambda e: list(e.path))[:5]:
            errors.append(f"{t.name}: {'/'.join(map(str, e.path))}: {e.message[:200]}")
        rows[t.name] = read_rows(t.name)
        ids = [r[t.primary_key] for r in rows[t.name]]
        if len(ids) != len(set(ids)):
            errors.append(f"{t.name}: duplicate ids")

    for t in TABLES:
        for c in t.columns:
            if not c.references or t.name not in rows:
                continue
            rt, rc = c.references.split(".")
            known = {r[rc] for r in rows.get(rt, [])}
            for r in rows[t.name]:
                if r.get(c.name) is not None and r[c.name] not in known:
                    errors.append(f"{t.name} {r['id']}: {c.name}={r[c.name]} not in {rt}")

    for ev in rows.get("case_evidence", []):
        if ev["ref_id"] not in {r["id"] for r in rows.get(ev["ref_table"], [])}:
            errors.append(f"case_evidence {ev['id']}: {ev['ref_table']} {ev['ref_id']} not found")

    zones = {z["id"]: z for z in rows.get("zone", [])}
    for name in ("sampling_point", "node"):
        for r in rows.get(name, []):
            lon, lat = r["geometry"]["coordinates"][:2]
            z = zones.get(r["zone_id"])
            if z and not geo.point_in_polygon(lon, lat, z["geometry"]["coordinates"]):
                errors.append(f"{name} {r['id']}: not inside zone {r['zone_id']}")
    return errors


def main() -> int:
    errs = problems()
    for e in errs:
        print("ERROR", e)
    print("OK, all tables valid" if not errs else f"{len(errs)} problem(s)")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
