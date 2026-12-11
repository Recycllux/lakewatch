"""Plan section C: baselines, scores, cases, next steps, sampling order and KPIs.

Reads the observation, buoy and weather tables and writes:
- baseline           normal level per zone and month (step 10)
- zone_status        daily green / yellow / red per zone (step 11)
- case, case_evidence, alert   cases opened automatically, with evidence (step 12)
- case.i18n          title and next step in 6 languages (step 13)
- sampling_priority  S1-S3 ranked per case, with reasons (step 14)
- kpi                "the buoy teaches the satellite" and the impact numbers (15, 15b)
- docs/analysis/README.md      readable summary, including the baseline check
                               against the organisers' published data

Method in short
- Satellite: Sentinel-2 chlorophyll estimate per zone. Its baseline is the median
  and MAD of all clear passes within +-45 days of the same time of year,
  leaving out passes within 5 days of the one being scored. Score = robust
  z = (value - median) / (1.4826 MAD), with a floor of 10 % of the median.
  Fewer than 8 reference passes (winter) = low confidence, never above yellow.
- Buoy: each buoy against its own first 72 hours, hour by hour: chlorophyll up
  or dissolved oxygen down (compared at the same hour of day). Must last 2 hours.
- Zone level: red when satellite and buoy both exceed 2 (confirmed), or one
  exceeds 3.5; yellow above 2; green otherwise; unknown with no data. A
  satellite score is used for 5 days after its pass.
- A case opens at the first yellow or red in a lake that has had no anomaly for
  4 days, and covers every zone until the lake is quiet for 4 days. Its zone
  is the one with the highest score.

Run:  python pipeline/analyse.py
"""
from __future__ import annotations

import math
import statistics as st
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lakewatch_data import messages as M  # noqa: E402
from lakewatch_data.tables import ROOT, read_rows, write_rows  # noqa: E402

UTC = timezone.utc
WINDOW_DAYS = 45
EXCLUDE_DAYS = 5
MIN_REF = 8
SAT_VALID_DAYS = 5
LAKE_ID = "brates"
QUIET_DAYS = 4
YELLOW, RED = 2.0, 3.5
BUOY_BASE_HOURS = 72
SCENARIO_CASE = "A-17"
SCENARIO_NODE = "PN-02"
SCENARIO_ONSET = date(2026, 8, 20)  # see simulate_buoy.py
INFLOW_POINT = "S1"
ROUTINE_DAY = 15  # monthly routine visit on the 15th, as in the 2022-2023 monitoring
ROUTINE_POINTS = 3
META = {"generated_by": "pipeline/analyse.py"}


# --- helpers ------------------------------------------------------------------

def ts(text: str) -> datetime:
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def iso(t: datetime) -> str:
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def doy_distance(a: date, b: date) -> int:
    d = abs(a.timetuple().tm_yday - b.timetuple().tm_yday)
    return min(d, 365 - d)


def robust(values: list[float]) -> tuple[float, float, float]:
    """median, MAD, sigma (1.4826 MAD with a floor of 10 % of the median, at least 0.5)."""
    med = st.median(values)
    mad = st.median([abs(v - med) for v in values])
    return med, mad, max(1.4826 * mad, 0.1 * abs(med), 0.5)


def pct(values: list[float], q: float) -> float:
    v = sorted(values)
    k = (len(v) - 1) * q
    lo, hi = math.floor(k), math.ceil(k)
    return v[lo] + (v[hi] - v[lo]) * (k - lo)


def r2(x):
    return None if x is None else round(x, 2)


# --- step 10: baselines -------------------------------------------------------

def satellite_rows(obs, parameter):
    return [r for r in obs if r["source"] == "sentinel2" and r["quality"] == "ok" and r["parameter"] == parameter]


