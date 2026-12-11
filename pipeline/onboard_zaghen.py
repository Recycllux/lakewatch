"""Plan step 23b: a second lake, Lake Zaghen (Tulcea), from Sentinel-2 alone.

This is the worked example of "what a new lake needs" (docs/new-lake.md): no buoys,
no field data, no outline from OpenStreetMap. Only the free Sentinel-2 L2A archive.

1. Read a small window around the lake from every Sentinel-2 L2A product of the
   year on tile 35TPL (AWS Open Data COGs, as for Brateș).
2. Outline: pixels that are open water (SCL = water or NDWI > 0) in at least
   OUTLINE_MIN_FREQ of the clear looks, the connected area at the lake, holes
   filled. Zaghen is a restored wetland: much of the basin is reed and floating
   plants, so the outline is the open-water basin, not the polder dyke.
3. Two demo zones, west and east of the middle of the outline.
4. For each product and zone: median NDCI over the pixels that are open water in
   that product (vegetation would fake chlorophyll), chlorophyll-a after Mishra &
   Mishra (2012), turbidity after Nechad (2009), and the share of open water.
5. Baselines and daily zone status with the same rules as Brateș (pipeline/analyse.py),
   satellite only.

Writes rows with the prefix "zaghen" / "zg-" into lake, zone, observation, baseline
and zone_status, and keeps every other row. Per-product statistics and the outline
are cached in data/raw/sentinel2/, so a rerun with --offline needs no network.

Run:  python pipeline/onboard_zaghen.py [--offline]
"""
from __future__ import annotations

import argparse
import json
import sys
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import analyse  # noqa: E402
import ingest_sentinel2 as s2  # noqa: E402
from lakewatch_data import geo  # noqa: E402
from lakewatch_data.tables import RAW_DIR, read_rows, replace_rows  # noqa: E402

LAKE_ID = "zaghen"
TILE = "35TPL"
PREFIX = "sentinel-s2-l2a-cogs/35/T/PL"
WINDOW = (28.805, 45.158, 28.862, 45.190)  # west, south, east, north (degrees)
OUTLINE_MIN_FREQ = 0.05
CLOSE_PX = 5                 # 100 m: joins the channels between reed islands
MIN_WATER_PIXELS = 15
CACHE = RAW_DIR / "sentinel2" / "zaghen_stats.json"
OUTLINE = RAW_DIR / "sentinel2" / "zaghen_outline.geojson"
FREQ_CACHE = RAW_DIR / "sentinel2" / "zaghen_water_frequency.json"
ZONES = (
    ("Z1", "West basin", "Bazinul de vest", "West half of the open-water basin, next to the town."),
    ("Z2", "East basin", "Bazinul de est", "East half of the open-water basin, towards the farmland."),
)
SCENE_RE = s2.re.compile(r"(S2[ABC])_35TPL_(\d{8})_(\d+)_L2A")


def list_scenes(start: date, end: date) -> list[str]:
    out = []
    y, m = start.year, start.month
    while (y, m) <= (end.year, end.month):
        root = ET.fromstring(s2._get(f"{s2.BUCKET}/?list-type=2&delimiter=/&prefix={PREFIX}/{y}/{m}/"))
        for el in root.iter():
            if el.tag.endswith("Prefix") and el.text and el.text.count("/") == 7:
                name = el.text.rstrip("/").rsplit("/", 1)[-1]
                mt = SCENE_RE.fullmatch(name)
                if mt and start <= datetime.strptime(mt.group(2), "%Y%m%d").date() <= end:
                    out.append(name)
        m += 1
        if m == 13:
            y, m = y + 1, 1
    return sorted(out)


