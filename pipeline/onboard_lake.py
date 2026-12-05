"""Add a lake: a year of Sentinel-2 chlorophyll for any outline, from the free archive alone.

The same steps as the "Add a lake" page (add-lake.html), which runs them in the browser:

1. The Sentinel-2 tile (MGRS) of the outline's centre, e.g. 35TNL for Lake Brateș.
2. Every L2A product of that tile in the period (AWS Open Data COGs, no account), with the tile's cloud
   cover from its metadata; products above --max-cloud are skipped.
3. For each product, a window around the outline on the 20 m grid: pixels inside the outline that are clear
   (SCL not cloud, shadow, snow or no data) and open water (SCL water or NDWI > 0). Median NDCI of those
   pixels, chlorophyll-a after Mishra & Mishra (2012). At least 15 water pixels and 10 % clear, as for Zaghen.
4. The best product per day; a pass is "ok" when at least half of the lake is clear and the water is dark in
   the near infrared (no haze), otherwise "cloudy" or "suspect" and not scored.
5. Score of each ok pass against the other ok passes within +-45 days of the same time of year (not the 5 days
   around it), as for Brateș: z = (value - median) / max(1.4826 MAD, 10 % of median, 0.5); amber from 2, red
   from 3.5; at least 3 passes to compare with.

Writes data/onboarded/<id>.json and <id>.js (the same result for pages opened from disk). It does not add
the lake to the dashboard tables; that is the next step (see new-lake.html and pipeline/onboard_zaghen.py).

Run:  python pipeline/onboard_lake.py lake.json      (the file the page downloads)
      python pipeline/onboard_lake.py --demo         (the replay the page shows offline: Lake Snagov)
"""
from __future__ import annotations

import argparse
import json
import math
import re
import statistics as st
import sys
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import ingest_sentinel2 as s2  # noqa: E402
from lakewatch_data import geo  # noqa: E402
from lakewatch_data.mgrs import tile_of  # noqa: E402
from lakewatch_data.tables import ROOT  # noqa: E402

OUT_DIR = ROOT / "data" / "onboarded"
MIN_WATER_PIXELS = 15
MIN_CLEAR = 0.10
OK_CLEAR = 0.50
WINDOW_DAYS, EXCLUDE_DAYS, MIN_REF = 45, 5, 3
AMBER, RED = 2.0, 3.5
MARGIN_DEG = 0.003  # window around the outline

# The replay shown when the page is offline: Lake Snagov, north of Bucharest. The outline follows the open water
# of clear summer 2026 images (SCL water in at least half of them), simplified to 38 points: what a visitor
# would trace on the satellite map.
DEMO = {
    "id": "snagov", "name": "Lacul Snagov", "start": "2025-12-01", "end": "2026-11-30", "max_cloud": 50,
    "outline": {"type": "Polygon", "coordinates": [[
        [26.19191, 44.73725], [26.1819, 44.73069], [26.1753, 44.73299], [26.17007, 44.72791], [26.17669, 44.72453],
        [26.17195, 44.71982], [26.16565, 44.71887], [26.16273, 44.71147], [26.165, 44.71167], [26.16477, 44.71004],
        [26.15809, 44.70045], [26.15282, 44.69843], [26.148, 44.70002], [26.14553, 44.69622], [26.1337, 44.69433],
        [26.13022, 44.69034], [26.12238, 44.69172], [26.11939, 44.68918], [26.11714, 44.68754], [26.12241, 44.68974],
        [26.1315, 44.68909], [26.13724, 44.69381], [26.14582, 44.69406], [26.14907, 44.69606], [26.15191, 44.69194],
        [26.15811, 44.69955], [26.16563, 44.70321], [26.16507, 44.70698], [26.16931, 44.71044], [26.16872, 44.71673],
        [26.17776, 44.72004], [26.18097, 44.72546], [26.17967, 44.72798], [26.18678, 44.72533], [26.18871, 44.73182],
        [26.19498, 44.73457], [26.19521, 44.73601], [26.19191, 44.73725]]]},
}


def scene_re(tile: str):
    return re.compile(rf"(S2[ABC])_{tile}_(\d{{8}})_(\d+)_L2A")


def prefix_of(tile: str) -> str:
    return f"sentinel-s2-l2a-cogs/{int(tile[:2])}/{tile[2]}/{tile[3:]}"


def list_scenes(tile: str, start: date, end: date) -> list[str]:
    rx, pre, out = scene_re(tile), prefix_of(tile), []
    y, m = start.year, start.month
    while (y, m) <= (end.year, end.month):
        root = ET.fromstring(s2._get(f"{s2.BUCKET}/?list-type=2&delimiter=/&prefix={pre}/{y}/{m}/"))
        for el in root.iter():
            if el.tag.endswith("Prefix") and el.text and el.text.count("/") == 7:
                name = el.text.rstrip("/").rsplit("/", 1)[-1]
                mt = rx.fullmatch(name)
                if mt and start <= datetime.strptime(mt.group(2), "%Y%m%d").date() <= end:
                    out.append(name)
        m += 1
        if m == 13:
            y, m = y + 1, 1
    return sorted(out)