def monthly_baselines(obs, zones, lake_id):
    rows = []
    for parameter, unit in (("chl_a", "ug/L"), ("turbidity", "FNU")):
        sat = satellite_rows(obs, parameter)
        for z in zones:
            zs = [r for r in sat if r["zone_id"] == z["id"]]
            for month in range(1, 13):
                mid = date(2026, month, 15)
                ref = [r["value"] for r in zs if doy_distance(ts(r["observed_at"]).date(), mid) <= WINDOW_DAYS]
                if len(ref) < 3:
                    continue
                med, mad, _ = robust(ref)
                rows.append({
                    "id": f"bl-{z['code'].lower()}-{parameter}-{month:02d}", "lake_id": lake_id, "zone_id": z["id"],
                    "source": "sentinel2", "parameter": parameter, "unit": unit, "month": month,
                    "time_window": f"clear passes within +-{WINDOW_DAYS} days of mid-month",
                    "median": r2(med), "mad": r2(mad), "p10": r2(pct(ref, .1)), "p90": r2(pct(ref, .9)), "n": len(ref),
                })
    return rows


ORGANISER_CHECK = (("water_temp", "degC", "water_temp_c"), ("ph", "1", "ph"),
                   ("dissolved_oxygen", "mg/L", "dissolved_oxygen_mg_l"), ("conductivity", "uS/cm", "conductivity_us_cm"))


def organiser_baselines(obs, lake_id):
    """Summer (Jun-Sep) lake-wide baselines from the organisers' published data."""
    rows = []
    for parameter, unit, _ in ORGANISER_CHECK:
        vals = [r["value"] for r in obs if r["source"] == "organiser" and not r["simulated"]
                and r["parameter"] == parameter and r["observed_at"][5:7] in ("06", "07", "08", "09")]
        if not vals:
            continue
        med, mad, _ = robust(vals)
        rows.append({
            "id": f"bl-lake-{parameter}-summer", "lake_id": lake_id, "zone_id": None, "source": "organiser",
            "parameter": parameter, "unit": unit, "month": None,
            "time_window": "June-September, published studies in the ProCleanLakes database",
            "median": r2(med), "mad": r2(mad), "p10": r2(pct(vals, .1)), "p90": r2(pct(vals, .9)), "n": len(vals),
        })
    return rows


# --- step 11: scores ------------------------------------------------------------

def satellite_scores(obs):
    """{zone_id: [(datetime, z, low_confidence, row_id, value, median)]} for every clear chlorophyll pass."""
    sat = satellite_rows(obs, "chl_a")
    by_zone = defaultdict(list)
    for r in sat:
        by_zone[r["zone_id"]].append(r)
    out = defaultdict(list)
    for zone_id, rows in by_zone.items():
        for r in rows:
            t = ts(r["observed_at"])
            ref = [x["value"] for x in rows
                   if doy_distance(ts(x["observed_at"]).date(), t.date()) <= WINDOW_DAYS
                   and abs((ts(x["observed_at"]) - t).days) > EXCLUDE_DAYS]
            if len(ref) < 3:
                continue
            med, _, sigma = robust(ref)
            out[zone_id].append((t, (r["value"] - med) / sigma, len(ref) < MIN_REF, r["id"], r["value"], med))
    for v in out.values():
        v.sort()
    return out


def buoy_scores(readings, nodes):
    """{zone_id: [(hour, z, z_chl, z_do, node)]}: hourly z per buoy, kept only if 2 hours in a row agree."""
    by_node = defaultdict(list)
    for r in readings:
        by_node[r["node_id"]].append(r)
    zone_of = {n["id"]: n["zone_id"] for n in nodes}
    out = defaultdict(list)
    for node, rows in by_node.items():
        rows.sort(key=lambda r: r["observed_at"])
        start = ts(rows[0]["observed_at"])
        hourly = defaultdict(list)
        for r in rows:
            t = ts(r["observed_at"])
            hourly[t.replace(minute=0, second=0)].append(r)
        hours = sorted(hourly)
        mean = {h: {k: st.fmean(x[k] for x in hourly[h] if x[k] is not None)
                    for k in ("chlorophyll_ug_l", "dissolved_oxygen_mg_l")} for h in hours}
        base_hours = [h for h in hours if h < start + timedelta(hours=BUOY_BASE_HOURS)]
        _, _, chl_sigma = robust([mean[h]["chlorophyll_ug_l"] for h in base_hours])
        chl_med = st.median([mean[h]["chlorophyll_ug_l"] for h in base_hours])
        do_by_hour = defaultdict(list)
        for h in base_hours:
            do_by_hour[h.hour].append(mean[h]["dissolved_oxygen_mg_l"])
        do_all = [mean[h]["dissolved_oxygen_mg_l"] - st.median(do_by_hour[h.hour]) for h in base_hours]
        _, _, do_sigma = robust(do_all)
        do_sigma = max(do_sigma, 0.3)
        raw = []
        for h in hours:
            z_chl = (mean[h]["chlorophyll_ug_l"] - chl_med) / chl_sigma
            z_do = (st.median(do_by_hour[h.hour]) - mean[h]["dissolved_oxygen_mg_l"]) / do_sigma
            raw.append((h, max(z_chl, z_do), z_chl, z_do))
        for i, (h, z, z_chl, z_do) in enumerate(raw):
            sustained = min(z, raw[i - 1][1]) if i else z
            out[zone_of[node]].append((h, sustained, z_chl, z_do, node))
    return out


