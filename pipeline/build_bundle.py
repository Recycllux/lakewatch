"""Build data/bundle.js: the numbers and texts the dashboard (root index.html) shows.

The dashboard must also work when opened straight from disk (file://), where a
browser refuses to fetch JSON files. A <script src="data/bundle.js"> still
loads, so this script turns the tables into one JavaScript object,
window.LAKEWATCH_DATA, plus every new English string with its five
translations (the dashboard translates by exact English text).

What is shown is the open case (A-17) at the moment of the satellite pass that
confirmed it. Times on the page are local time in Galați (Europe/Bucharest).

Run:  python pipeline/build_bundle.py
"""
from __future__ import annotations

import json
import math
import re
import statistics
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

import build_exports  # noqa: E402
from lakewatch_data.dashboard_text import MONTH, POINT_NAMES, Texts  # noqa: E402
from lakewatch_data.geo import point_in_ring  # noqa: E402
from lakewatch_data.messages import LANGS, ZONE_NAMES  # noqa: E402
from lakewatch_data.ui_text import UI, ui_texts  # noqa: E402
from lakewatch_data import bloom_risk, costs, map_layers, roadmap  # noqa: E402
from lakewatch_data.tables import DATA, ROOT, read_rows  # noqa: E402

OUT = DATA / "bundle.js"
LOCAL = ZoneInfo("Europe/Bucharest")
LAKE_ID = "brates"
CHART_DAYS_BEFORE = 34
FORECAST_DAYS = 7
FORECAST_DECAY_DAYS = 3.0
RED_AT = 3.5          # same thresholds as pipeline/analyse.py

LEVEL_UI = {"red": "RED", "yellow": "AMBER", "green": "GREEN"}
LEVEL_SYMBOL = {"red": "▲", "yellow": "■", "green": "●"}
LEVEL_TEXT_CLASS = {"red": "text-rose-400", "yellow": "text-amber-400", "green": "text-emerald-400"}
LEVEL_STROKE = {"red": "#f43f5e", "yellow": "#f59e0b", "green": "#10b981"}
# the dashboard's chlorophyll-a colour bar: 2, 10, 25, 60+ ug/L
CHL_STOPS = [(2, (0x1d, 0x4e, 0xd8)), (10, (0x0d, 0x94, 0x88)), (25, (0xea, 0xb3, 0x08)), (60, (0xf4, 0x3f, 0x5e))]


def ts(s: str) -> datetime:
    return datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)


def local(t: datetime) -> datetime:
    return t.astimezone(LOCAL)


def r1(x: float) -> float:
    return round(x + 0.0, 1)


def chl_color(v: float) -> str:
    v = max(CHL_STOPS[0][0], min(CHL_STOPS[-1][0], v))
    for (a, ca), (b, cb) in zip(CHL_STOPS, CHL_STOPS[1:]):
        if v <= b:
            f = (math.log(v) - math.log(a)) / (math.log(b) - math.log(a))
            return "#" + "".join(f"{round(x + (y - x) * f):02x}" for x, y in zip(ca, cb))
    return "#f43f5e"


def ring_centroid(ring: list[list[float]]) -> tuple[float, float]:
    a = cx = cy = 0.0
    for (x0, y0), (x1, y1) in zip(ring, ring[1:]):
        c = x0 * y1 - x1 * y0
        a += c
        cx += (x0 + x1) * c
        cy += (y0 + y1) * c
    a *= 0.5
    return cx / (6 * a), cy / (6 * a)


def label_point(ring: list[list[float]], avoid: list[tuple[float, float]]) -> tuple[float, float]:
    """A point inside the zone for its label: near the middle, away from buoys and sampling points."""
    cx, cy = ring_centroid(ring)
    kx = 111.32 * math.cos(math.radians(cy))  # km per degree of longitude
    xs, ys = [p[0] for p in ring], [p[1] for p in ring]
    best, best_score = (cx, cy), -1e9
    for i in range(1, 24):
        for j in range(1, 24):
            x = min(xs) + (max(xs) - min(xs)) * i / 24
            y = min(ys) + (max(ys) - min(ys)) * j / 24
            if not point_in_ring(x, y, ring):
                continue
            near = min((math.hypot((x - ax) * kx, (y - ay) * 111.32) for ax, ay in avoid), default=1.0)
            score = min(near, 1.0) - 0.2 * math.hypot((x - cx) * kx, (y - cy) * 111.32)
            if score > best_score:
                best, best_score = (x, y), score
    return best


def trend(now: float, before: float | None, tol: float = 0.03) -> str:
    if before is None or before == 0:
        return "steady"
    d = (now - before) / abs(before)
    return "rising" if d > tol else "falling" if d < -tol else "steady"


def load() -> dict:
    names = ["lake", "zone", "sampling_point", "node", "observation", "node_reading", "node_event", "case",
             "case_evidence", "alert", "lab_result", "review", "baseline", "zone_status", "sampling_priority", "kpi"]
    return {n: read_rows(n) for n in names}


def pick_case(cases: list[dict]) -> dict:
    open_cases = [c for c in cases if c["status"] == "open"]
    pool = open_cases or cases
    return max(pool, key=lambda c: c["opened_at"])


def baseline_lookup(rows: list[dict]):
    idx = {(r["zone_id"], r["source"], r["parameter"], r["month"]): r for r in rows}

    def get(zone_id: str, month: int, parameter: str = "chl_a", source: str = "sentinel2"):
        return idx.get((zone_id, source, parameter, month))
    return get