def scene_base(tile: str, name: str) -> str:
    d = name.split("_")[2]
    return f"{s2.BUCKET}/{prefix_of(tile)}/{int(d[:4])}/{int(d[4:6])}/{name}"


def bbox(outline: dict) -> tuple[float, float, float, float]:
    ring = outline["coordinates"][0]
    xs, ys = [p[0] for p in ring], [p[1] for p in ring]
    return min(xs) - MARGIN_DEG, min(ys) - MARGIN_DEG, max(xs) + MARGIN_DEG, max(ys) + MARGIN_DEG


def scene_stats(tile: str, name: str, outline: dict, max_cloud: float) -> dict | None:
    import numpy as np
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.features import rasterize
    from rasterio.warp import transform_bounds, transform_geom
    from rasterio.windows import from_bounds
    from rasterio.windows import transform as win_transform

    base = scene_base(tile, name)
    item = json.loads(s2._get(f"{base}/{name}.json"))
    props = item["properties"]
    cloud = props.get("eo:cloud_cover")
    if cloud is not None and cloud > max_cloud:
        return {"scene": name, "datetime": props["datetime"], "tile_cloud": cloud, "skipped": True}
    with rasterio.open(f"{base}/SCL.tif") as ds:
        bounds = transform_bounds("EPSG:4326", ds.crs, *bbox(outline))
        win = from_bounds(*bounds, ds.transform).round_offsets().round_lengths()
        scl = ds.read(1, window=win, boundless=True, fill_value=0)
        tf, crs = win_transform(win, ds.transform), ds.crs
    shape = scl.shape
    inside = rasterize([transform_geom("EPSG:4326", crs, outline)], out_shape=shape, transform=tf).astype(bool)

    def band(key, file):
        b = item["assets"][key].get("raster:bands", [{}])[0]
        offset = 0.0 if props.get("earthsearch:boa_offset_applied") else b.get("offset", 0.0)
        with rasterio.open(f"{base}/{file}") as ds:
            w = from_bounds(*rasterio.transform.array_bounds(*shape, tf), ds.transform).round_offsets().round_lengths()
            arr = ds.read(1, window=w, out_shape=shape, resampling=Resampling.average, boundless=True, fill_value=0)
        return np.where(arr == 0, np.nan, arr * b.get("scale", 1.0) + offset)

    green, red, re1, nir = band("green", "B03.tif"), band("red", "B04.tif"), band("rededge1", "B05.tif"), band("nir", "B08.tif")
    with np.errstate(divide="ignore", invalid="ignore"):
        ndwi = (green - nir) / (green + nir)
        ndci = (re1 - red) / (re1 + red)
    clear = inside & ~np.isin(scl, s2.SCL_BAD) & np.isfinite(ndwi)
    water = clear & ((scl == 6) | (ndwi > 0)) & np.isfinite(ndci)
    out = {"scene": name, "datetime": props["datetime"], "tile_cloud": cloud, "pixels": int(inside.sum()),
           "clear": int(clear.sum()), "water": int(water.sum())}
    if out["water"]:
        out["ndci"] = float(np.median(ndci[water]))
        out["nir"] = float(np.nanmedian(nir[water]))
    return out


def chl_of(ndci: float) -> float:
    return s2.chl_from_ndci(ndci)


def doy_distance(a: date, b: date) -> int:
    d = abs(a.timetuple().tm_yday - b.timetuple().tm_yday)
    return min(d, 365 - d)