def level_of(sat_z, low_conf, buoy_z) -> tuple[str, float | None]:
    scores = [s for s in (sat_z, buoy_z) if s is not None]
    if not scores:
        return "unknown", None
    score = max(scores)
    if sat_z is not None and buoy_z is not None and sat_z > YELLOW and buoy_z > YELLOW:
        return "red", score
    if score > RED:
        if buoy_z is None and low_conf:
            return "yellow", score
        return "red", score
    if score > YELLOW:
        return "yellow", score
    return "green", score


def daily_status(zones, sat, buoy, first: date, last: date):
    """{(zone_id, day): dict} for every day."""
    status = {}
    for z in zones:
        zs = sat.get(z["id"], [])
        zb = buoy.get(z["id"], [])
        bday = defaultdict(list)
        for h, s, *_ in zb:
            bday[h.date()].append(s)
        d = first
        while d <= last:
            recent = [x for x in zs if 0 <= (d - x[0].date()).days < SAT_VALID_DAYS]
            s = recent[-1] if recent else None
            b = max(bday[d]) if bday.get(d) else None
            level, score = level_of(s[1] if s else None, s[2] if s else False, b)
            status[(z["id"], d)] = {
                "level": level, "score": r2(score), "satellite_score": r2(s[1]) if s else None,
                "buoy_score": r2(b), "satellite_day": s[0].date().isoformat() if s else None,
                "low_confidence": bool(s and s[2]), "sat": s,
            }
            d += timedelta(days=1)
    return status


# --- step 12-14: cases --------------------------------------------------------

def episodes(zones, status, first, last):
    """Lists of anomalous days per episode, with the lake quiet for QUIET_DAYS between episodes."""
    eps, cur, quiet = [], None, 0
    d = first
    while d <= last:
        hot = [z["id"] for z in zones if status[(z["id"], d)]["level"] in ("yellow", "red")]
        if hot:
            if cur is None:
                cur = []
                eps.append(cur)
            cur.append(d)
            quiet = 0
        elif cur is not None:
            quiet += 1
            if quiet >= QUIET_DAYS:
                cur, quiet = None, 0
        d += timedelta(days=1)
    return eps


def first_trigger(zone_id, days, status, buoy) -> tuple[datetime, str]:
    """Exact time the episode was first seen in this zone, and by what."""
    for d in days:
        s = status[(zone_id, d)]
        if s["level"] not in ("yellow", "red"):
            continue
        cands = []
        if s["sat"] and s["sat"][1] > YELLOW:
            cands.append((s["sat"][0], "satellite"))
        for h, z, *_ in buoy.get(zone_id, []):
            if h.date() == d and z > YELLOW:
                cands.append((h, "buoy"))
                break
        if cands:
            return min(cands)
    d = days[0]
    return datetime(d.year, d.month, d.day, 12, tzinfo=UTC), "satellite"


def rain_before(obs, t: datetime, days=3) -> float:
    return round(sum(r["value"] for r in obs if r["parameter"] == "precipitation" and r["source"] in ("noaa_ghcn", "open_meteo")
                     and t - timedelta(days=days) <= ts(r["observed_at"]) <= t), 1)


