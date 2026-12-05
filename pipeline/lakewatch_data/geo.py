"""Small geometry helpers, enough for one lake (no GDAL or Shapely needed)."""
from __future__ import annotations

import math

Ring = list[list[float]]  # [[lon, lat], ...], closed


def _local_xy(lon: float, lat: float, lat0: float) -> tuple[float, float]:
    """Equirectangular metres around lat0. Error well under 1 % at lake scale."""
    r = 6371008.8
    return (math.radians(lon) * r * math.cos(math.radians(lat0)), math.radians(lat) * r)


def ring_area_km2(ring: Ring) -> float:
    lat0 = sum(p[1] for p in ring) / len(ring)
    pts = [_local_xy(x, y, lat0) for x, y in ring]
    s = 0.0
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        s += x1 * y2 - x2 * y1
    return abs(s) / 2 / 1e6


def polygon_area_km2(coords: list[Ring]) -> float:
    outer, *holes = coords
    return ring_area_km2(outer) - sum(ring_area_km2(h) for h in holes)


def point_in_ring(lon: float, lat: float, ring: Ring) -> bool:
    inside = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > lat) != (y2 > lat):
            x = x1 + (lat - y1) * (x2 - x1) / (y2 - y1)
            if x > lon:
                inside = not inside
    return inside


def point_in_polygon(lon: float, lat: float, coords: list[Ring]) -> bool:
    outer, *holes = coords
    return point_in_ring(lon, lat, outer) and not any(point_in_ring(lon, lat, h) for h in holes)


def clip_ring_to_box(ring: Ring, west: float, south: float, east: float, north: float) -> Ring:
    """Sutherland-Hodgman clip of a ring against an axis-aligned box."""
    def clip(pts, inside, cross):
        out = []
        for i, cur in enumerate(pts):
            prev = pts[i - 1]
            if inside(cur):
                if not inside(prev):
                    out.append(cross(prev, cur))
                out.append(cur)
            elif inside(prev):
                out.append(cross(prev, cur))
        return out

    def at_x(x):
        return lambda a, b: [x, a[1] + (x - a[0]) * (b[1] - a[1]) / (b[0] - a[0])]

    def at_y(y):
        return lambda a, b: [a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]), y]

    pts = ring[:-1]
    pts = clip(pts, lambda p: p[0] >= west, at_x(west))
    pts = clip(pts, lambda p: p[0] <= east, at_x(east))
    pts = clip(pts, lambda p: p[1] >= south, at_y(south))
    pts = clip(pts, lambda p: p[1] <= north, at_y(north))
    pts = [[round(x, 6), round(y, 6)] for x, y in pts]
    # drop consecutive duplicates the clip can create
    dedup = [p for i, p in enumerate(pts) if i == 0 or p != pts[i - 1]]
    return dedup + [dedup[0]]


def bbox(ring: Ring) -> tuple[float, float, float, float]:
    xs = [p[0] for p in ring]
    ys = [p[1] for p in ring]
    return min(xs), min(ys), max(xs), max(ys)