def band_for_day(get_bl, zone_id: str, day: datetime) -> tuple[float, float] | None:
    """p10..p90 for a day, linear between the middles of two months."""
    mid = day.replace(day=15)
    other = (mid - timedelta(days=30)) if day.day < 15 else (mid + timedelta(days=31))
    a, b = get_bl(zone_id, mid.month), get_bl(zone_id, other.month)
    if not a:
        return None
    if not b:
        return a["p10"], a["p90"]
    other_mid = other.replace(day=15)
    f = abs((day - mid).days) / abs((other_mid - mid).days)
    return a["p10"] + (b["p10"] - a["p10"]) * f, a["p90"] + (b["p90"] - a["p90"]) * f


def build() -> dict:
    t = load()
    tx = Texts()
    zones = {z["id"]: z for z in t["zone"]}
    zcode = {zid: z["code"] for zid, z in zones.items()}
    points = {p["id"]: p for p in t["sampling_point"]}
    nodes = {n["id"]: n for n in t["node"]}
    obs = {o["id"]: o for o in t["observation"]}
    get_bl = baseline_lookup(t["baseline"])

    case = pick_case([c for c in t["case"] if c["lake_id"] == LAKE_ID])
    cid, czone = case["id"], case["zone_id"]
    ccode = zcode[czone]
    evidence = [e for e in t["case_evidence"] if e["case_id"] == cid]

    # --- the satellite pass that confirmed the case sets the moment shown ---
    sat_obs = [obs[e["ref_id"]] for e in evidence
               if e["ref_table"] == "observation" and e["ref_id"] in obs and obs[e["ref_id"]]["source"] == "sentinel2"]
    sat = max(sat_obs, key=lambda o: o["observed_at"]) if sat_obs else None
    if sat:
        pass_time = ts(sat["observed_at"])
    else:
        pass_time = ts(case["opened_at"])
    as_of = pass_time.replace(minute=0, second=0) + timedelta(hours=1)
    day = as_of.strftime("%Y-%m-%d")
    month = as_of.month
    usual = get_bl(czone, month)
    usual_chl = usual["median"] if usual else None
    # the analysis compares each pass with a +-45-day baseline that leaves the pass out;
    # use the value it wrote into the evidence so every number on the page agrees with it
    for e in evidence:
        m = re.search(r"usual ([0-9.]+) ug/L", e.get("note") or "")
        if m and sat and e["ref_id"] == sat["id"]:
            usual_chl = float(m.group(1))
    ratio = (sat["value"] / usual_chl) if sat and usual_chl else None

    # --- zone status on that day ---
    status = {s["zone_id"]: s for s in t["zone_status"] if s["day"] == day}
    day_obs = {o["zone_id"]: o for o in t["observation"]
               if o["source"] == "sentinel2" and o["parameter"] == "chl_a" and o["observed_at"][:10] == day
               and o["quality"] == "ok"}
    lake_zones = sorted((z for z in t["zone"] if z["lake_id"] == LAKE_ID), key=lambda z: z["code"])
    level_of = {z["id"]: (status.get(z["id"]) or {}).get("level", "green") for z in lake_zones}

    # --- buoy in the case zone ---
    node = next((n for n in t["node"] if n.get("zone_id") == czone), None) or t["node"][0]
    nid = node["id"]
    readings = sorted((r for r in t["node_reading"] if r["node_id"] == nid), key=lambda r: r["observed_at"])
    upto = [r for r in readings if ts(r["observed_at"]) <= as_of]
    now_r = upto[-1]

    def reading_at(when: datetime):
        prior = [r for r in readings if ts(r["observed_at"]) <= when]
        return prior[-1] if prior else None
    day_before = reading_at(as_of - timedelta(hours=24))
    last_night = [r for r in upto if ts(r["observed_at"]) > as_of - timedelta(hours=24)]
    do_min = min(r["dissolved_oxygen_mg_l"] for r in last_night)
    night_before = [r for r in upto if as_of - timedelta(hours=48) < ts(r["observed_at"]) <= as_of - timedelta(hours=24)]
    do_min_before = min(r["dissolved_oxygen_mg_l"] for r in night_before) if night_before else None
    first = ts(readings[0]["observed_at"])
    daily_min: dict[str, float] = {}
    for r in readings:
        rt = ts(r["observed_at"])
        if rt < first + timedelta(hours=72):
            k = r["observed_at"][:10]
            daily_min[k] = min(daily_min.get(k, 99.0), r["dissolved_oxygen_mg_l"])
    do_usual = statistics.median(daily_min.values())

    events = [e for e in t["node_event"] if e["node_id"] == nid and ts(e["observed_at"]) <= as_of]
    cam = {}
    for e in sorted(events, key=lambda e: e["observed_at"]):
        cam[e["camera"]] = e
    cam_time = max(ts(e["observed_at"]) for e in cam.values()) if cam else as_of

    # --- evidence kinds and a simple confidence ---
    kinds = set()
    for e in evidence:
        if e["ref_table"] == "observation":
            o = obs.get(e["ref_id"])
            kinds.add("satellite" if o and o["source"] == "sentinel2" else "weather")
        elif e["ref_table"] == "node_event":
            kinds.add("camera")
        elif e["ref_table"] == "node_reading":
            kinds.add("probe")
        else:
            kinds.add(e["ref_table"])
    zout = case["model_output"]["zones"].get(czone, {})
    parts = []
    if zout.get("satellite_score") is not None:
        parts.append(min(1.0, zout["satellite_score"] / RED_AT))
    if zout.get("buoy_score") is not None:
        parts.append(min(1.0, zout["buoy_score"] / RED_AT))
    if "surface" in cam and cam["surface"]["label"] != "clear_water":
        parts.append(cam["surface"]["confidence"])
    labs = [r for r in t["lab_result"] if r.get("case_id") == cid]
    # a lab result confirms (1) or contradicts (0); none yet counts half
    lab_chl = [r for r in labs if r["parameter"] == "chl_a"]
    if lab_chl and usual_chl:
        parts.append(1.0 if max(r["value"] for r in lab_chl) > usual_chl else 0.0)
    else:
        parts.append(0.5)
    confidence = round(sum(parts) / len(parts), 2) if parts else None
    # what the case lifecycle (sample -> lab -> close) needs to recompute the confidence in the browser
    lab_done = bool(lab_chl and usual_chl)
    life_parts = parts[:-1] if parts else []

    # --- sampling priorities ---
    prio = sorted((p for p in t["sampling_priority"] if p["case_id"] == cid), key=lambda p: p["rank"])[:3]
    first_point = points[prio[0]["sampling_point_id"]] if prio else None
    alerts = sorted((a for a in t["alert"] if a["case_id"] == cid), key=lambda a: a["sent_at"])

    text: dict[str, str] = {}
    zone_name = {lang: ZONE_NAMES[ccode][lang] for lang in LANGS}
    month_name = {lang: MONTH[lang][month - 1] for lang in LANGS}

    # tab 1 -------------------------------------------------------------
    clevel = case["level"]
    text["tabCase"] = cid
    text["caseBadge"] = f"{tx.zone(ccode)} · {tx.add({'en': LEVEL_UI[clevel], **_upper_level(clevel)})}"
    text["caseConfidence"] = tx.t("confidence", c=f"{confidence:.2f}") if confidence is not None else ""
    text["caseSources"] = tx.t("sources", n=len(kinds))
    text["caseFile"] = tx.t("case_file", id=cid)
    text["caseTitle"] = tx.add({lang: case["i18n"][lang]["title"] for lang in LANGS})
    # big line: the action without its "(what to measure)" part, which goes to the line below
    action = {lang: case["i18n"][lang]["action"] for lang in LANGS}
    what = {}
    for lang, a in action.items():
        m = re.match(r"^(.*?)\s*\((.+)\)\.?$", a)
        action[lang], what[lang] = (m.group(1), m.group(2)) if m else (a.rstrip("."), "")
    text["caseAction"] = tx.add(action)
    near = first_point and any(r["code"] == "near_inflow" for r in prio[0]["reasons"])
    where = [tx.zone(ccode)]
    if near:
        where.append(tx.word("near_inflow"))
    text["caseWhere"] = " · ".join(where)
    if ratio is not None:
        text["casePlain"] = tx.t("plain", zone=zone_name, r=f"{ratio:.1f}", month=month_name, do=f"{do_min:.1f}")
        text["evSat"] = tx.t("ev_sat", r=f"{ratio:.1f}", month=month_name)
    text["evidenceHead"] = tx.t("evidence_head", n=len(kinds))
    if "surface" in cam:
        text["evCam"] = f"{tx.word(cam['surface']['label'])} · {tx.word('confirms')}"
    text["evProbe"] = tx.t("ev_probe", v=f"{do_min:.1f}", u=f"{do_usual:.1f}")
    if labs:
        text["evLab"] = tx.t("ev_lab_some", case=cid, n=len(labs))
    elif first_point:
        text["evLab"] = tx.t("ev_lab_none", case=cid, point=first_point["code"])

    priorities = []
    for p in prio:
        sp = points[p["sampling_point_id"]]
        names = POINT_NAMES.get(sp["code"], {lang: sp["name_en"] for lang in LANGS})
        title = f"{tx.t('sample_at', code=sp['code'])} · {tx.add(names)}"
        sub = {lang: "; ".join(p["i18n"][lang]) for lang in LANGS}
        if p["rank"] == 1 and all(what.values()):  # what to measure goes with the first sample
            sub = {lang: f"{what[lang]} · {sub[lang]}" for lang in LANGS}
        sub = tx.add(sub)
        priorities.append({"title": title, "sub": sub, "rank": p["rank"]})

    red = [z for z in lake_zones if level_of[z["id"]] == "red"]
    watch = [z for z in lake_zones if level_of[z["id"]] == "yellow"]
    calm = [z for z in lake_zones if level_of[z["id"]] == "green"]
    public_color = "amber" if red or watch else "green"
    names_of = lambda zs: tx.joined([ZONE_NAMES[z["code"]] for z in zs])  # noqa: E731
    sentences = [tx.t("public_lead", color={lang: _w(public_color, lang) for lang in LANGS})]
    if red:
        sentences.append(tx.t("public_bloom", zones=names_of(red)))
    if watch:
        sentences.append(tx.t("public_watch", zones=names_of(watch)))
    if red or watch:
        if calm:
            sentences.append(tx.t("public_normal", zones=names_of(calm)))
    else:
        sentences.append(tx.t("public_all_normal"))
    # one text node: translate the sentences together
    text["publicText"] = tx.add({lang: " ".join(tx.rows[s][LANGS.index(lang) - 1] if lang != "en" else s
                                               for s in sentences) for lang in LANGS})
    text["publicColor"] = tx.word(public_color)

    # header + footer ---------------------------------------------------
    text["mockBadge"] = f"{tx.word('Real satellite')} · {tx.word('simulated buoys')}"
    if alerts:
        when = local(ts(alerts[0]["sent_at"]))
        text["footerAlert"] = f"{tx.t('alert_sent', when=tx.date(when))} · {tx.word('monthly PDF report')}"

    # tab 3: buoy -------------------------------------------------------
    text["camTime"] = tx.add(tx.date(local(cam_time)))
    if "surface" in cam:
        text["camAboveLabel"] = tx.word(cam["surface"]["label"])
        text["camAboveValue"] = f"{cam['surface']['confidence']:.2f}"
    if "underwater" in cam:
        text["camBelowLabel"] = tx.word(cam["underwater"]["label"])
        text["camBelowValue"] = f"{cam['underwater']['confidence']:.2f}"
    text["probeDo"] = f"{do_min:.1f}"
    text["probeDoTrend"] = "↓ " + tx.word(trend(do_min, do_min_before)) if do_min_before else ""
    text["probeDoNote"] = f"{tx.word('lowest last night')} · {tx.t('usual_mgl', u=f'{do_usual:.1f}')}"
    text["probeTemp"] = f"{now_r['water_temp_c']:.1f}"
    temp_tr = trend(now_r["water_temp_c"], day_before and day_before["water_temp_c"], 0.01)
    text["probeTempTrend"] = {"rising": "↑ ", "falling": "↓ ", "steady": "→ "}[temp_tr] + tx.word(temp_tr)
    text["probeTurb"] = f"{now_r['turbidity_ntu']:.0f}"
    text["probeChlLabel"] = tx.word("Chlorophyll-a (probe)")
    text["probeChl"] = f"{now_r['chlorophyll_ug_l']:.1f}"
    chl_tr = trend(now_r["chlorophyll_ug_l"], day_before and day_before["chlorophyll_ug_l"])
    text["probeChlTrend"] = {"rising": "↑ ", "falling": "↓ ", "steady": "→ "}[chl_tr] + tx.word(chl_tr)
    tx.word("Water temperature")

    # tab 4: chart, network, calibration ------------------------------
    chart = _chart(t, tx, get_bl, czone, ccode, as_of, readings, sat)
    text["chartEyebrow"] = tx.t("zone_eyebrow", zone={lang: ZONE_NAMES[ccode][lang].upper() for lang in LANGS})
    n_red = len(red)
    text["networkBrates"] = "▲ " + (tx.t("zones_red_1") if n_red == 1 else tx.t("zones_red_n", n=n_red)) \
        if n_red else "● " + tx.word("normal")
    kpi = {k["id"]: k for k in t["kpi"]}
    cal = kpi.get("kpi-calibration")
    calibration = None
    if cal and cal.get("value_before"):
        m = re.search(r"(\d+) matchups", cal["method"])
        reduced = 1 - cal["value"] / cal["value_before"]
        text["calibSub"] = tx.word("Chlorophyll error in µg/L") + (
            " · " + tx.t("matchups", n=m.group(1)) if m else "")
        text["calibBefore"] = f"{cal['value_before']:.1f}"
        text["calibAfter"] = f"{cal['value']:.1f}"
        text["calibLeft"] = tx.word("Error reduced")
        text["calibRight"] = f"{reduced * 100:.0f}%"
        calibration = {"reduced_pct": round(reduced * 100), "method": cal["method"]}

    # tab 2: map --------------------------------------------------------
    lake = _map(t, tx, lake_zones, level_of, status, day_obs, get_bl, month, nodes, nid, case, points, prio,
                as_of, readings_by_node(t, as_of), pass_time, {czone: usual_chl})

    return {
        "generated_by": "pipeline/build_bundle.py",
        "as_of": as_of.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "as_of_local": local(as_of).strftime("%Y-%m-%d %H:%M"),
        "case": {"id": cid, "level": clevel, "zone_id": czone, "opened_at": case["opened_at"],
                 "confidence": confidence, "evidence_kinds": sorted(kinds), "simulated": case.get("simulated", False)},
        "notes": {
            "confidence": "Mean of: satellite score / 3.5, buoy score / 3.5 (each capped at 1), the buoy camera's "
                          "label confidence, and the lab: 1 if a lab result confirms, 0 if it contradicts, 0.5 while none "
                          "has arrived.",
            "forecast": "Simple trend forecast, not a trained model: the last satellite value follows the buoy's "
                        "48 h chlorophyll trend, fading with a 3-day time constant; the band widens with the "
                        "monthly MAD times the square root of days ahead.",
            "times": "Local time in Galați (Europe/Bucharest).",
        },
        "text": text,
        "priorities": priorities,
        "levels": {"case": clevel, "public": public_color},
        "confidence_pct": round(confidence * 100) if confidence is not None else None,
        "lifecycle": {"case_id": cid, "zone": ccode, "point": first_point["code"] if first_point else None,
                      "point_name": ({"en": first_point.get("name_en"), "ro": first_point.get("name_ro")} if first_point else None),
                      "usual_chl": usual_chl, "parts": [round(x, 3) for x in life_parts], "lab_done": lab_done,
                      "confidence": confidence,
                      "alerts": [{k: a[k] for k in ("channel", "sent_at")} for a in alerts],
                      "rule": "Lab chlorophyll-a above the zone's usual value for the month confirms (1), at or below "
                              "contradicts (0); confidence = mean of the other parts and the lab part, as on the case."},
        "calibration": calibration,
        "chart": chart,
        "lake": lake,
        "lakes": _other_lakes(t, tx, get_bl, as_of),
        "forecast": _forecast(t, lake_zones, as_of, case),
        "impact": (impact := _impact(t, as_of)),
        "costs": (cst := _costs(impact)),
        "roadmap": roadmap.bundle({p["id"]: p["value"] for p in cst["prices"]}),
        "map_layers": _map_layers(t, lake_zones),
        "timeline": _timeline(t, lake_zones, get_bl, day),
        "reviews": [r for r in t["review"] if r["case_id"] == cid],
        "exports": build_exports.manifest(build_exports.build()),
        "cases": [dict({k: c.get(k) for k in ("id", "zone_id", "opened_at", "closed_at", "level", "score", "status")},
                       title={lang: (c.get("i18n") or {}).get(lang, {}).get("title", c["title"]) for lang in LANGS},
                       action={lang: (c.get("i18n") or {}).get(lang, {}).get("action", c.get("recommended_action") or "")
                               for lang in LANGS})
                  for c in sorted(t["case"], key=lambda c: c["opened_at"])],
        "alerts": [{k: a[k] for k in ("id", "case_id", "channel", "recipient", "sent_at", "status")}
                   for a in sorted(t["alert"], key=lambda a: (a["sent_at"], a["id"]))],
        "kpis": [{k: x.get(k) for k in ("id", "value", "value_before", "unit", "simulated", "i18n")} for x in t["kpi"]],
        "reports": sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / "data" / "reports").glob("*.pdf")),
        "ui": ui_texts(),
        "i18n": tx.i18n(),
    }


