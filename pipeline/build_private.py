"""Build data/private/confidential.js from the organisers' confidential Brateș rows.

The ProCleanLakes organisers (Alexandru, Dec 2026) allowed the unpublished monitoring rows of
"Database PCL_HackatonVersion.xlsx" to be used in the demo on one condition: they are NOT made public.
So this file lives only in data/private/ (git-ignored): it is never on GitHub Pages, never in
data/tables/ or data/exports/, and never in the offline zip unless make_offline_package.py is run
with --with-confidential (for the demo laptop only).

The dashboard loads it only in the Manager and Researcher views (never in the Public view) and shows
the numbers on screen, marked confidential, with no download button.

Input:  data/private/pcl_confidential.json   (written by import_pcl_database.py)
Output: data/private/confidential.js         (window.LW_PRIVATE = {...})

Run:  python pipeline/build_private.py
"""
from __future__ import annotations

import json
import statistics
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "private" / "pcl_confidential.json"
OUT = ROOT / "data" / "private" / "confidential.js"

# what the panel shows, in this order: (parameter, unit shown, factor from the table unit)
SHOWN = [
    ("total_p", "µg/L", 1000), ("phosphate_p", "µg/L", 1000), ("total_n", "mg/L", 1),
    ("nitrate_n", "mg/L", 1), ("ammonium_n", "mg/L", 1), ("secchi", "m", 1),
    ("dissolved_oxygen", "mg/L", 1), ("ph", "", 1), ("conductivity", "µS/cm", 1), ("tss", "mg/L", 1),
]
SAMPLE_COLS = ["total_p", "total_n", "secchi", "dissolved_oxygen"]
POINTS = {"middle of the lake": "centre", "costi village": "costi", "lake dam": "dam"}


def oecd_class(tp_mean_ug: float | None, secchi_mean_m: float | None) -> str | None:
    """OECD (1982) fixed boundaries, annual means: total P and Secchi depth. Worst class of the two."""
    order = ["oligotrophic", "mesotrophic", "eutrophic", "hypertrophic"]
    out = []
    if tp_mean_ug is not None:
        out.append(0 if tp_mean_ug < 10 else 1 if tp_mean_ug < 35 else 2 if tp_mean_ug < 100 else 3)
    if secchi_mean_m is not None:
        out.append(0 if secchi_mean_m > 6 else 1 if secchi_mean_m > 3 else 2 if secchi_mean_m > 1.5 else 3)
    return order[max(out)] if out else None


def r(x: float, nd: int = 2) -> float:
    return round(x, nd)


def build(rows: list[dict]) -> dict:
    by_param = defaultdict(list)
    samples: dict[str, dict] = {}
    for row in rows:
        by_param[row["parameter"]].append(row["value"])
        key = row["id"][: -(len(row["parameter"]) + 1)]
        s = samples.setdefault(key, {"date": row["observed_at"][:10], "point": None, "exact": True})
        ref = row["source_ref"].lower()
        for name, code in POINTS.items():
            if name in ref:
                s["point"] = code
        if row["quality"] != "ok":
            s["exact"] = False
        s[row["parameter"]] = row["value"]

    params = []
    for p, unit, k in SHOWN:
        v = [x * k for x in by_param.get(p, [])]
        if v:
            params.append({"parameter": p, "unit": unit, "n": len(v), "median": r(statistics.median(v), 3),
                           "min": r(min(v), 3), "max": r(max(v), 3)})
    tp = [x * 1000 for x in by_param.get("total_p", [])]
    sd = by_param.get("secchi", [])
    ratios = [s["total_n"] / s["total_p"] for s in samples.values()
              if s.get("total_n") is not None and s.get("total_p")]
    summer_tp = [s["total_p"] * 1000 for s in samples.values() if s.get("total_p") and s["date"][5:7] in ("06", "07", "08", "09")]
    sample_rows = sorted(samples.values(), key=lambda s: (s["date"], s["point"] or ""))
    years = sorted({s["date"][:4] for s in sample_rows})
    return {
        "confidential": True,
        "source": "ProCleanLakes hackathon database (organisers, 2026): 'Confidential data - unpublished' rows, Brateș",
        "condition": "Use in the demo allowed by the organisers on condition it is not made public.",
        "years": f"{years[0]}–{years[-1]}" if years else "",
        "n_samples": len(sample_rows), "n_values": len(rows),
        "points": sorted({s["point"] for s in sample_rows if s["point"]}),
        "trophic": {
            "tp_mean_ug": r(statistics.mean(tp), 0) if tp else None,
            "tp_median_ug": r(statistics.median(tp), 0) if tp else None,
            "tp_summer_median_ug": r(statistics.median(summer_tp), 0) if summer_tp else None,
            "secchi_mean_m": r(statistics.mean(sd), 2) if sd else None,
            "np_median": r(statistics.median(ratios), 1) if ratios else None,
            "class": oecd_class(statistics.mean(tp) if tp else None, statistics.mean(sd) if sd else None),
        },
        "params": params,
        "samples": [{"date": s["date"], "point": s["point"], "exact": s["exact"],
                     **{c: (r(s[c] * 1000, 0) if c == "total_p" else r(s[c], 2)) if s.get(c) is not None else None
                        for c in SAMPLE_COLS}} for s in sample_rows],
    }


def main() -> int:
    if not SRC.exists():
        print(f"{SRC.relative_to(ROOT)} not found: run import_pcl_database.py with the Excel first; nothing written")
        return 0
    data = build(json.loads(SRC.read_text(encoding="utf-8"))["rows"])
    OUT.write_text("// CONFIDENTIAL - ProCleanLakes unpublished monitoring. Demo only; never publish or commit.\n"
                   "window.LW_PRIVATE = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
                   encoding="utf-8")
    t = data["trophic"]
    print(f"{OUT.relative_to(ROOT)}: {data['n_samples']} samples, {data['years']}, "
          f"TP mean {t['tp_mean_ug']} µg/L, Secchi mean {t['secchi_mean_m']} m, N:P {t['np_median']} -> {t['class']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