def read_window(name: str):
    """SCL, green, red, red edge 1 and NIR on the 20 m SCL grid of the window."""
    import numpy as np
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.warp import transform_bounds
    from rasterio.windows import from_bounds
    from rasterio.windows import transform as win_transform

    d = SCENE_RE.fullmatch(name).group(2)
    base = f"{s2.BUCKET}/{PREFIX}/{int(d[:4])}/{int(d[4:6])}/{name}"
    item = json.loads(s2._get(f"{base}/{name}.json"))
    props = item["properties"]
    with rasterio.open(f"{base}/SCL.tif") as ds:
        bounds = transform_bounds("EPSG:4326", ds.crs, *WINDOW)
        win = from_bounds(*bounds, ds.transform).round_offsets().round_lengths()
        scl = ds.read(1, window=win, boundless=True, fill_value=0)
        tf, crs = win_transform(win, ds.transform), ds.crs
    shape = scl.shape
    if not np.any(scl):
        return None

    def band(key, file):
        b = item["assets"][key].get("raster:bands", [{}])[0]
        offset = 0.0 if props.get("earthsearch:boa_offset_applied") else b.get("offset", 0.0)
        with rasterio.open(f"{base}/{file}") as ds:
            w = from_bounds(*rasterio.transform.array_bounds(*shape, tf), ds.transform).round_offsets().round_lengths()
            arr = ds.read(1, window=w, out_shape=shape, resampling=Resampling.average, boundless=True, fill_value=0)
        return np.where(arr == 0, np.nan, arr * b.get("scale", 1.0) + offset)

    return {"name": name, "datetime": props["datetime"], "tile_cloud_pct": props.get("eo:cloud_cover"),
            "scl": scl, "green": band("green", "B03.tif"), "red": band("red", "B04.tif"),
            "re1": band("rededge1", "B05.tif"), "nir": band("nir", "B08.tif"), "transform": tf, "crs": crs}


def water_of(w):
    import numpy as np
    with np.errstate(divide="ignore", invalid="ignore"):
        ndwi = (w["green"] - w["nir"]) / (w["green"] + w["nir"])
    clear = ~np.isin(w["scl"], s2.SCL_BAD) & np.isfinite(ndwi)
    return clear, clear & ((w["scl"] == 6) | (ndwi > 0))


def outline_from(windows) -> dict:
    """Open-water outline from the water frequency of all clear looks."""
    import numpy as np
    from rasterio.features import shapes
    from rasterio.warp import transform_geom

    ref = windows[0]
    n_clear = np.zeros(ref["scl"].shape)
    n_water = np.zeros(ref["scl"].shape)
    for w in windows:
        if w["scl"].shape != ref["scl"].shape:
            continue
        clear, water = water_of(w)
        n_clear += clear
        n_water += water
    with np.errstate(divide="ignore", invalid="ignore"):
        freq = np.where(n_clear >= 5, n_water / n_clear, 0)
    mask = erode(dilate(freq >= OUTLINE_MIN_FREQ, CLOSE_PX), CLOSE_PX)  # close the gaps between open-water patches
    # the largest connected open-water area that does not touch the window edge
    # (the Danube does), holes (reed islands) filled
    seen = np.zeros_like(mask)
    basin, best = None, 0
    for r, c in zip(*np.nonzero(mask)):
        if seen[r, c]:
            continue
        comp = flood(mask, [(r, c)])
        seen |= comp
        edge = comp[0].any() or comp[-1].any() or comp[:, 0].any() or comp[:, -1].any()
        if not edge and comp.sum() > best:
            basin, best = comp, int(comp.sum())
    if basin is None:
        raise SystemExit("no open water inside the window: check WINDOW")
    outside = flood(~basin, [(r, c) for r in range(basin.shape[0]) for c in (0, basin.shape[1] - 1)]
                    + [(r, c) for c in range(basin.shape[1]) for r in (0, basin.shape[0] - 1)])
    basin = ~outside
    polys = [(g, v) for g, v in shapes(basin.astype("uint8"), mask=basin, transform=ref["transform"]) if v == 1]
    geom = max(polys, key=lambda p: len(p[0]["coordinates"][0]))[0]
    geom = transform_geom(ref["crs"], "EPSG:4326", {"type": "Polygon", "coordinates": [geom["coordinates"][0]]})
    ring = simplify([[round(x, 5), round(y, 5)] for x, y in geom["coordinates"][0]], 0.0002)
    FREQ_CACHE.write_text(json.dumps({"looks": len(windows), "min_freq": OUTLINE_MIN_FREQ}) + "\n", encoding="utf-8")
    return {"type": "Polygon", "coordinates": [ring]}


def dilate(m, n):
    import numpy as np
    for _ in range(n):
        p = np.pad(m, 1)
        m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:] | p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:]
    return m


def erode(m, n):
    return ~dilate(~m, n)


def flood(mask, seeds):
    """Pixels of mask connected (4-neighbours) to any seed."""
    import numpy as np
    out = np.zeros_like(mask, dtype=bool)
    stack = [(r, c) for r, c in seeds if mask[r, c]]
    h, w = mask.shape
    while stack:
        r, c = stack.pop()
        if out[r, c]:
            continue
        out[r, c] = True
        for rr, cc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= rr < h and 0 <= cc < w and mask[rr, cc] and not out[rr, cc]:
                stack.append((rr, cc))
    return out