def _forecast(t, lake_zones, as_of: datetime, case: dict) -> dict:
    """Bloom risk for the next 5 days (experimental): a replay before the case, the dashboard's day, and
    what the browser needs to compute it live with Open-Meteo weather."""
    ids = [z["id"] for z in lake_zones]
    status = [r for r in t["zone_status"] if r["zone_id"] in ids]
    weather: dict[str, dict] = {}
    for o in t["observation"]:
        if o["source"] == "noaa_ghcn":
            weather.setdefault(o["observed_at"][:10], {})[o["parameter"]] = o["value"]
    opened = local(ts(case["opened_at"])).date()
    last_day = max(r["day"] for r in status)
    passes = bloom_risk.pass_scores(status)
    last = datetime.fromisoformat(last_day).date()
    return {
        "rule": bloom_risk.RULE,
        "zones": [z["code"] for z in lake_zones],
        "replay": bloom_risk.forecast(status, weather, ids, opened - timedelta(days=2)),
        "today": bloom_risk.forecast(status, weather, ids, as_of.date()),
        "backtest": bloom_risk.backtest(status, weather, ids),
        "live": {"lat": 45.48, "lon": 28.06, "from_day": last_day,
                 "inputs": {z: bloom_risk.inputs(passes.get(z, {}), last) for z in ids}},
    }


