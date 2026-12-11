"""Bloom risk for the next 1-5 days per zone (experimental).

A simple, open rule, not a trained model. For a zone, on the day the forecast is issued:

  level  = latest satellite score of the zone (last 20 days) / 3.5, between 0 and 1
  trend  = rise of the score since the pass before, / 2, between 0 and 1
  warm   = mean daily maximum air temperature up to that day, 20 degC -> 0, 30 degC -> 1
  dry    = 1 - rain of the 3 days up to that day / 10 mm

  risk(day k) = 0.35 level e^(-k/6) + 0.25 trend e^(-k/6) + 0.25 warm + 0.15 dry

high from 0.50, medium from 0.40. The browser uses the same numbers (window.LAKEWATCH_DATA.forecast.rule)
for the live forecast with Open-Meteo weather. In the replay the "forecast" weather is the weather that was
measured at Galați (NOAA GHCN), so the replay is a best case for the weather part.

backtest(): on every day a zone is green, does a high risk in the next 5 days come before the zone turns
amber or red within those 5 days?
"""
from __future__ import annotations

import math
from datetime import date, timedelta

RULE = {
    "weights": {"level": 0.35, "trend": 0.25, "warm": 0.25, "dry": 0.15},
    "decay_days": 6, "level_full": 3.5, "trend_full": 2.0, "warm_from": 20.0, "warm_to": 30.0,
    "dry_mm": 10.0, "rain_days": 3, "pass_window_days": 20, "high": 0.50, "medium": 0.40, "horizon": 5,
}


def _clip(x: float) -> float:
    return max(0.0, min(1.0, x))


def pass_scores(status_rows: list[dict]) -> dict[str, dict[str, float]]:
    """{zone_id: {satellite_day: satellite score}}"""
    out: dict[str, dict[str, float]] = {}
    for r in status_rows:
        if r.get("satellite_day") and r.get("satellite_score") is not None:
            out.setdefault(r["zone_id"], {})[r["satellite_day"]] = r["satellite_score"]
    return out


def inputs(passes: dict[str, float], issued: date) -> dict:
    recent = sorted((d, s) for d, s in passes.items()
                    if d <= issued.isoformat() and (issued - date.fromisoformat(d)).days <= RULE["pass_window_days"])
    if not recent:
        return {"score": None, "rise": None, "pass_day": None}
    s_now = recent[-1][1]
    s_prev = recent[-2][1] if len(recent) > 1 else s_now
    return {"score": round(s_now, 2), "rise": round(s_now - s_prev, 2), "pass_day": recent[-1][0]}


def risk(inp: dict, tmax: list[float | None], rain: list[float | None], k: int) -> dict:
    """tmax and rain: daily values for days 1..horizon after the issue day (index 0 = day 1); rain also needs the
    rain_days - 1 days before day 1 in front, so rain[i + rain_days - 1] is day i + 1."""
    w = RULE["weights"]
    fade = math.exp(-k / RULE["decay_days"])
    level = _clip((inp["score"] or 0) / RULE["level_full"]) * fade
    trend = _clip((inp["rise"] or 0) / RULE["trend_full"]) * fade
    t = [x for x in tmax[:k] if x is not None]
    warm = _clip((sum(t) / len(t) - RULE["warm_from"]) / (RULE["warm_to"] - RULE["warm_from"])) if t else 0.0
    n = RULE["rain_days"]
    r = [x for x in rain[k - 1:k - 1 + n] if x is not None]
    dry = 1 - _clip(sum(r) / RULE["dry_mm"]) if r else 0.0
    value = w["level"] * level + w["trend"] * trend + w["warm"] * warm + w["dry"] * dry
    lvl = "high" if value >= RULE["high"] else "medium" if value >= RULE["medium"] else "low"
    return {"risk": round(value, 2), "level": lvl,
            "parts": {"level": round(w["level"] * level, 2), "trend": round(w["trend"] * trend, 2),
                      "warm": round(w["warm"] * warm, 2), "dry": round(w["dry"] * dry, 2)}}


def weather_window(weather: dict[str, dict], issued: date) -> tuple[list, list]:
    h, n = RULE["horizon"], RULE["rain_days"]
    tmax = [weather.get((issued + timedelta(days=i)).isoformat(), {}).get("air_temp_max") for i in range(1, h + 1)]
    rain = [weather.get((issued + timedelta(days=i)).isoformat(), {}).get("precipitation") for i in range(2 - n, h + 1)]
    return tmax, rain


def forecast(status_rows: list[dict], weather: dict[str, dict], zone_ids: list[str], issued: date) -> dict:
    passes = pass_scores(status_rows)
    tmax, rain = weather_window(weather, issued)
    out = {"issued": issued.isoformat(), "days": [(issued + timedelta(days=k)).isoformat() for k in range(1, RULE["horizon"] + 1)],
           "tmax": tmax, "rain": rain[RULE["rain_days"] - 1:], "zones": {}}
    for z in zone_ids:
        inp = inputs(passes.get(z, {}), issued)
        out["zones"][z] = {"inputs": inp, "days": [risk(inp, tmax, rain, k) for k in range(1, RULE["horizon"] + 1)]}
    return out


def backtest(status_rows: list[dict], weather: dict[str, dict], zone_ids: list[str]) -> dict:
    status = {(r["zone_id"], r["day"]): r["level"] for r in status_rows}
    passes = pass_scores(status_rows)
    days = sorted({r["day"] for r in status_rows})
    tp = fp = fn = tn = 0
    for z in zone_ids:
        for ds in days:
            if status.get((z, ds)) in ("yellow", "red"):
                continue
            d0 = date.fromisoformat(ds)
            future = [status.get((z, (d0 + timedelta(days=k)).isoformat())) for k in range(1, RULE["horizon"] + 1)]
            if None in future:
                continue
            truth = any(lv in ("yellow", "red") for lv in future)
            tmax, rain = weather_window(weather, d0)
            inp = inputs(passes.get(z, {}), d0)
            pred = any(risk(inp, tmax, rain, k)["level"] == "high" for k in range(1, RULE["horizon"] + 1))
            tp += truth and pred
            fp += (not truth) and pred
            fn += truth and not pred
            tn += (not truth) and not pred
    n = tp + fp + fn + tn
    return {"zone_days": n, "warnings": tp + fp, "warnings_right": tp, "onsets": tp + fn, "onsets_warned": tp,
            "precision": round(tp / (tp + fp), 2) if tp + fp else None,
            "recall": round(tp / (tp + fn), 2) if tp + fn else None,
            "base_rate": round((tp + fn) / n, 3) if n else None}