def build_cases(lake_id, zones, points, nodes, obs, readings, events, status, buoy, eps):
    zone_by_id = {z["id"]: z for z in zones}
    weather = [r for r in obs if r["source"] in ("noaa_ghcn", "open_meteo")]
    scenario_zone = next(n["zone_id"] for n in nodes if n["id"] == SCENARIO_NODE)
    drafts = []
    for days in eps:
        peak = {}
        for z in zones:
            levels = [status[(z["id"], d)] for d in days]
            hot = [s for s in levels if s["level"] in ("yellow", "red")]
            if hot:
                peak[z["id"]] = max(hot, key=lambda s: (s["level"] == "red", s["score"] or 0))
        zone_id = max(peak, key=lambda k: (peak[k]["level"] == "red", peak[k]["score"] or 0))
        best = peak[zone_id]
        opened, trigger = first_trigger(zone_id, days, status, buoy)
        confirmed = any(status[(zone_id, d)]["satellite_score"] is not None and status[(zone_id, d)]["buoy_score"] is not None
                        and status[(zone_id, d)]["satellite_score"] > YELLOW and status[(zone_id, d)]["buoy_score"] > YELLOW
                        for d in days)
        has_buoy = any(status[(zone_id, d)]["buoy_score"] is not None for d in days)
        scenario = zone_id == scenario_zone and days[-1] >= SCENARIO_ONSET >= days[0] - timedelta(days=2)
        drafts.append({"days": days, "zone_id": zone_id, "peak": peak, "best": best, "opened": opened,
                       "trigger": trigger, "confirmed": confirmed, "has_buoy": has_buoy, "scenario": scenario})

    # Case numbers are sequential; the buoy scenario keeps its demo name A-17.
    scen = next((i for i, c in enumerate(drafts) if c["scenario"]), None)
    offset = 17 - scen if scen is not None and scen < 17 else 1
    cases, evidence, alerts, priorities = [], [], [], []
    for i, c in enumerate(drafts):
        cid = f"A-{i + offset:02d}"
        zone = zone_by_id[c["zone_id"]]
        level = c["best"]["level"]
        opened = c["opened"]
        if level == "red" and c["confirmed"]:
            action = "sample_48h"
        elif level == "red":
            action = "check_buoy_then_sample"
        else:
            action = "watch_next_pass"

        # step 14: rank the sampling points
        open_day = opened.date()
        rain = rain_before(obs, opened)
        earlier = defaultdict(int)
        for prev in cases:
            earlier[prev["zone_id"]] += 1
        ranked = []
        for p in points:
            zs = status[(p["zone_id"], open_day)]["score"] or 0
            reasons = []
            score = 0.5 * min(max(zs, 0), 6) / 6
            if zs > YELLOW:
                reasons.append({"code": "zone_anomaly", "score": round(zs, 1)})
            if p["code"] == INFLOW_POINT:
                score += 0.2
                reasons.append({"code": "near_inflow"})
            if rain >= 5:
                score += 0.15 * min(rain / 20, 1)
                reasons.append({"code": "after_rain", "mm": rain})
            if earlier[p["zone_id"]]:
                score += 0.15 * min(earlier[p["zone_id"]] / 3, 1)
                reasons.append({"code": "history", "n": earlier[p["zone_id"]]})
            ranked.append((round(score, 3), p, reasons))
        ranked.sort(key=lambda x: (-x[0], x[1]["code"]))
        top = ranked[0][1]["code"]
        for rank, (score, p, reasons) in enumerate(ranked, 1):
            i18n = {lang: [M.REASONS[r["code"]][lang].format(**{k: v for k, v in r.items() if k != "code"}) for r in reasons]
                    for lang in M.LANGS}
            priorities.append({"id": f"{cid}-{p['code'].lower()}", "case_id": cid, "sampling_point_id": p["id"],
                               "rank": rank, "score": score, "reasons": reasons, "i18n": i18n})

        names = M.ZONE_NAMES[zone["code"]]
        i18n = {lang: {"title": M.TITLE[lang].format(zone=names[lang]),
                       "action": M.ACTIONS[action][lang].format(point=top)} for lang in M.LANGS}
        last_day = c["days"][-1]
        is_open = c["scenario"]  # the demo case waits for review; earlier ones closed when the lake went quiet
        cases.append({
            "id": cid, "lake_id": lake_id, "zone_id": zone["id"], "opened_at": iso(opened), "level": level,
            "score": c["best"]["score"], "status": "open" if is_open else "closed",
            "title": i18n["en"]["title"], "recommended_action": i18n["en"]["action"],
            "model_output": {
                "trigger": c["trigger"], "confirmed_by_buoy": c["confirmed"], "action_code": action,
                "low_confidence": c["best"]["low_confidence"],
                "zones": {zid: {"level": s["level"], "score": s["score"], "satellite_score": s["satellite_score"],
                                "buoy_score": s["buoy_score"]} for zid, s in sorted(c["peak"].items())},
                "first_day": c["days"][0].isoformat(), "last_day": last_day.isoformat(),
                "rain_3d_mm": rain,
            },
            "i18n": i18n,
            "closed_at": None if is_open else iso(datetime(last_day.year, last_day.month, last_day.day, tzinfo=UTC)
                                                   + timedelta(days=QUIET_DAYS)),
            "simulated": c["has_buoy"] and c["confirmed"] or c["trigger"] == "buoy",
        })

        # evidence from the case zone within -48 h / +48 h of opening (plus the peak pass)
        lo, hi = opened - timedelta(hours=48), opened + timedelta(hours=48)
        ev = []
        zone_sats = [s["sat"] for s in (status[(zone["id"], d)] for d in c["days"]) if s["sat"]]
        sat_ids = {max(zone_sats, key=lambda x: x[1])[3]} if zone_sats else set()  # the peak pass
        for r in obs:
            if r["id"] in sat_ids or (r["source"] == "sentinel2" and r["zone_id"] == zone["id"] and r["parameter"] == "chl_a"
                                      and r["quality"] == "ok" and lo <= ts(r["observed_at"]) <= hi):
                sat = next(x for d in c["days"] for x in [status[(zone["id"], d)]["sat"]] if x and x[3] == r["id"]) \
                    if r["id"] in sat_ids else None
                note = f"Sentinel-2 {r['observed_at'][:10]}: chlorophyll-a estimate {r['value']} ug/L"
                if sat:
                    note += f", usual {sat[5]:.1f} ug/L, score {sat[1]:.1f}"
                ev.append(("observation", r["id"], note, ts(r["observed_at"])))
        zone_nodes = {n["id"] for n in nodes if n["zone_id"] == zone["id"]}
        window = [r for r in readings if r["node_id"] in zone_nodes and lo <= ts(r["observed_at"]) <= hi]
        buoy_hot = any(z > YELLOW and lo <= h <= hi for h, z, *_ in buoy.get(zone["id"], []))
        if window and buoy_hot:
            low = min(window, key=lambda r: r["dissolved_oxygen_mg_l"])
            high = max(window, key=lambda r: r["chlorophyll_ug_l"])
            ev.append(("node_reading", low["id"], f"{low['node_id']}: dissolved oxygen down to {low['dissolved_oxygen_mg_l']} mg/L", ts(low["observed_at"])))
            ev.append(("node_reading", high["id"], f"{high['node_id']}: chlorophyll up to {high['chlorophyll_ug_l']} ug/L", ts(high["observed_at"])))
        scum = [e for e in events if e["node_id"] in zone_nodes and e["label"] == "surface_scum" and lo <= ts(e["observed_at"]) <= hi]
        if scum:
            e = scum[0]
            ev.append(("node_event", e["id"], f"{e['node_id']} camera: surface scum, confidence {e['confidence']}", ts(e["observed_at"])))
        heat = [r for r in weather if r["parameter"] == "air_temp_max" and opened - timedelta(days=3) <= ts(r["observed_at"]) <= opened]
        if heat:
            h = max(heat, key=lambda r: r["value"])
            if h["value"] >= 30:
                ev.append(("observation", h["id"], f"Heat before the bloom: {h['value']} degC at Galați on {h['observed_at'][:10]}", ts(h["observed_at"])))
        for k, (table, ref, note, _) in enumerate(sorted(ev, key=lambda x: x[3]), 1):
            evidence.append({"id": f"{cid}-e{k}", "case_id": cid, "ref_table": table, "ref_id": ref, "note": note})

        if level == "red":
            msg = f"LakeNexus RED, Brateș {zone['code']} {zone['name_en']}: {i18n['en']['action']} Case {cid}."
            for ch in ("sms", "email"):
                alerts.append({"id": f"{cid}-{ch}", "case_id": cid, "channel": ch, "recipient": "Lake manager (on duty)",
                               "sent_at": iso(opened + timedelta(minutes=5)), "message": msg,
                               "status": "simulated", "simulated": True})
    return cases, evidence, alerts, priorities