def _costs(impact: dict) -> dict:
    """Cost per lake per year (cost.html): the prices from costs.py, with the episodes a year taken from the
    impact counter so the two pages agree."""
    eps = impact["year"]["episodes"]
    prices = [dict(p, value=eps) if p["id"] == "episodes" else dict(p) for p in costs.PRICES]
    vals = {p["id"]: p["value"] for p in prices}
    return {"prices": prices, "one": costs.per_lake_year(vals, 1), "ten": costs.per_lake_year(vals, 10),
            "impact_year": {k: impact["year"][k] for k in ("episodes", "caught_by_routine", "days_earlier")},
            "first_day": impact["first_day"], "last_day": impact["last_day"]}


def _map_layers(t, lake_zones) -> dict:
    """Pollution sources and citizen reports checked against Sentinel-2 (map, tab 2)."""
    ids = [z["id"] for z in lake_zones]
    status = [r for r in t["zone_status"] if r["zone_id"] in ids]
    passes = map_layers.sat_passes(status, ids)
    last_day = max(r["day"] for r in status)
    code_of = {z["id"]: z["code"] for z in lake_zones}
    samples = []
    for r in map_layers.SAMPLE_REPORTS:
        zid = next(z for z, c in code_of.items() if c == r["zone"])
        day = local(ts(r["reported_at"])).date().isoformat()
        samples.append(dict(r, zone_id=zid, example=True, check=map_layers.check(passes[zid], r["kind"], day, last_day)))
    return {
        "sources": map_layers.sources([{"code": z["code"], "geometry": z["geometry"]} for z in lake_zones]),
        "centroids": {z["code"]: map_layers.centroid(z["geometry"]) for z in lake_zones},
        "passes": {code_of[z]: v for z, v in passes.items()},
        "last_day": last_day, "check_days": map_layers.CHECK_DAYS, "amber": map_layers.AMBER, "red": map_layers.RED,
        "visible": list(map_layers.VISIBLE),
        "samples": samples,
    }


