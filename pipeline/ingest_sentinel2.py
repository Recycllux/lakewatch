"""Plan step 5: Sentinel-2 L2A over Lake Brateș, zone medians for the last 12 months.

Source: the Sentinel-2 L2A Cloud-Optimised GeoTIFFs in the AWS Open Data bucket
s3://sentinel-cogs (Element 84, no account needed). Brateș lies in MGRS tile 35TNL.
Only a small window around the lake is read from each file (HTTP range requests),
about 300 x 300 pixels.

For every scene and zone:
- pixels inside the zone, one 20 m pixel away from the shore
- dropped when the Scene Classification (SCL) says cloud, cloud shadow, cirrus,
  snow, saturated or no data
- median of NDCI = (B05 - B04) / (B05 + B04), the standard chlorophyll proxy
- chlorophyll-a estimate from NDCI (Mishra & Mishra 2012, uncalibrated for
  Brateș: use for change over time, not as a lab value)
- turbidity estimate from red reflectance (Nechad et al. 2009, 665 nm), in FNU
- quality: "cloudy" when under half the zone is clear, "suspect" when the
  near-infrared is too bright for open water (haze the SCL missed, or scum)

Per-scene statistics are cached in data/raw/sentinel2/zone_stats.json, so a rerun
only downloads new scenes.

Run:  python pipeline/ingest_sentinel2.py [--start 2025-12-01] [--end 2026-12-05]
Needs: pip install -r requirements-ingest.txt (rasterio, numpy)
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lakewatch_data.tables import RAW_DIR, read_rows, replace_rows  # noqa: E402

BUCKET = "https://sentinel-cogs.s3.us-west-2.amazonaws.com"
PREFIX = "sentinel-s2-l2a-cogs/35/T/NL"
TILE = "35TNL"
CACHE = RAW_DIR / "sentinel2" / "zone_stats.json"
ID_PREFIX = "s2-"
LICENSE = "Contains modified Copernicus Sentinel data (CC BY-SA 3.0 IGO via Copernicus); COGs from AWS Open Data (Element 84)"

# SCL classes: 0 no data, 1 saturated, 3 cloud shadow, 8/9 cloud, 10 cirrus, 11 snow
SCL_CLOUD = (3, 8, 9, 10)
SCL_BAD = (0, 1, 3, 8, 9, 10, 11)
MIN_VALID_FRACTION = 0.10  # below this the zone is not reported for that scene
OK_VALID_FRACTION = 0.50   # below this the value is flagged "cloudy"
# Open water reflects little near-infrared. A zone median above this is haze or
# thin cloud the SCL missed (or dense surface scum): the value is flagged "suspect".
MAX_CLEAR_NIR = 0.08

SCENE_RE = re.compile(r"(S2[ABC])_35TNL_(\d{8})_(\d+)_L2A")

os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
os.environ.setdefault("CPL_VSIL_CURL_ALLOWED_EXTENSIONS", ".tif")
os.environ.setdefault("GDAL_HTTP_MAX_RETRY", "3")
if "CURL_CA_BUNDLE" not in os.environ and os.environ.get("SSL_CERT_FILE"):
    os.environ["CURL_CA_BUNDLE"] = os.environ["SSL_CERT_FILE"]


def chl_from_ndci(ndci: float) -> float:
    """Mishra & Mishra (2012) polynomial, ug/L."""
    return max(0.0, 14.039 + 86.115 * ndci + 194.325 * ndci ** 2)


def turbidity_from_red(rho: float) -> float:
    """Nechad et al. (2009) single-band algorithm at 665 nm, FNU."""
    a, c = 228.1, 0.1641
    rho = min(max(rho, 0.0), c * 0.95)
    return a * rho / (1 - rho / c)


def _get(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read()


def list_scenes(start: date, end: date) -> list[str]:
    scenes = []
    y, m = start.year, start.month
    while (y, m) <= (end.year, end.month):
        url = f"{BUCKET}/?list-type=2&delimiter=/&prefix={PREFIX}/{y}/{m}/"
        root = ET.fromstring(_get(url))
        for el in root.iter():
            if el.tag.endswith("Prefix") and el.text and el.text.count("/") == 7:
                name = el.text.rstrip("/").rsplit("/", 1)[-1]
                mt = SCENE_RE.fullmatch(name)
                if mt and start <= datetime.strptime(mt.group(2), "%Y%m%d").date() <= end:
                    scenes.append(name)
        m += 1
        if m == 13:
            y, m = y + 1, 1
    return sorted(scenes)


def scene_url(name: str) -> str:
    d = SCENE_RE.fullmatch(name).group(2)
    return f"{BUCKET}/{PREFIX}/{int(d[:4])}/{int(d[4:6])}/{name}"


def zone_stats(name: str, zones: list[dict], lake: dict) -> dict:
    import numpy as np
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.features import rasterize
    from rasterio.warp import transform_bounds, transform_geom
    from rasterio.windows import from_bounds
    from rasterio.windows import transform as win_transform

    base = scene_url(name)
    item = json.loads(_get(f"{base}/{name}.json"))
    props = item["properties"]

    def band(key):
        b = item["assets"][key].get("raster:bands", [{}])[0]
        # Element 84 already removed the -1000 DN offset of baseline >= 04.00
        # when this flag is true, even though raster:bands still lists it.
        offset = 0.0 if props.get("earthsearch:boa_offset_applied") else b.get("offset", 0.0)
        return b.get("scale", 1.0), offset

    with rasterio.open(f"{base}/SCL.tif") as ds:
        lon = [p[0] for p in lake["geometry"]["coordinates"][0]]
        lat = [p[1] for p in lake["geometry"]["coordinates"][0]]
        bounds = transform_bounds("EPSG:4326", ds.crs, min(lon) - .003, min(lat) - .003, max(lon) + .003, max(lat) + .003)
        win = from_bounds(*bounds, ds.transform).round_offsets().round_lengths()
        scl = ds.read(1, window=win, boundless=True, fill_value=0)
        tf = win_transform(win, ds.transform)
        crs = ds.crs
    shape = scl.shape
    if not np.any(scl):
        return {"scene": name, "datetime": props["datetime"], "zones": {}}

    def read(key, file):
        with rasterio.open(f"{base}/{file}") as ds:
            w = from_bounds(*rasterio.transform.array_bounds(*shape, tf), ds.transform).round_offsets().round_lengths()
            arr = ds.read(1, window=w, out_shape=shape, resampling=Resampling.average, boundless=True, fill_value=0)
        scale, offset = band(key)
        return np.where(arr == 0, np.nan, arr * scale + offset)

    red = read("red", "B04.tif")
    re1 = read("rededge1", "B05.tif")
    nir = read("nir", "B08.tif")

    lake_mask = rasterize([transform_geom("EPSG:4326", crs, lake["geometry"])], out_shape=shape, transform=tf).astype(bool)
    inner = lake_mask.copy()  # erode one pixel to stay off the shore
    inner[1:, :] &= lake_mask[:-1, :]
    inner[:-1, :] &= lake_mask[1:, :]
    inner[:, 1:] &= lake_mask[:, :-1]
    inner[:, :-1] &= lake_mask[:, 1:]

    with np.errstate(divide="ignore", invalid="ignore"):
        ndci = (re1 - red) / (re1 + red)
    good = ~np.isin(scl, SCL_BAD) & np.isfinite(ndci) & np.isfinite(red)

    out = {}
    for z in zones:
        zm = rasterize([transform_geom("EPSG:4326", crs, z["geometry"])], out_shape=shape, transform=tf).astype(bool) & inner
        n = int(zm.sum())
        if n == 0:
            continue
        valid = zm & good
        nv = int(valid.sum())
        stats = {"pixels": n, "valid": nv, "cloud": int((zm & np.isin(scl, SCL_CLOUD)).sum()),
                 "water": int((zm & (scl == 6)).sum())}
        if nv:
            stats["ndci"] = float(np.median(ndci[valid]))
            stats["red"] = float(np.median(red[valid]))
            stats["ndci_p90"] = float(np.percentile(ndci[valid], 90))
            stats["nir"] = float(np.nanmedian(nir[valid]))
        out[z["id"]] = stats
    return {"scene": name, "datetime": props["datetime"], "tile_cloud_pct": props.get("eo:cloud_cover"),
            "processing_baseline": props.get("s2:processing_baseline"), "zones": out}


def load_cache() -> dict:
    return json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}


def save_cache(cache: dict) -> None:
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    CACHE.write_text(json.dumps(dict(sorted(cache.items())), indent=1) + "\n", encoding="utf-8", newline="\n")


def best_per_day(cache: dict) -> list[dict]:
    """Several products can exist for one day (reprocessing, two data strips): keep the most valid pixels."""
    by_day: dict[str, dict] = {}
    for s in cache.values():
        day = s["datetime"][:10]
        score = sum(z.get("valid", 0) for z in s["zones"].values())
        if day not in by_day or score > by_day[day][0]:
            by_day[day] = (score, s)
    return [s for _, s in sorted(by_day.values(), key=lambda x: x[1]["datetime"])]


def to_rows(scenes: list[dict], lake_id: str, zone_code: dict[str, str]) -> list[dict]:
    rows = []
    for s in scenes:
        t = datetime.fromisoformat(s["datetime"].replace("Z", "+00:00")).astimezone(timezone.utc)
        when = t.strftime("%Y-%m-%dT%H:%M:%SZ")
        for zid, z in s["zones"].items():
            frac = z["valid"] / z["pixels"]
            if frac < MIN_VALID_FRACTION or "ndci" not in z:
                continue
            quality = "ok" if frac >= OK_VALID_FRACTION else "cloudy"
            if quality == "ok" and z.get("nir", 0) > MAX_CLEAR_NIR:
                quality = "suspect"
            cloud = round(100 * z["cloud"] / z["pixels"], 1)
            values = (
                ("ndci", round(z["ndci"], 4), "1"),
                ("chl_a", round(chl_from_ndci(z["ndci"]), 1), "ug/L"),
                ("turbidity", round(turbidity_from_red(z["red"]), 1), "FNU"),
            )
            for param, value, unit in values:
                rows.append({
                    "id": f"{ID_PREFIX}{t.strftime('%Y%m%d')}-{zone_code[zid].lower()}-{param}",
                    "lake_id": lake_id, "zone_id": zid,
                    "source": "sentinel2", "source_ref": s["scene"],
                    "parameter": param, "value": value, "unit": unit,
                    "observed_at": when, "quality": quality, "cloud_pct": cloud,
                    "license": LICENSE, "simulated": False, "geometry": None,
                })
    return rows


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--start", default="2025-12-01")
    ap.add_argument("--end", default=date.today().isoformat())
    ap.add_argument("--workers", type=int, default=8)
    ap.add_argument("--offline", action="store_true", help="only rebuild rows from the cache")
    args = ap.parse_args()
    start, end = date.fromisoformat(args.start), date.fromisoformat(args.end)

    # tile 35TNL is Lake Brateș; Zaghen has its own script (onboard_zaghen.py)
    lake = next(r for r in read_rows("lake") if r["id"] == "brates")
    zones = [z for z in read_rows("zone") if z["lake_id"] == "brates"]
    cache = load_cache()

    if not args.offline:
        scenes = list_scenes(start, end)
        todo = [s for s in scenes if s not in cache]
        print(f"{len(scenes)} products on tile {TILE} between {start} and {end}; {len(todo)} new")
        with ThreadPoolExecutor(args.workers) as pool:
            for i, res in enumerate(pool.map(lambda s: _safe(zone_stats, s, zones, lake), todo), 1):
                if res:
                    cache[res["scene"]] = res
                if i % 20 == 0:
                    print(f"  {i}/{len(todo)}")
                    save_cache(cache)
        save_cache(cache)

    in_range = {k: v for k, v in cache.items() if start.isoformat() <= v["datetime"][:10] <= end.isoformat()}
    days = best_per_day(in_range)
    rows = to_rows(days, lake["id"], {z["id"]: z["code"] for z in zones})
    usable = len({r["observed_at"] for r in rows if r["quality"] == "ok"})
    replace_rows("observation", rows, ID_PREFIX, meta_key="sentinel2", sort_key="observed_at", meta_value={
        "script": "pipeline/ingest_sentinel2.py", "tile": TILE, "start": start.isoformat(), "end": end.isoformat(),
        "acquisition_days": len(days), "days_with_clear_zone": usable,
    })
    print(f"{len(days)} acquisition days, {usable} with at least one clear zone, {len(rows)} observation rows")


def _safe(fn, name, *a):
    try:
        return fn(name, *a)
    except Exception as e:  # one broken product must not stop the run
        print(f"  skip {name}: {e}")
        return None


if __name__ == "__main__":
    main()