# --- step 15 / 15b: KPIs -------------------------------------------------------

def calibration(sat, readings, nodes):
    """Leave-one-out linear calibration of satellite chlorophyll against buoy chlorophyll."""
    node_zone = {n["id"]: n["zone_id"] for n in nodes}
    pairs = []
    for node, zone_id in node_zone.items():
        rs = [r for r in readings if r["node_id"] == node]
        if not rs:
            continue
        for t, _, _, _, value, _ in sat.get(zone_id, []):
            near = [r["chlorophyll_ug_l"] for r in rs if abs((ts(r["observed_at"]) - t).total_seconds()) <= 3600]
            if near:
                pairs.append((value, st.fmean(near)))
    if len(pairs) < 3:
        return None
    before = st.fmean(abs(s - b) for s, b in pairs)
    errs = []
    for i, (s, b) in enumerate(pairs):
        rest = pairs[:i] + pairs[i + 1:]
        xs, ys = [p[0] for p in rest], [p[1] for p in rest]
        mx, my = st.fmean(xs), st.fmean(ys)
        var = sum((x - mx) ** 2 for x in xs)
        slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / var if var else 0
        errs.append(abs(my + slope * (s - mx) - b))
    return {"pairs": len(pairs), "before": before, "after": st.fmean(errs)}