def _impact(t, as_of: datetime) -> dict:
    """With and without LakeNexus: monthly routine visits against the cases, for Lake Brateș."""
    from analyse import ROUTINE_DAY, ROUTINE_POINTS, next_routine
    zcode = {z["id"]: z["code"] for z in t["zone"]}
    days = sorted({r["day"] for r in t["zone_status"] if r["zone_id"].startswith(LAKE_ID + "-")})
    first, last = datetime.fromisoformat(days[0]).date(), datetime.fromisoformat(days[-1]).date()
    eps = []
    for c in sorted((c for c in t["case"] if c["lake_id"] == LAKE_ID), key=lambda c: c["opened_at"]):
        mo = c["model_output"]
        det = local(ts(c["opened_at"])).date()
        f, l = datetime.fromisoformat(mo["first_day"]).date(), datetime.fromisoformat(mo["last_day"]).date()
        visit = next_routine(det)
        caught = [d for d in (f + timedelta(days=i) for i in range((l - f).days + 1)) if d.day == ROUTINE_DAY]
        eps.append({"id": c["id"], "zone": zcode[c["zone_id"]], "level": c["level"], "trigger": mo["trigger"],
                    "simulated": mo["trigger"] != "satellite", "first_day": f.isoformat(), "last_day": l.isoformat(),
                    "detected": det.isoformat(), "next_visit": visit.isoformat(),
                    "routine_caught": caught[0].isoformat() if caught else None,
                    "days_earlier": (visit - det).days})
    visits = []
    d = next_routine(first)
    while d <= last:
        hit = next((e["id"] for e in eps if e["first_day"] <= d.isoformat() <= e["last_day"]), None)
        visits.append({"day": d.isoformat(), "episode": hit})
        d = next_routine(d + timedelta(days=1))

    c = costs.COSTS_EUR

    def totals(upto: str) -> dict:
        real = [e for e in eps if not e["simulated"] and e["detected"] <= upto]
        v = [x for x in visits if x["day"] <= upto]
        routine = len(v) * (c["field_visit"] + ROUTINE_POINTS * c["lab_sample"])
        targeted = len(real) * (c["field_visit"] + c["lab_sample"])
        return {"episodes": len(real), "caught_by_routine": sum(1 for e in real if e["routine_caught"]),
                "days_earlier": sum(e["days_earlier"] for e in real), "visits": len(v),
                "samples_routine": len(v) * ROUTINE_POINTS, "samples_targeted": len(real),
                "cost_routine": routine, "cost_targeted": targeted, "saved": routine - targeted}
    return {"costs": c, "cost_note": costs.NOTE, "routine_day": ROUTINE_DAY, "routine_points": ROUTINE_POINTS,
            "first_day": first.isoformat(), "last_day": last.isoformat(), "episodes": eps, "visits": visits,
            "to_date": totals(as_of.date().isoformat()), "year": totals(last.isoformat())}


