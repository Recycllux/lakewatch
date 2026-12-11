"""Build the Lake Brateș geometry tables: lake, zone, sampling_point, node.

Input: data/raw/osm_lacul_brates.geojson, the real lake outline from
OpenStreetMap (way 12211362, ODbL). The five zones are demo boundaries drawn by
us on that outline, not official water-body units. Sampling points and buoy
positions match the live dashboard (index.html).

Run:  python pipeline/build_geometry.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lakewatch_data import geo  # noqa: E402
from lakewatch_data.tables import RAW_DIR, replace_rows, write_rows  # noqa: E402

LAKE_ID = "brates"
OSM_FILE = RAW_DIR / "osm_lacul_brates.geojson"

# Zone boxes in degrees (west, south, east, north), clipped to the lake outline.
# The lake spans about 28.040-28.101 E and 45.461-45.505 N.
NORTH_SPLIT = 45.4880   # north of this: Z1 and Z2
SOUTH_SPLIT = 45.4740   # south of this: Z4 and Z5
NE_SPLIT = 28.0750      # Z1 east of this, Z2 west
SOUTH_LON_SPLIT = 28.0700  # Z5 east of this, Z4 west
W, S, E, N = 28.0, 45.4, 28.2, 45.6  # outer bounds, wider than the lake

ZONES = [
    ("Z1", "North-east bay", "Golful de nord-est", (NE_SPLIT, NORTH_SPLIT, E, N),
     "Shallow north-east bay next to the agricultural drainage canal; where the A-17 bloom starts."),
    ("Z2", "North-west", "Nord-vest", (W, NORTH_SPLIT, NE_SPLIT, N),
     "Northern open water towards the city of Galați."),
    ("Z3", "Centre", "Centru", (W, SOUTH_SPLIT, E, NORTH_SPLIT),
     "Open water in the middle of the lake; the reference for normal conditions."),
    ("Z4", "South-west shore", "Malul de sud-vest", (W, S, SOUTH_LON_SPLIT, SOUTH_SPLIT),
     "South-west littoral, where rain run-off raises turbidity."),
    ("Z5", "South-east", "Sud-est", (SOUTH_LON_SPLIT, S, E, SOUTH_SPLIT),
     "South-east basin along the southern dyke."),
]

SAMPLING_POINTS = [
    ("S1", 28.0805, 45.4965, "North-east bay", "Golful de nord-est",
     "Closest to the drainage canal inflow; first to sample when Z1 turns red."),
    ("S2", 28.0510, 45.4820, "West littoral", "Litoralul vestic",
     "West shore control point for micropollutants."),
    ("S3", 28.0635, 45.4705, "South", "Sud",
     "Southern baseline sample."),
]

NODES = [  # id, lon, lat, status
    ("PN-01", 28.0565, 45.4738, "moored"),
    ("PN-02", 28.0762, 45.4952, "moored"),
    ("PN-03", 28.0685, 45.4785, "moored"),
]


def zone_of(lon: float, lat: float, zones: list[dict]) -> str:
    hits = [z["id"] for z in zones if geo.point_in_polygon(lon, lat, z["geometry"]["coordinates"])]
    if len(hits) != 1:
        raise ValueError(f"point {lon},{lat} is in {len(hits)} zones")
    return hits[0]


def build() -> dict[str, list[dict]]:
    osm = json.loads(OSM_FILE.read_text(encoding="utf-8"))
    feature = osm["features"][0]
    outline = feature["geometry"]["coordinates"]
    meta = osm["metadata"]

    lake = {
        "id": LAKE_ID,
        "name": "Lacul Brateș",
        "country": "RO",
        "region": "Galați",
        "area_km2": round(geo.polygon_area_km2(outline), 2),
        "geometry_source": meta["source"],
        "geometry_license": meta["license"],
        "geometry": {"type": "Polygon", "coordinates": outline},
    }

    zones = []
    for code, name_en, name_ro, box, desc in ZONES:
        ring = geo.clip_ring_to_box(outline[0], *box)
        zones.append({
            "id": f"{LAKE_ID}-{code.lower()}",
            "lake_id": LAKE_ID,
            "code": code,
            "name_en": name_en,
            "name_ro": name_ro,
            "description": desc + " Demo boundary, not an official water-body unit.",
            "area_km2": round(geo.ring_area_km2(ring), 2),
            "geometry": {"type": "Polygon", "coordinates": [ring]},
        })

    points = []
    for code, lon, lat, name_en, name_ro, note in SAMPLING_POINTS:
        points.append({
            "id": f"{LAKE_ID}-{code.lower()}",
            "lake_id": LAKE_ID,
            "zone_id": zone_of(lon, lat, zones),
            "code": code,
            "name_en": name_en,
            "name_ro": name_ro,
            "note": note,
            "geometry": {"type": "Point", "coordinates": [lon, lat]},
        })

    nodes = []
    for node_id, lon, lat, status in NODES:
        nodes.append({
            "id": node_id,
            "lake_id": LAKE_ID,
            "zone_id": zone_of(lon, lat, zones),
            "kind": "buoy",
            "status": status,
            "installed_at": "2026-05-01T08:00:00Z",
            "simulated": True,
            "geometry": {"type": "Point", "coordinates": [lon, lat]},
        })

    return {"lake": [lake], "zone": zones, "sampling_point": points, "node": nodes}


def main() -> None:
    tables = build()
    for name, rows in tables.items():
        # lake and zone also hold other lakes (pipeline/onboard_zaghen.py): replace only Brateș rows
        path = replace_rows(name, rows, LAKE_ID) if name in ("lake", "zone") else write_rows(name, rows)
        print(f"{path.relative_to(path.parents[2])}: {len(rows)} rows")
    lake = tables["lake"][0]
    total = sum(z["area_km2"] for z in tables["zone"])
    print(f"lake area {lake['area_km2']} km2, zones sum {total:.2f} km2")


if __name__ == "__main__":
    main()