def passes_from(stats: list[dict]) -> list[dict]:
    """best product per day, quality, chlorophyll, then the score of every ok pass"""
    by_day: dict[str, dict] = {}
    for s in stats:
        if s.get("skipped") or not s.get("pixels"):
            continue
        day = s["datetime"][:10]
        if day not in by_day or s["water"] > by_day[day]["water"]:
            by_day[day] = s
    out = []
    for day, s in sorted(by_day.items()):
        frac = s["clear"] / s["pixels"]
        if frac < MIN_CLEAR or s["water"] < MIN_WATER_PIXELS:
            continue
        q = "ok" if frac >= OK_CLEAR else "cloudy"
        if q == "ok" and s.get("nir", 0) > s2.MAX_CLEAR_NIR:
            q = "suspect"
        out.append({"day": day, "scene": s["scene"], "tile_cloud": s["tile_cloud"], "clear_pct": round(100 * frac, 1),
                    "water_pct": round(100 * s["water"] / s["pixels"], 1), "ndci": round(s["ndci"], 4),
                    "chl": round(chl_of(s["ndci"]), 1), "quality": q, "z": None, "ref_n": 0, "level": None})
    ok = [p for p in out if p["quality"] == "ok"]
    for p in ok:
        d0 = date.fromisoformat(p["day"])
        ref = [q["chl"] for q in ok if doy_distance(date.fromisoformat(q["day"]), d0) <= WINDOW_DAYS
               and abs((date.fromisoformat(q["day"]) - d0).days) > EXCLUDE_DAYS]
        p["ref_n"] = len(ref)
        if len(ref) < MIN_REF:
            continue
        med = st.median(ref)
        mad = st.median([abs(v - med) for v in ref])
        sigma = max(1.4826 * mad, 0.1 * abs(med), 0.5)
        p["z"] = round((p["chl"] - med) / sigma, 2)
        p["level"] = "red" if p["z"] >= RED else "yellow" if p["z"] >= AMBER else "green"
    return out


def summary(passes: list[dict]) -> dict:
    ok = [p for p in passes if p["quality"] == "ok"]
    scored = [p for p in ok if p["level"]]
    top = max(ok, key=lambda p: p["chl"]) if ok else None
    return {"passes": len(passes), "clear_passes": len(ok),
            "median_chl": round(st.median(p["chl"] for p in ok), 1) if ok else None,
            "max_chl": top["chl"] if top else None, "max_day": top["day"] if top else None,
            "amber": sum(p["level"] == "yellow" for p in scored), "red": sum(p["level"] == "red" for p in scored),
            "last_day": scored[-1]["day"] if scored else None, "last_level": scored[-1]["level"] if scored else None}


def run(cfg: dict, workers: int = 8, log=print) -> dict:
    outline = cfg["outline"]
    ring = outline["coordinates"][0]
    cx, cy = sum(p[0] for p in ring[:-1]) / (len(ring) - 1), sum(p[1] for p in ring[:-1]) / (len(ring) - 1)
    tile = tile_of(cx, cy)
    start, end = date.fromisoformat(cfg["start"]), date.fromisoformat(cfg["end"])
    names = list_scenes(tile, start, end)
    log(f"{len(names)} products on tile {tile} between {start} and {end}")
    with ThreadPoolExecutor(workers) as pool:
        stats = [s for s in pool.map(lambda n: s2._safe(scene_stats, tile, n, outline, cfg.get("max_cloud", 50)), names) if s]
    read = [s for s in stats if not s.get("skipped")]
    log(f"{len(read)} read, {len(stats) - len(read)} skipped for cloud")
    passes = passes_from(stats)
    return {
        "lake": {"id": cfg["id"], "name": cfg["name"], "outline": outline,
                 "area_km2": round(geo.polygon_area_km2(outline["coordinates"]), 2), "centre": [round(cy, 5), round(cx, 5)]},
        "tile": tile, "start": cfg["start"], "end": cfg["end"], "max_cloud": cfg.get("max_cloud", 50),
        "scenes_listed": len(names), "scenes_read": len(read), "passes": passes, "summary": summary(passes),
        "made_by": "pipeline/onboard_lake.py", "made_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "license": s2.LICENSE,
    }


def write(result: dict) -> Path:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    lid = result["lake"]["id"]
    text = json.dumps(result, ensure_ascii=False, indent=1) + "\n"
    (OUT_DIR / f"{lid}.json").write_text(text, encoding="utf-8", newline="\n")
    (OUT_DIR / f"{lid}.js").write_text(
        "// Generated by pipeline/onboard_lake.py. Do not edit by hand.\n"
        f"(window.LW_ONBOARDED = window.LW_ONBOARDED || {{}})[{json.dumps(lid)}] = {json.dumps(result, ensure_ascii=False)};\n",
        encoding="utf-8", newline="\n")
    return OUT_DIR / f"{lid}.json"


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("config", nargs="?", help="lake.json from the Add a lake page")
    ap.add_argument("--demo", action="store_true", help="the offline replay: Lake Snagov")
    ap.add_argument("--workers", type=int, default=8)
    args = ap.parse_args()
    if not args.config and not args.demo:
        ap.error("give lake.json or --demo")
    cfg = DEMO if args.demo else json.loads(Path(args.config).read_text(encoding="utf-8"))
    res = run(cfg, args.workers)
    path = write(res)
    s = res["summary"]
    print(f"{res['lake']['name']}: {res['lake']['area_km2']} km2, tile {res['tile']}, {s['clear_passes']} clear passes, "
          f"median {s['median_chl']} ug/L, max {s['max_chl']} on {s['max_day']}, {s['amber']} amber, {s['red']} red -> {path}")


if __name__ == "__main__":
    main()