def _other_lakes(t, tx, get_bl, as_of: datetime) -> dict:
    """Lakes watched by satellite only (step 23b): map at the dashboard's moment, timeline, outline."""
    out = {}
    for lake in t["lake"]:
        if lake["id"] == LAKE_ID:
            continue
        zs = sorted((z for z in t["zone"] if z["lake_id"] == lake["id"]), key=lambda z: z["code"])
        if not zs:
            continue
        ids = {z["id"] for z in zs}
        day = as_of.strftime("%Y-%m-%d")
        sat = [o for o in t["observation"] if o["zone_id"] in ids and o["source"] == "sentinel2"
               and o["quality"] == "ok" and ts(o["observed_at"]) <= as_of]
        last_pass = max((ts(o["observed_at"]) for o in sat if o["parameter"] == "chl_a"), default=None)
        # no buoys: show the last clear pass, with the level the analysis gave that day
        pass_day = last_pass.strftime("%Y-%m-%d") if last_pass else day
        status = {s["zone_id"]: s for s in t["zone_status"] if s["zone_id"] in ids and s["day"] == pass_day}
        legend, shapes, labels = [], [], []
        for z in zs:
            st = status.get(z["id"]) or {}
            lvl = st.get("level") if st.get("level") in LEVEL_UI else "green"
            sday = st.get("satellite_day")
            val = {o["parameter"]: o["value"] for o in sat if o["zone_id"] == z["id"] and sday and o["observed_at"][:10] == sday}
            name = tx.add(UI["zg_zone_" + z["code"]])
            word = tx.add({"en": LEVEL_UI[lvl], **_upper_level(lvl)})
            legend.append({"level": word, "symbol": LEVEL_SYMBOL[lvl], "color": LEVEL_TEXT_CLASS[lvl], "zone": name})
            bl = get_bl(z["id"], as_of.month)
            if "chl_a" in val and bl:
                detail = tx.t("chl_detail", v=f"{val['chl_a']:.1f}", u=f"{bl['median']:.1f}")
                if st.get("score") is not None:
                    detail += " · " + tx.t("score", s=f"{st['score']:.1f}")
                detail += " · " + tx.add({lang: fill_lang(UI["zg_water_note"][lang], w=f"{val.get('open_water', 0):.0f}")
                                          for lang in LANGS})
            else:
                detail = tx.word("no clear view")
            ring = z["geometry"]["coordinates"][0]
            cx, cy = label_point(ring, [])
            shapes.append({"latlngs": [[round(y, 5), round(x, 5)] for x, y in ring],
                           "fill": chl_color(val["chl_a"]) if "chl_a" in val else "#334155",
                           "stroke": LEVEL_STROKE[lvl], "fillOpacity": 0.42 if "chl_a" in val else 0.15})
            labels.append({"coords": [round(cy, 5), round(cx, 5)], "level": "amber" if lvl == "yellow" else lvl,
                           "text": f"{LEVEL_SYMBOL[lvl]} {name}", "detail": detail})
        pass_meta = "Sentinel-2 chlorophyll-a · 20 m pixels · " + (
            tx.add({lang: f"{_pass_word(lang)} {s}" for lang, s in tx.date(local(last_pass)).items()}) if last_pass else "")
        ring = lake["geometry"]["coordinates"][0]
        cx, cy = ring_centroid(ring)
        out[lake["id"]] = {
            "name": lake["name"], "area_km2": lake["area_km2"], "geometry_source": lake["geometry_source"],
            "clear_days": len({o["observed_at"][:10] for o in t["observation"] if o["zone_id"] in ids
                               and o["source"] == "sentinel2" and o["quality"] == "ok" and o["parameter"] == "chl_a"}),
            "center_lonlat": [round(cx, 4), round(cy, 4)],
            "zone_codes": [z["code"] for z in zs],
            "map": {"eyebrow": tx.add(UI["zg_eyebrow"]), "passMeta": pass_meta, "center": [round(cy, 5), round(cx, 5)],
                    "zoom": 15, "legend": legend, "zoneShapes": shapes, "zones": labels, "plumes": [], "buoys": [],
                    "wp1": [], "icra": [], "samples": [], "pressures": []},
            "timeline": _timeline(t, zs, get_bl, pass_day),
        }
    return out


