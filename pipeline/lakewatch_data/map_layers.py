"""Two map layers for Lake Brateș: pollution sources and citizen reports checked against Sentinel-2.

Pollution sources
  What feeds nutrients or dirt into the lake, from published descriptions of the lake. The places are
  approximate (drawn on the shore that the source describes, not surveyed outlets), and every source says so
  and links where it comes from. The zone a source affects is the zone nearest to it, worked out from the zone
  polygons; a lake-wide source affects every zone.

Citizen reports, checked by the satellite
  A report says what someone saw, where (a zone) and when. The check looks for the clear Sentinel-2 pass of
  that zone nearest to the report, at most CHECK_DAYS days before or after:
    confirmed     the satellite score of that pass is 2 or more (amber or red)
    not_seen      a clear pass, but the zone looks normal
    no_image      no clear pass within CHECK_DAYS days (clouds)
    pending       no clear pass yet, and the next one could still come
    cannot_see    dead fish, smell and other things a satellite cannot see; the zone level is still shown
  The browser applies the same rule to the reports kept on that computer (window.LAKEWATCH_DATA.reports_map).
"""
from __future__ import annotations

import math
from datetime import date

CHECK_DAYS = 5
AMBER, RED = 2.0, 3.5
VISIBLE = ("green_water", "scum")

# lon, lat; "zones": None = the nearest zone, "all" = lake-wide
SOURCES = [
    {"id": "src-ghimia", "kind": "inflow", "lonlat": [28.1000, 45.5040], "zones": None,
     "ref": "https://www.limnology.ro/water2012/Proceedings/029.pdf",
     "ref_title": "Water resources and wetlands, 2012: Brateș is connected with the Prut by the valley of the Ghimia brook"},
    {"id": "src-farmland", "kind": "agriculture", "lonlat": [28.0560, 45.5070], "zones": None,
     "ref": "https://financiarul.ro/actuale/lacul-brates-o-importanta-baza-de-pescuit-din-judetul-galati/",
     "ref_title": "Financiarul: works in 1947-1949 turned part of the lake into arable land"},
    {"id": "src-fishery", "kind": "fishery", "lonlat": [28.0700, 45.4830], "zones": "all",
     "ref": "https://financiarul.ro/actuale/lacul-brates-o-importanta-baza-de-pescuit-din-judetul-galati/",
     "ref_title": "Financiarul: the lake is leased for fish farming and restocked with fingerlings"},
    {"id": "src-city", "kind": "urban", "lonlat": [28.0600, 45.4605], "zones": None,
     "ref": "https://pmc.ncbi.nlm.nih.gov/articles/PMC3415155/",
     "ref_title": "Galați wastewater study: sewage stations with only mechanical separation"},
]

# clearly labelled examples for the demo (not in the citizen_report table, which stays empty)
SAMPLE_REPORTS = [
    {"id": "ex-1", "zone": "Z1", "reported_at": "2026-08-21T15:30:00Z", "kind": "green_water"},
    {"id": "ex-2", "zone": "Z2", "reported_at": "2026-10-03T07:10:00Z", "kind": "scum"},
    {"id": "ex-3", "zone": "Z3", "reported_at": "2026-07-12T16:00:00Z", "kind": "green_water"},
    {"id": "ex-4", "zone": "Z4", "reported_at": "2026-08-15T06:45:00Z", "kind": "dead_fish"},
    {"id": "ex-5", "zone": "Z5", "reported_at": "2026-01-24T11:00:00Z", "kind": "green_water"},
    {"id": "ex-6", "zone": "Z3", "reported_at": "2026-12-04T10:20:00Z", "kind": "smell"},
]


def _dist_point_segment(p, a, b) -> float:
    k = math.cos(math.radians(p[1]))  # degrees of longitude are shorter
    px, py, ax, ay, bx, by = p[0] * k, p[1], a[0] * k, a[1], b[0] * k, b[1]
    dx, dy = bx - ax, by - ay
    t = 0.0 if dx == dy == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def _rings(geom: dict) -> list:
    if geom["type"] == "Polygon":
        return geom["coordinates"]
    return [r for poly in geom["coordinates"] for r in poly]


def _inside(p, ring) -> bool:
    x, y, inside = p[0], p[1], False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            inside = not inside
    return inside


def distance_m(p, geom: dict) -> float:
    rings = _rings(geom)
    if _inside(p, [tuple(c[:2]) for c in rings[0]]):
        return 0.0
    d = min(_dist_point_segment(p, a[:2], b[:2]) for r in rings for a, b in zip(r, r[1:]))
    return d * 111_320


def nearest_zone(p, zones: list[dict]) -> tuple[str, float]:
    best = min(zones, key=lambda z: distance_m(p, z["geometry"]))
    return best["code"], round(distance_m(p, best["geometry"]))


def centroid(geom: dict) -> list[float]:
    """[lat, lon] of the largest ring's area centroid"""
    ring = max(_rings(geom), key=len)
    a = cx = cy = 0.0
    for (x1, y1), (x2, y2) in zip([tuple(c[:2]) for c in ring], [tuple(c[:2]) for c in ring[1:] + ring[:1]]):
        f = x1 * y2 - x2 * y1
        a += f; cx += (x1 + x2) * f; cy += (y1 + y2) * f
    return [round(cy / (3 * a), 5), round(cx / (3 * a), 5)]


def sources(zones: list[dict]) -> list[dict]:
    """zones: [{"code", "geometry"}] of the lake"""
    out = []
    for s in SOURCES:
        if s["zones"] == "all":
            affects, dist = [z["code"] for z in zones], None
        else:
            code, dist = nearest_zone(s["lonlat"], zones)
            affects = [code]
        out.append({"id": s["id"], "kind": s["kind"], "lonlat": s["lonlat"], "affects": affects, "distance_m": dist,
                    "approximate": True, "ref": s["ref"], "ref_title": s["ref_title"]})
    return out


def sat_passes(status_rows: list[dict], zone_ids: list[str]) -> dict[str, list]:
    """{zone_id: [[satellite_day, satellite_score], ...]} of the clear passes, by day"""
    out: dict[str, dict] = {z: {} for z in zone_ids}
    for r in status_rows:
        if r["zone_id"] in out and r.get("satellite_day") and r.get("satellite_score") is not None:
            out[r["zone_id"]][r["satellite_day"]] = r["satellite_score"]
    return {z: [[d, s] for d, s in sorted(v.items())] for z, v in out.items()}


def level_of(score: float) -> str:
    return "red" if score >= RED else "yellow" if score >= AMBER else "green"


def check(passes: list, kind: str, day: str, last_day: str) -> dict:
    """passes: [[day, score], ...] of one zone; day: the local date of the report"""
    d0 = date.fromisoformat(day)
    near = [(abs((date.fromisoformat(d) - d0).days), d > day, d, s) for d, s in passes
            if abs((date.fromisoformat(d) - d0).days) <= CHECK_DAYS]
    if not near:
        waiting = (date.fromisoformat(last_day) - d0).days < CHECK_DAYS
        return {"result": "pending" if waiting else "no_image", "pass_day": None, "score": None, "level": None}
    _, _, d, s = min(near)
    lv = level_of(s)
    if kind not in VISIBLE:
        res = "cannot_see"
    else:
        res = "confirmed" if lv != "green" else "not_seen"
    return {"result": res, "pass_day": d, "score": round(s, 2), "level": lv}
