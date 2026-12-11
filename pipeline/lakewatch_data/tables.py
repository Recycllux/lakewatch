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


def read_meta(name: str) -> dict | None:
    path = table_path(name)
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8")).get("meta")


def replace_rows(name: str, rows: list[dict], id_prefix: str, meta_key: str | None = None,
                 meta_value: dict | None = None, sort_key: str | None = None) -> Path:
    """Replace only the rows whose id starts with id_prefix, keep everything else.

    Several scripts write into one table (observation gets Sentinel-2, weather,
    organiser data and the demo scenario), each owning its own id prefix.
    meta_key/meta_value record where that part came from in the file's meta.
    """
    for r in rows:
        if not r["id"].startswith(id_prefix):
            raise ValueError(f"{name}: id {r['id']} does not start with {id_prefix}")
    path = table_path(name)
    old = read_rows(name) if path.exists() else []
    merged = [r for r in old if not r["id"].startswith(id_prefix)] + rows
    if sort_key:
        merged.sort(key=lambda r: (r[sort_key], r["id"]))
    meta = dict(read_meta(name) or {})
    meta.pop("generated_by", None)
    meta.pop("note", None)
    if meta_key:
        meta.setdefault("parts", {})[meta_key] = meta_value or {}
        meta["parts"] = dict(sorted(meta["parts"].items()))
    return write_rows(name, merged, meta=meta or None)
