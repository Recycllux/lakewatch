"""Generate JSON Schemas, the PostgreSQL draft and the data model page from model.py.

Run:  python pipeline/build_schemas.py
Outputs: data/schema/<table>.schema.json, docs/sql/schema.sql, docs/data-model.md
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lakewatch_data.model import TABLES, Column, Table  # noqa: E402
from lakewatch_data.tables import ROOT, SCHEMA_DIR  # noqa: E402

JSON_TYPES = {
    "text": {"type": "string"},
    "int": {"type": "integer"},
    "float": {"type": "number"},
    "bool": {"type": "boolean"},
    "timestamp": {"type": "string", "pattern": r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z$"},
    "date": {"type": "string", "pattern": r"^\d{4}-\d{2}-\d{2}$"},
    "json": {},
}

POSITION = {"type": "array", "items": {"type": "number"}, "minItems": 2, "maxItems": 3}
GEOMETRY = {
    "Point": {"type": "object", "required": ["type", "coordinates"],
              "properties": {"type": {"const": "Point"}, "coordinates": POSITION}},
    "Polygon": {"type": "object", "required": ["type", "coordinates"],
                "properties": {"type": {"const": "Polygon"},
                               "coordinates": {"type": "array", "minItems": 1,
                                               "items": {"type": "array", "minItems": 4, "items": POSITION}}}},
}


def column_schema(col: Column) -> dict:
    s = dict(JSON_TYPES[col.type])
    if col.enum:
        s["enum"] = list(col.enum)
    if col.nullable and col.type != "json":
        s["type"] = [s["type"], "null"]
        if "enum" in s:
            s["enum"] = s["enum"] + [None]
    s["description"] = col.description
    return s


def row_schema(table: Table, skip_pk: bool) -> dict:
    cols = [c for c in table.columns if not (skip_pk and c.name == table.primary_key)]
    return {
        "type": "object",
        "additionalProperties": False,
        "required": [c.name for c in cols],
        "properties": {c.name: column_schema(c) for c in cols},
    }


def table_schema(table: Table) -> dict:
    base = {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "$id": f"https://recycllux.github.io/lakewatch/data/schema/{table.name}.schema.json",
        "title": table.name,
        "description": table.description,
    }
    head = {"$schema": {"type": "string"}, "table": {"const": table.name}, "meta": {"type": "object"}}
    if table.spatial:
        geom = GEOMETRY[table.geometry]
        if table.geometry_nullable:
            geom = {"oneOf": [geom, {"type": "null"}]}
        feature = {
            "type": "object",
            "required": ["type", "id", "properties", "geometry"],
            "additionalProperties": False,
            "properties": {
                "type": {"const": "Feature"},
                "id": {"type": "string", "description": "Primary key."},
                "properties": row_schema(table, skip_pk=True),
                "geometry": geom,
            },
        }
        return {**base, "type": "object", "required": ["type", "table", "features"],
                "additionalProperties": False,
                "properties": {"type": {"const": "FeatureCollection"}, **head,
                               "features": {"type": "array", "items": feature}}}
    return {**base, "type": "object", "required": ["table", "rows"], "additionalProperties": False,
            "properties": {**head, "rows": {"type": "array", "items": row_schema(table, skip_pk=False)}}}


def q(name: str) -> str:
    return f'"{name}"' if name in {"case", "user", "order"} else name


def sql() -> str:
    out = [
        "-- PostgreSQL 16 + PostGIS draft for after the hackathon (plan step 29).",
        "-- Generated from pipeline/lakewatch_data/model.py; do not edit by hand.",
        "-- Each table matches one file in data/tables/.",
        "",
        "CREATE EXTENSION IF NOT EXISTS postgis;",
        "",
    ]
    for t in TABLES:
        items = [f"  {c.name} {c.sql}" for c in t.columns]
        if t.spatial:
            null = "" if t.geometry_nullable else " NOT NULL"
            items.append(f"  geom geometry({t.geometry}, 4326){null}")
        for c in t.columns:
            if c.references:
                rt, rc = c.references.split(".")
                items.append(f"  FOREIGN KEY ({c.name}) REFERENCES {q(rt)} ({rc})")
            if c.enum:
                vals = ", ".join(f"'{v}'" for v in c.enum)
                items.append(f"  CHECK ({c.name} IN ({vals}))")
        out.append(f"-- {t.description}")
        out.append(f"CREATE TABLE {q(t.name)} (\n" + ",\n".join(items) + "\n);")
        if t.spatial:
            out.append(f"CREATE INDEX ON {q(t.name)} USING gist (geom);")
        out.append("")
    return "\n".join(out)


def markdown() -> str:
    out = [
        "# LakeWatch data model",
        "",
        "Generated from `pipeline/lakewatch_data/model.py` by `python pipeline/build_schemas.py`. Do not edit by hand.",
        "",
        "For the hackathon demo every table is one file in `data/tables/`. After the hackathon the same",
        "tables move to PostgreSQL + PostGIS (draft in [`docs/sql/schema.sql`](sql/schema.sql)).",
        "",
        "- A table with a geometry column is a GeoJSON FeatureCollection: `feature.id` is the primary key,",
        "  `feature.properties` holds the other columns and `feature.geometry` becomes the PostGIS `geom` column.",
        "- Any other table is `{\"table\": name, \"rows\": [...]}`.",
        "- Times are ISO 8601 UTC with a trailing `Z`. Coordinates are WGS84 (EPSG:4326), `[lon, lat]`.",
        "- `simulated: true` marks every value generated for the demo.",
        "",
    ]
    for t in TABLES:
        out.append(f"## `{t.name}`  ({t.filename})")
        out.append("")
        out.append(t.description)
        out.append("")
        out.append("| Column | Type | Null | Description |")
        out.append("|---|---|---|---|")
        for c in t.columns:
            desc = c.description
            if c.enum:
                desc += " One of: " + ", ".join(f"`{v}`" for v in c.enum) + "."
            if c.references:
                desc += f" → `{c.references}`"
            out.append(f"| `{c.name}` | {c.type} | {'yes' if c.nullable else ''} | {desc} |")
        if t.spatial:
            out.append(f"| geometry | {t.geometry} | {'yes' if t.geometry_nullable else ''} | WGS84 geometry. |")
        out.append("")
    return "\n".join(out)


def outputs() -> dict[Path, str]:
    files = {SCHEMA_DIR / f"{t.name}.schema.json": json.dumps(table_schema(t), ensure_ascii=False, indent=2) + "\n"
             for t in TABLES}
    files[ROOT / "docs" / "sql" / "schema.sql"] = sql()
    files[ROOT / "docs" / "data-model.md"] = markdown()
    return files


def main() -> None:
    for path, text in outputs().items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8", newline="\n")
        print(path.relative_to(ROOT))


if __name__ == "__main__":
    main()