def next_routine(d: date) -> date:
    r = date(d.year, d.month, ROUTINE_DAY)
    if r < d:
        r = date(d.year + (d.month == 12), d.month % 12 + 1, ROUTINE_DAY)
    return r


def kpis(cases, eps, sat, buoy, readings, nodes, obs):
    out = []
    cal = calibration(sat, readings, nodes)
    if cal:
        out.append({"id": "kpi-calibration", "value": round(cal["after"], 1), "value_before": round(cal["before"], 1),
                    "unit": "ug/L", "simulated": True,
                    "method": f"Mean error of the satellite chlorophyll estimate against the buoy, before and after a linear "
                              f"correction learned from the other buoy matchups (leave-one-out, {cal['pairs']} matchups "
                              f"within 1 h of a clear pass). Buoy values are simulated."})
    real = [(c, days) for c, days in zip(cases, eps) if c["model_output"]["trigger"] == "satellite"]
    if real:
        gains = [(next_routine(ts(c["opened_at"]).date()) - ts(c["opened_at"]).date()).days for c, _ in real]
        out.append({"id": "kpi-days-earlier", "value": round(st.fmean(gains), 1), "value_before": None, "unit": "days",
                    "simulated": False,
                    "method": f"For the {len(real)} episodes found in 12 months of real Sentinel-2 data: days between our "
                              f"detection and the next routine monthly visit (assumed on day {ROUTINE_DAY} of each month)."})
        caught = sum(any(d.day == ROUTINE_DAY for d in days) for _, days in real)
        out.append({"id": "kpi-episodes-caught", "value": len(real), "value_before": caught, "unit": "episodes",
                    "simulated": False,
                    "method": "Anomaly episodes in 12 months of real Sentinel-2 data that LakeNexus flags, against those "
                              f"that a monthly routine visit (day {ROUTINE_DAY}) would have sampled while still anomalous."})
        targeted = sum(c["level"] == "red" for c, _ in real) + sum(c["level"] == "yellow" for c, _ in real)
        out.append({"id": "kpi-samples", "value": targeted, "value_before": 12 * ROUTINE_POINTS, "unit": "samples/year",
                    "simulated": False,
                    "method": f"One targeted sample per flagged episode, against {ROUTINE_POINTS} points sampled every month."})
    scen = next((c for c in cases if c["status"] == "open"), None)
    if scen:
        zone_id = scen["zone_id"]
        first_buoy = min((h for h, z, *_ in buoy.get(zone_id, []) if z > YELLOW), default=None)
        first_sat = min((t for t, z, *_ in sat.get(zone_id, []) if z > YELLOW and t >= ts(scen["opened_at"])), default=None)
        if first_buoy and first_sat:
            out.append({"id": "kpi-buoy-lead", "value": round((first_sat - first_buoy).total_seconds() / 3600),
                        "value_before": None, "unit": "hours", "simulated": True,
                        "method": f"Time from the first sustained buoy anomaly in case {scen['id']} to the first satellite "
                                  "pass that confirmed it. Buoy data are simulated; the satellite pass is real."})
    clear_days = {r["observed_at"][:10] for r in obs if r["source"] == "sentinel2" and r["quality"] == "ok"}
    out.append({"id": "kpi-clear-passes", "value": len(clear_days), "value_before": 12, "unit": "days",
                "simulated": False,
                "method": "Days in 12 months with at least one zone clear in Sentinel-2, against 12 monthly field visits."})
    for k in out:
        k["i18n"] = M.KPI_LABELS[k["id"]]
    return out