def fill_lang(tpl: str, **vals) -> str:
    return re.sub(r"\{(\w+)\}", lambda m: str(vals.get(m.group(1), "")), tpl)


def _w(key: str, lang: str) -> str:
    from lakewatch_data.dashboard_text import WORDS
    return WORDS[key][lang]


def _upper_level(level: str) -> dict:
    from lakewatch_data.dashboard_text import WORDS
    w = WORDS[LEVEL_UI[level]]
    return {lang: w[lang] for lang in LANGS if lang != "en"}


def readings_by_node(t: dict, as_of: datetime) -> dict:
    out = {}
    for r in sorted(t["node_reading"], key=lambda r: r["observed_at"]):
        if ts(r["observed_at"]) <= as_of:
            out[r["node_id"]] = r
    return out


def _timeline(t, lake_zones, get_bl, day: str) -> dict:
    """One entry per day for the map's time slider: level, score and chlorophyll per zone."""
    codes = [z["code"] for z in lake_zones]
    ids = [z["id"] for z in lake_zones]
    chl = {(o["zone_id"], o["observed_at"][:10]): o["value"] for o in t["observation"]
           if o["source"] == "sentinel2" and o["parameter"] == "chl_a" and o["quality"] == "ok"}
    by_day: dict[str, dict] = {}
    for st in t["zone_status"]:
        if st["zone_id"] in ids:
            by_day.setdefault(st["day"], {})[st["zone_id"]] = st
    days = sorted(by_day)
    letter = {"red": "r", "yellow": "y", "green": "g"}
    out = {"zones": codes, "days": days, "levels": [], "scores": [], "chl": [], "pass": [], "case": []}
    for d in days:
        rows = by_day[d]
        out["levels"].append("".join(letter.get((rows.get(z) or {}).get("level"), "u") for z in ids))
        out["scores"].append([(rows.get(z) or {}).get("score") for z in ids])
        sat_days = {(rows.get(z) or {}).get("satellite_day") for z in ids} - {None}
        sat_day = max(sat_days) if sat_days else None
        out["pass"].append(sat_day)
        out["chl"].append([chl.get((z, (rows.get(z) or {}).get("satellite_day"))) for z in ids])
        cases = sorted({(rows.get(z) or {}).get("case_id") for z in ids} - {None})
        out["case"].append(cases[0] if cases else None)
    out["usual"] = {code: [round((get_bl(zid, m) or {}).get("median") or 0, 1) for m in range(1, 13)]
                    for code, zid in zip(codes, ids)}
    out["start_index"] = days.index(day) if day in days else len(days) - 1
    return out


def _chart(t, tx, get_bl, zone_id, code, as_of, readings, sat) -> dict:
    start = (as_of - timedelta(days=CHART_DAYS_BEFORE)).replace(hour=0, minute=0, second=0)
    end = as_of + timedelta(days=FORECAST_DAYS)
    measured = sorted(
        ((ts(o["observed_at"]), o["value"]) for o in t["observation"]
         if o["zone_id"] == zone_id and o["source"] == "sentinel2" and o["parameter"] == "chl_a"
         and o["quality"] == "ok" and start <= ts(o["observed_at"]) <= as_of),
        key=lambda x: x[0])
    band = []
    d = start
    while d <= end:
        b = band_for_day(get_bl, zone_id, d)
        if b:
            band.append({"t": d.strftime("%Y-%m-%d"), "lo": r1(b[0]), "hi": r1(b[1])})
        d += timedelta(days=1)

    # forecast: last satellite value, following the buoy's 48 h trend, fading out
    v0 = measured[-1][1] if measured else (sat["value"] if sat else 0)
    now_b = [r for r in readings if ts(r["observed_at"]) <= as_of]
    before_b = [r for r in readings if ts(r["observed_at"]) <= as_of - timedelta(hours=48)]
    slope = 0.0
    if now_b and before_b:
        b_now, b_then = now_b[-1]["chlorophyll_ug_l"], before_b[-1]["chlorophyll_ug_l"]
        scale = v0 / b_now if b_now else 1.0
        slope = (b_now - b_then) / 2 * scale
    mad = (get_bl(zone_id, as_of.month) or {}).get("mad", 0.0)
    forecast = []
    for k in range(0, FORECAST_DAYS + 1):
        v = v0 + slope * FORECAST_DECAY_DAYS * (1 - math.exp(-k / FORECAST_DECAY_DAYS))
        u = mad * math.sqrt(k)
        forecast.append({"t": (as_of + timedelta(days=k)).strftime("%Y-%m-%dT%H:%M:%SZ"),
                         "v": r1(v), "lo": r1(max(0.0, v - u)), "hi": r1(v + u)})

    labels = {}
    for dt in [start + timedelta(days=2), as_of - timedelta(days=21), as_of - timedelta(days=10), as_of, end]:
        labels[dt.strftime("%Y-%m-%dT%H:%M:%SZ")] = tx.add(tx.date(local(dt), with_time=False))
    return {
        "start": start.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "end": end.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "as_of": as_of.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "measured": [{"t": a.strftime("%Y-%m-%dT%H:%M:%SZ"), "v": v} for a, v in measured],
        "band": band,
        "forecast": forecast,
        "labels": labels,
    }


