"""The Sentinel-2 tile (MGRS 100 km square) of a point, and its UTM coordinates.

Sentinel-2 L2A products on AWS Open Data are stored per tile, e.g. sentinel-s2-l2a-cogs/35/T/NL/ for Lake
Brateș. assets/add-lake.js does the same in the browser. Valid between 80 deg S and 84 deg N, outside the
Norway and Svalbard exceptions.
"""
from __future__ import annotations

import math

BANDS = "CDEFGHJKLMNPQRSTUVWX"
COLS = ("ABCDEFGH", "JKLMNPQR", "STUVWXYZ")
ROWS = "ABCDEFGHJKLMNPQRSTUV"
A, F, K0 = 6378137.0, 1 / 298.257223563, 0.9996


def utm(lon: float, lat: float, zone: int | None = None) -> tuple[int, float, float]:
    """(zone, easting, northing) in WGS 84 / UTM north or south"""
    zone = zone or int((lon + 180) // 6) + 1
    e2 = F * (2 - F)
    ep2 = e2 / (1 - e2)
    phi, lam = math.radians(lat), math.radians(lon - (zone * 6 - 183))
    n = A / math.sqrt(1 - e2 * math.sin(phi) ** 2)
    t, c = math.tan(phi) ** 2, ep2 * math.cos(phi) ** 2
    a = math.cos(phi) * lam
    m = A * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi
             - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * phi)
             + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * phi)
             - (35 * e2 ** 3 / 3072) * math.sin(6 * phi))
    x = K0 * n * (a + (1 - t + c) * a ** 3 / 6 + (5 - 18 * t + t ** 2 + 72 * c - 58 * ep2) * a ** 5 / 120) + 500000
    y = K0 * (m + n * math.tan(phi) * (a ** 2 / 2 + (5 - t + 9 * c + 4 * c ** 2) * a ** 4 / 24
                                       + (61 - 58 * t + t ** 2 + 600 * c - 330 * ep2) * a ** 6 / 720))
    if lat < 0:
        y += 10_000_000
    return zone, x, y


def tile_of(lon: float, lat: float) -> str:
    """e.g. "35TNL" """
    zone, x, y = utm(lon, lat)
    band = BANDS[int((lat + 80) // 8)] if lat < 72 else "X"
    col = COLS[(zone - 1) % 3][int(x // 100000) - 1]
    row = ROWS[(int(y // 100000) + (5 if zone % 2 == 0 else 0)) % 20]
    return f"{zone}{band}{col}{row}"