# --- report ---------------------------------------------------------------------

def report(baselines, cases, kpi_rows, readings, nodes, zones) -> str:
    zone_code = {z["id"]: z["code"] for z in zones}
    lines = ["# LakeNexus analysis results", "",
             "Generated by `python pipeline/analyse.py`; do not edit by hand. Method: see the top of `pipeline/analyse.py`.", "",
             "## Headline numbers", "", "| Number | Value | Compared with | Simulated? | How |", "|---|---|---|---|---|"]
    for k in kpi_rows:
        before = "" if k["value_before"] is None else f"{k['value_before']:g}"
        lines.append(f"| {k['i18n']['en']} | **{k['value']:g}** {k['unit']} | {before} | {'yes' if k['simulated'] else 'no'} | {k['method']} |")
    lines += ["", "## Cases opened by the engine", "", "| Case | Opened (UTC) | Zone | Level | Score | Trigger | Next step |", "|---|---|---|---|---|---|---|"]
    for c in cases:
        mo = c["model_output"]
        lines.append(f"| {c['id']} | {c['opened_at'][:16].replace('T', ' ')} | {zone_code[c['zone_id']]} | {c['level']}"
                     f"{' (low confidence)' if mo['low_confidence'] else ''} | {c['score']} | {mo['trigger']}"
                     f"{', confirmed by buoy' if mo['confirmed_by_buoy'] else ''} | {c['recommended_action']} |")
    lines += ["", "## Baseline check against the organisers' published data", "",
              "Normal buoy readings (simulated, outside the bloom) against the summer values in the published studies of the "
              "ProCleanLakes database. The simulator's conductivity and pH were set from this check.", "",
              "| Parameter | Published, June-Sep (median, 10-90 %) | n | Simulated buoys, normal days (median) |", "|---|---|---|---|"]
    normal = [r for r in readings if not (r["node_id"] == SCENARIO_NODE and r["observed_at"] >= "2026-08-20T15")]
    for b in (x for x in baselines if x["source"] == "organiser"):
        col = next(c for p, _, c in ORGANISER_CHECK if p == b["parameter"])
        sim = st.median(r[col] for r in normal if r[col] is not None)
        lines.append(f"| {b['parameter']} ({b['unit']}) | {b['median']:g} ({b['p10']:g}-{b['p90']:g}) | {b['n']} | {sim:.2f} |")
    lines += ["", "The published data hold no chlorophyll-a for Brateș, so the satellite chlorophyll baseline cannot be "
              "checked against field values yet (question for the organisers).", "",
              "## Satellite chlorophyll baseline per zone (median ug/L, estimate)", "",
              "| Month | " + " | ".join(z["code"] for z in zones) + " |", "|---|" + "---|" * len(zones)]
    for m in range(1, 13):
        cells = []
        for z in zones:
            b = next((x for x in baselines if x["zone_id"] == z["id"] and x["parameter"] == "chl_a" and x["month"] == m), None)
            cells.append(f"{b['median']:g} (n={b['n']})" if b else "-")
        lines.append(f"| {m:02d} | " + " | ".join(cells) + " |")
    return "\n".join(lines) + "\n"