def _map(t, tx, lake_zones, level_of, status, day_obs, get_bl, month, nodes, case_node, case, points, prio,
         as_of, latest_reading, pass_time, usual_override) -> dict:
    legend, shapes, labels = [], [], []
    for z in lake_zones:
        lvl = level_of[z["id"]]
        name = tx.zone(z["code"])
        word = tx.add({"en": LEVEL_UI[lvl], **_upper_level(lvl)})
        legend.append({"level": word, "symbol": LEVEL_SYMBOL[lvl], "color": LEVEL_TEXT_CLASS[lvl], "zone": name})
        o = day_obs.get(z["id"])
        bl = get_bl(z["id"], month)
        st = status.get(z["id"]) or {}
        if o and bl:
            u = usual_override.get(z["id"]) or bl["median"]
            detail = tx.t("chl_detail", v=f"{o['value']:.1f}", u=f"{u:.1f}")
        else:
            detail = tx.word("no clear view")
        if st.get("score") is not None:
            detail += " · " + tx.t("score", s=f"{st['score']:.1f}")
        ring = z["geometry"]["coordinates"][0]
        markers = [n["geometry"]["coordinates"] for n in nodes.values()] + \
            [p["geometry"]["coordinates"] for p in points.values()]
        # markers carry a label to their right: keep clear of that too
        avoid = [(x + dx, y) for x, y in markers for dx in (0.0, 0.006)]
        cx, cy = label_point(ring, avoid)
        shapes.append({
            "latlngs": [[round(y, 5), round(x, 5)] for x, y in ring],
            "fill": chl_color(o["value"]) if o else "#334155",
            "stroke": LEVEL_STROKE[lvl],
            "fillOpacity": 0.42 if o else 0.15,
        })
        labels.append({"coords": [round(cy, 5), round(cx, 5)], "level": "amber" if lvl == "yellow" else lvl,
                       "text": f"{LEVEL_SYMBOL[lvl]} {name}", "detail": detail})

    buoys = []
    for nid, n in sorted(nodes.items()):
        r = latest_reading.get(nid)
        metrics = (f"DO {r['dissolved_oxygen_mg_l']:.1f} mg/L · Temp {r['water_temp_c']:.1f} °C · "
                   f"Chl-a {r['chlorophyll_ug_l']:.1f} µg/L · Turbidity {r['turbidity_ntu']:.0f} NTU") if r else ""
        lon, lat = n["geometry"]["coordinates"]
        buoys.append({"coords": [lat, lon], "id": nid, "status": "verifying" if nid == case_node else n["status"],
                      "highlight": nid == case_node, "metrics": metrics})

    rank = {p["sampling_point_id"]: p for p in prio}
    samples = []
    for pid, sp in sorted(points.items()):
        if sp["lake_id"] != LAKE_ID:
            continue
        lon, lat = sp["geometry"]["coordinates"]
        p = rank.get(pid)
        note = tx.t("priority_note", rank=p["rank"],
                    reasons={lang: "; ".join(p["i18n"][lang]) for lang in LANGS}) if p else tx.add(
            {lang: sp["note"] for lang in LANGS})
        samples.append({"coords": [lat, lon], "id": sp["code"], "priority": bool(p and p["rank"] == 1),
                        "note": note})

    pl = local(pass_time)
    pass_meta = ("Sentinel-2 chlorophyll-a · 20 m pixels · " +
                 tx.add({lang: f"{_pass_word(lang)} {s}" for lang, s in tx.date(pl).items()}))
    return {"passMeta": pass_meta, "zoom": 14, "legend": legend, "zoneShapes": shapes, "zones": labels, "plumes": [],
            "buoys": buoys, "samples": samples}


def _pass_word(lang: str) -> str:
    return {"en": "pass", "ro": "trecere", "el": "διέλευση", "hr": "prolazak", "no": "passering", "cs": "přelet"}[lang]


def render(bundle: dict) -> str:
    body = json.dumps(bundle, ensure_ascii=False, indent=1)
    return ("// Generated by pipeline/build_bundle.py from data/tables/. Do not edit by hand.\n"
            "// Loaded by index.html with <script src>, so the dashboard also works opened from disk.\n"
            f"window.LAKEWATCH_DATA = {body};\n")


def main() -> None:
    bundle = build()
    OUT.write_text(render(bundle), encoding="utf-8", newline="\n")
    print(f"{OUT.relative_to(OUT.parents[1])}: case {bundle['case']['id']} at {bundle['as_of_local']} local, "
          f"{len(bundle['i18n'])} translated strings, {OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