def simplify(ring, tol):
    """Douglas-Peucker on a closed ring (degrees)."""
    def dp(pts):
        if len(pts) < 3:
            return pts
        (x1, y1), (x2, y2) = pts[0], pts[-1]
        dx, dy = x2 - x1, y2 - y1
        den = (dx * dx + dy * dy) ** 0.5 or 1e-12
        dist = [abs(dy * x - dx * y + x2 * y1 - y2 * x1) / den for x, y in pts[1:-1]]
        i = max(range(len(dist)), key=dist.__getitem__)
        if dist[i] <= tol:
            return [pts[0], pts[-1]]
        return dp(pts[:i + 2])[:-1] + dp(pts[i + 1:])
    half = len(ring) // 2
    out = dp(ring[:half + 1])[:-1] + dp(ring[half:])
    if out[0] != out[-1]:
        out.append(out[0])
    return out


def zones_from(outline: dict) -> list[dict]:
    ring = outline["coordinates"][0]
    lons = sorted(p[0] for p in ring)
    mid = (lons[0] + lons[-1]) / 2
    out = []
    for (code, en, ro, desc), box in zip(ZONES, ((-180, -90, mid, 90), (mid, -90, 180, 90))):
        part = geo.clip_ring_to_box(ring, *box)
        out.append({"id": f"{LAKE_ID}-{code.lower()}", "lake_id": LAKE_ID, "code": code, "name_en": en, "name_ro": ro,
                    "description": desc + " Demo boundary, not an official water-body unit.",
                    "area_km2": round(geo.ring_area_km2(part), 3), "geometry": {"type": "Polygon", "coordinates": [part]}})
    return out


def zone_stats(w, zones) -> dict:
    import numpy as np
    from rasterio.features import rasterize
    from rasterio.warp import transform_geom
    clear, water = water_of(w)
    with np.errstate(divide="ignore", invalid="ignore"):
        ndci = (w["re1"] - w["red"]) / (w["re1"] + w["red"])
    out = {}
    for z in zones:
        zm = rasterize([transform_geom("EPSG:4326", w["crs"], z["geometry"])], out_shape=w["scl"].shape,
                       transform=w["transform"]).astype(bool)
        n = int(zm.sum())
        if not n:
            continue
        ok = zm & water & np.isfinite(ndci)
        st = {"pixels": n, "clear": int((zm & clear).sum()), "water": int(ok.sum()),
              "cloud": int((zm & np.isin(w["scl"], s2.SCL_CLOUD)).sum())}
        if st["water"]:
            st["ndci"] = float(np.median(ndci[ok]))
            st["red"] = float(np.median(w["red"][ok]))
            st["nir"] = float(np.nanmedian(w["nir"][ok]))
        out[z["id"]] = st
    return {"scene": w["name"], "datetime": w["datetime"], "tile_cloud_pct": w["tile_cloud_pct"], "zones": out}


def to_rows(scenes, zone_code) -> list[dict]:
    rows = []
    for s in scenes:
        t = datetime.fromisoformat(s["datetime"].replace("Z", "+00:00")).astimezone(timezone.utc)
        when = t.strftime("%Y-%m-%dT%H:%M:%SZ")
        for zid, z in s["zones"].items():
            frac = z["clear"] / z["pixels"]
            if frac < s2.MIN_VALID_FRACTION or z["water"] < MIN_WATER_PIXELS:
                continue
            quality = "ok" if frac >= s2.OK_VALID_FRACTION else "cloudy"
            if quality == "ok" and z.get("nir", 0) > s2.MAX_CLEAR_NIR:
                quality = "suspect"
            values = (
                ("ndci", round(z["ndci"], 4), "1"),
                ("chl_a", round(s2.chl_from_ndci(z["ndci"]), 1), "ug/L"),
                ("turbidity", round(s2.turbidity_from_red(z["red"]), 1), "FNU"),
                ("open_water", round(100 * z["water"] / z["pixels"], 1), "%"),
            )
            for param, value, unit in values:
                rows.append({
                    "id": f"zg-s2-{t.strftime('%Y%m%d')}-{zone_code[zid].lower()}-{param}",
                    "lake_id": LAKE_ID, "zone_id": zid, "source": "sentinel2", "source_ref": s["scene"],
                    "parameter": param, "value": value, "unit": unit, "observed_at": when, "quality": quality,
                    "cloud_pct": round(100 * z["cloud"] / z["pixels"], 1), "license": s2.LICENSE,
                    "simulated": False, "geometry": None,
                })
    return rows