# --- main -------------------------------------------------------------------------

def build() -> tuple[dict[str, list[dict]], str]:
    # Lake Brateș, the lake with buoys; other lakes (Zaghen) get their own script
    lake_id = LAKE_ID
    zones = [z for z in read_rows("zone") if z["lake_id"] == lake_id]
    points = [p for p in read_rows("sampling_point") if p["lake_id"] == lake_id]
    nodes = read_rows("node")
    obs = [o for o in read_rows("observation") if o.get("lake_id") in (lake_id, None)]
    readings = read_rows("node_reading")
    events = read_rows("node_event")

    baselines = monthly_baselines(obs, zones, lake_id) + organiser_baselines(obs, lake_id)
    sat = satellite_scores(obs)
    buoy = buoy_scores(readings, nodes)
    s2_days = sorted(ts(r["observed_at"]).date() for r in satellite_rows(obs, "chl_a"))
    first, last = s2_days[0], s2_days[-1] + timedelta(days=SAT_VALID_DAYS - 1)
    status = daily_status(zones, sat, buoy, first, last)
    eps = episodes(zones, status, first, last)
    cases, evidence, alerts, priorities = build_cases(lake_id, zones, points, nodes, obs, readings, events, status, buoy, eps)

    case_by_zone_day = {}
    for c, days in zip(cases, eps):
        for d in days:
            for zid in c["model_output"]["zones"]:
                case_by_zone_day[(zid, d)] = c["id"]
    zone_code = {z["id"]: z["code"] for z in zones}
    status_rows = [{
        "id": f"st-{zone_code[zid].lower()}-{d.strftime('%Y%m%d')}", "zone_id": zid, "day": d.isoformat(),
        "level": s["level"], "score": s["score"], "satellite_score": s["satellite_score"], "buoy_score": s["buoy_score"],
        "satellite_day": s["satellite_day"], "case_id": case_by_zone_day.get((zid, d)) if s["level"] in ("yellow", "red") else None,
    } for (zid, d), s in sorted(status.items(), key=lambda x: (x[0][1], x[0][0]))]

    kpi_rows = kpis(cases, eps, sat, buoy, readings, nodes, obs)
    tables = {"baseline": baselines, "zone_status": status_rows, "case": cases, "case_evidence": evidence,
              "alert": alerts, "sampling_priority": priorities, "kpi": kpi_rows}
    return tables, report(baselines, cases, kpi_rows, readings, nodes, zones)


def main() -> None:
    tables, text = build()
    # baseline and zone_status also hold other lakes' rows (prefix "zg-"): replace only ours
    own_prefix = {"baseline": "bl-", "zone_status": "st-"}
    for name, rows in tables.items():
        if name in own_prefix:
            path = write_rows(name, [r for r in read_rows(name) if not r["id"].startswith(own_prefix[name])] + rows, meta=META)
        else:
            path = write_rows(name, rows, meta=META)
        print(f"{path.relative_to(ROOT)}: {len(rows)} rows")
    out = ROOT / "docs" / "analysis" / "README.md"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text, encoding="utf-8", newline="\n")
    print(out.relative_to(ROOT))
    for c in tables["case"]:
        print(f"  {c['id']} {c['opened_at'][:16]} {c['zone_id']} {c['level']} {c['score']} {c['model_output']['trigger']}"
              f"{' +buoy' if c['model_output']['confirmed_by_buoy'] else ''}")
    for k in tables["kpi"]:
        print(f"  {k['id']}: {k['value']} (vs {k['value_before']}) {k['unit']}")


if __name__ == "__main__":
    main()
