"""Read and write the JSON table files in data/tables/."""
from __future__ import annotations

import json
from pathlib import Path

from .model import TABLE_BY_NAME, Table

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
TABLES_DIR = DATA / "tables"
SCHEMA_DIR = DATA / "schema"
RAW_DIR = DATA / "raw"


def table_path(name: str) -> Path:
    return TABLES_DIR / TABLE_BY_NAME[name].filename


def _dump(obj: dict, path: Path) -> None:
    """Write the header readable and each row on its own line, so diffs stay small."""
    path.parent.mkdir(parents=True, exist_ok=True)
    key = "features" if "features" in obj else "rows"
    lines = ["{"]
    for k, v in obj.items():
        if k != key:
            lines.append(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)},")
    items = [json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in obj[key]]
    if items:
        lines.append(f"  {json.dumps(key)}: [")
        lines.append(",\n".join("    " + i for i in items))
        lines.append("  ]")
    else:
        lines.append(f"  {json.dumps(key)}: []")
    lines.append("}")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")


def write_rows(name: str, rows: list[dict], meta: dict | None = None) -> Path:
    """Write rows as dicts. For spatial tables each row carries 'geometry'."""
    table = TABLE_BY_NAME[name]
    path = table_path(name)
    head = {"$schema": f"../schema/{name}.schema.json", "table": name}
    if meta:
        head["meta"] = meta
    if table.spatial:
        features = []
        for row in rows:
            row = dict(row)
            geom = row.pop("geometry", None)
            pk = row.pop(table.primary_key)
            features.append({"type": "Feature", "id": pk, "properties": row, "geometry": geom})
        obj = {"type": "FeatureCollection", **head, "features": features}
    else:
        obj = {**head, "rows": rows}
    _dump(obj, path)
    return path


def read_rows(name: str) -> list[dict]:
    """Return rows as flat dicts (spatial tables get id and geometry keys)."""
    table: Table = TABLE_BY_NAME[name]
    obj = json.loads(table_path(name).read_text(encoding="utf-8"))
    if not table.spatial:
        return obj["rows"]
    return [{table.primary_key: f["id"], **f["properties"], "geometry": f["geometry"]}
            for f in obj["features"]]