def best_per_day(cache: dict) -> list[dict]:
    by_day = {}
    for s in cache.values():
        day = s["datetime"][:10]
        score = sum(z.get("water", 0) for z in s["zones"].values())
        if day not in by_day or score > by_day[day][0]:
            by_day[day] = (score, s)
    return [s for _, s in sorted(by_day.values(), key=lambda x: x[1]["datetime"])]


def analysis(zones, obs):
    """Baselines and daily status with the Brateș rules (satellite only)."""
    baselines = analyse.monthly_baselines(obs, zones, LAKE_ID)
    for b in baselines:
        b["id"] = "zg-" + b["id"]
    sat = analyse.satellite_scores(obs)
    days = sorted(analyse.ts(r["observed_at"]).date() for r in analyse.satellite_rows(obs, "chl_a"))
    first, last = days[0], days[-1] + timedelta(days=analyse.SAT_VALID_DAYS - 1)
    status = analyse.daily_status(zones, sat, {}, first, last)
    code = {z["id"]: z["code"] for z in zones}
    rows = [{
        "id": f"zg-st-{code[zid].lower()}-{d.strftime('%Y%m%d')}", "zone_id": zid, "day": d.isoformat(),
        "level": s["level"], "score": s["score"], "satellite_score": s["satellite_score"], "buoy_score": None,
        "satellite_day": s["satellite_day"], "case_id": None,
    } for (zid, d), s in sorted(status.items(), key=lambda x: (x[0][1], x[0][0]))]
    return baselines, rows


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--start", default="2025-12-01")
    ap.add_argument("--end", default="2026-12-05")
    ap.add_argument("--workers", type=int, default=8)
    ap.add_argument("--offline", action="store_true", help="only rebuild rows from the cache")
    args = ap.parse_args()
    start, end = date.fromisoformat(args.start), date.fromisoformat(args.end)

    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    if args.offline:
        outline = json.loads(OUTLINE.read_text(encoding="utf-8"))["geometry"]
        zones = zones_from(outline)
    else:
        names = list_scenes(start, end)
        print(f"{len(names)} products on tile {TILE} between {start} and {end}")
        with ThreadPoolExecutor(args.workers) as pool:
            windows = [w for w in pool.map(lambda n: s2._safe(read_window, n), names) if w]
        print(f"{len(windows)} windows read")
        outline = outline_from(windows)
        OUTLINE.write_text(json.dumps({
            "type": "Feature", "properties": {
                "source": f"Sentinel-2 L2A open water (SCL water or NDWI > 0) in at least {OUTLINE_MIN_FREQ:.0%} of "
                          f"{len(windows)} clear looks, {start} to {end}, tile {TILE}; LakeNexus processing",
                "license": s2.LICENSE}, "geometry": outline}, indent=1) + "\n", encoding="utf-8")
        zones = zones_from(outline)
        cache = {w["name"]: zone_stats(w, zones) for w in windows}
        CACHE.write_text(json.dumps(dict(sorted(cache.items())), indent=1) + "\n", encoding="utf-8", newline="\n")

    meta = json.loads(OUTLINE.read_text(encoding="utf-8"))["properties"]
    lake = {"id": LAKE_ID, "name": "Lacul Zaghen", "country": "RO", "region": "Tulcea",
            "area_km2": round(geo.polygon_area_km2(outline["coordinates"]), 2),
            "geometry_source": meta["source"], "geometry_license": meta["license"], "geometry": outline}
    replace_rows("lake", [lake], LAKE_ID)
    replace_rows("zone", zones, LAKE_ID)

    days = best_per_day({k: v for k, v in cache.items() if start.isoformat() <= v["datetime"][:10] <= end.isoformat()})
    rows = to_rows(days, {z["id"]: z["code"] for z in zones})
    replace_rows("observation", rows, "zg-", meta_key="sentinel2_zaghen", sort_key="observed_at", meta_value={
        "script": "pipeline/onboard_zaghen.py", "tile": TILE, "start": start.isoformat(), "end": end.isoformat(),
        "acquisition_days": len(days)})
    baselines, status = analysis(zones, rows)
    replace_rows("baseline", baselines, "zg-")
    replace_rows("zone_status", status, "zg-")
    usable = len({r["observed_at"] for r in rows if r["quality"] == "ok"})
    print(f"Zaghen: {lake['area_km2']} km2, {len(days)} acquisition days, {usable} with a clear zone, "
          f"{len(rows)} observation rows, {len(baselines)} baselines, {len(status)} status rows")


if __name__ == "__main__":
    main()
