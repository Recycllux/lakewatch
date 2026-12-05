"""Section D checks: the dashboard bundle is current, complete and translated."""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import build_bundle  # noqa: E402
from lakewatch_data.tables import ROOT  # noqa: E402


def _loaded(html):
    """What a page loads: drops comments, the SEO metadata block (URLs that are never fetched) and the
    pre-rendered English copy for crawlers (its source links are only followed when clicked)."""
    html = re.sub(r"<!-- seo:start -->.*?<!-- seo:end -->", "", html, flags=re.S)
    html = re.sub(r"<!--pre-->.*?<!--/pre-->", "", html, flags=re.S)
    return re.sub(r"<!--.*?-->", "", html, flags=re.S)

INDEX = ROOT / "index.html"


def bundle():
    return build_bundle.build()


def test_bundle_file_is_current():
    assert build_bundle.OUT.read_text(encoding="utf-8") == build_bundle.render(bundle()), \
        "run pipeline/build_bundle.py"


def test_case_a17_on_22_august():
    b = bundle()
    assert b["case"]["id"] == "A-17"
    assert b["as_of_local"].startswith("2026-08-22")
    assert "22 Aug" in b["lake"]["passMeta"]
    assert b["text"]["camTime"].startswith("22 Aug")


def test_every_text_has_six_languages():
    b = bundle()
    keys = {row[0] for row in b["i18n"]}
    assert all(len(row) == 6 and all(row) for row in b["i18n"])
    # every string with words is translated as a whole, or segment by segment around " · "
    def covered(s):
        s = re.sub(r"^[▲■●↑↓→]\s*", "", s)
        return s in keys or all(re.sub(r"^[▲■●↑↓→]\s*", "", p) in keys or not re.search(r"[a-z]{3}", p)
                                for p in s.split(" · "))
    texts = [v for k, v in b["text"].items() if re.search(r"[a-z]{3}", v)]
    texts += [p["title"] for p in b["priorities"]] + [p["sub"] for p in b["priorities"]]
    texts += [z["text"] for z in b["lake"]["zones"]] + [z["detail"] for z in b["lake"]["zones"]]
    texts += [s["note"] for s in b["lake"]["samples"]] + [b["lake"]["passMeta"]]
    missing = [t for t in texts if not covered(t)]
    # passMeta's first two parts are translated by the dashboard's own table
    missing = [t for t in missing if not t.startswith("Sentinel-2 chlorophyll-a")]
    assert not missing, missing


def test_every_data_hook_exists_in_the_page():
    html = INDEX.read_text(encoding="utf-8")
    hooks = set(re.findall(r'data-lw="([A-Za-z]+)"', html))
    assert set(bundle()["text"]) <= hooks
    assert '<script src="data/bundle.js"></script>' in html


def test_bundle_is_plain_javascript_assignment():
    text = build_bundle.OUT.read_text(encoding="utf-8")
    body = text[text.index("window.LAKEWATCH_DATA = ") + len("window.LAKEWATCH_DATA = "):].rstrip().rstrip(";")
    assert json.loads(body)["case"]["id"] == "A-17"


def test_ui_texts_have_six_languages_and_same_placeholders():
    from lakewatch_data.messages import LANGS
    ui = bundle()["ui"]
    for key, by_lang in ui.items():
        if key in ("months", "months_full"):
            assert all(len(by_lang[lang]) == 12 for lang in LANGS)
            continue
        assert set(by_lang) == set(LANGS), key
        holes = {lang: sorted(re.findall(r"\{(\w+)\}", by_lang[lang])) for lang in LANGS}
        assert len({tuple(h) for h in holes.values()}) == 1, (key, holes)


def test_timeline_is_consistent():
    tl = bundle()["timeline"]
    n = len(tl["days"])
    assert n > 300
    for k in ("levels", "scores", "chl", "pass", "case"):
        assert len(tl[k]) == n, k
    assert all(len(lv) == len(tl["zones"]) and set(lv) <= set("rygu") for lv in tl["levels"])
    i = tl["start_index"]
    assert tl["days"][i] == "2026-08-22" and tl["case"][i] == "A-17"


def test_interface_script_is_loaded():
    html = INDEX.read_text(encoding="utf-8")
    assert '<script src="assets/lakewatch-ui.js"></script>' in html
    assert html.index('src="data/bundle.js"') < html.index('src="assets/lakewatch-ui.js"')
    assert "window.LakeWatchAddRows" in html


def test_exports_are_current_and_listed():
    import build_exports
    built = build_exports.build()
    for name, (text, n, _) in built.items():
        path = build_exports.OUT_DIR / name
        assert path.read_text(encoding="utf-8") == text, "run pipeline/build_exports.py"
        assert text.count("\n") == n + 1
    assert [x["file"] for x in bundle()["exports"]] == [f"data/exports/{n}" for n in built]


def test_exports_hold_no_confidential_rows():
    text = " ".join(p.read_text(encoding="utf-8").lower() for p in (ROOT / "data" / "exports").glob("*.csv"))
    assert "confidential" not in text


def test_browser_only_tables_stay_empty_in_the_repository():
    # subscriptions hold phone numbers and e-mail addresses; reports may hold photos of people
    for name in ("subscription", "citizen_report"):
        rows = json.loads((ROOT / "data" / "tables" / f"{name}.json").read_text(encoding="utf-8"))["rows"]
        assert rows == [], f"{name} must not be committed with rows"


def test_public_and_researcher_views_exist():
    js = (ROOT / "assets" / "lakewatch-ui.js").read_text(encoding="utf-8")
    for needle in ('"lw-public"', '"lw-research"', "lakewatch-subscriptions", "lakewatch-reports", "image/jpeg"):
        assert needle in js
    ui = bundle()["ui"]
    for key in ("pub_title", "sub_title", "rep_title", "res_title", "res_explore"):
        assert key in ui


def test_alerts_and_cases_in_bundle_have_every_language():
    from lakewatch_data.messages import LANGS
    b = bundle()
    ids = {c["id"] for c in b["cases"]}
    assert b["alerts"] and all(a["case_id"] in ids for a in b["alerts"])
    for c in b["cases"]:
        assert set(c["title"]) == set(LANGS) and all(c["title"].values())
        assert set(c["action"]) == set(LANGS)


def test_monthly_report_page_and_ready_pdfs():
    html = (ROOT / "report.html").read_text(encoding="utf-8")
    assert '<script src="data/bundle.js"></script>' in html and "window.print()" in html
    reports = bundle()["reports"]
    assert reports, "run node pipeline/print_reports.js 2026-08"
    for f in reports:
        data = (ROOT / f).read_bytes()
        assert data.startswith(b"%PDF") and len(data) > 20_000


def test_zaghen_in_the_bundle_and_pages():
    b = bundle()
    zg = b["lakes"]["zaghen"]
    assert zg["zone_codes"] == ["Z1", "Z2"] and zg["map"]["buoys"] == [] and len(zg["map"]["zoneShapes"]) == 2
    assert len(zg["timeline"]["days"]) > 300 and zg["clear_days"] > 20
    assert any(f.startswith("data/reports/lakewatch-zaghen-") for f in b["reports"])
    page = (ROOT / "new-lake.html").read_text(encoding="utf-8")
    assert '<script src="data/bundle.js"></script>' in page and "onboard_zaghen.py" in page
    assert 'LW.lakes.zaghen' in INDEX.read_text(encoding="utf-8")


def test_bloom_risk_forecast_in_bundle():
    f = bundle()["forecast"]
    assert f["rule"]["horizon"] == 5 and f["zones"] == ["Z1", "Z2", "Z3", "Z4", "Z5"]
    for view in ("replay", "today"):
        v = f[view]
        assert len(v["days"]) == 5 and len(v["tmax"]) == 5 and len(v["rain"]) == 5
        for z in v["zones"].values():
            assert [d["level"] for d in z["days"]] and all(d["level"] in ("low", "medium", "high") for d in z["days"])
    # issued two days before case A-17, and Z1 is already high risk before the case opens (21 Aug)
    r = f["replay"]
    assert r["issued"] == "2026-08-19"
    z1 = r["zones"]["brates-z1"]["days"]
    assert z1[0]["level"] == "high" and r["days"][0] < "2026-08-21"
    # the backtest is reported, and is better than chance
    bt = f["backtest"]
    assert bt["warnings"] > 0 and bt["precision"] > bt["base_rate"]
    assert set(f["live"]) >= {"lat", "lon", "inputs"}


def test_bloom_risk_rule():
    sys.path.insert(0, str(ROOT / "pipeline"))
    from lakewatch_data import bloom_risk as br
    hot, wet = [32.0] * 5, [0.0] * 7
    hi = br.risk({"score": 3.5, "rise": 2.0}, hot, wet, 1)
    lo = br.risk({"score": None, "rise": None}, [10.0] * 5, [20.0] * 7, 1)
    assert hi["level"] == "high" and lo["level"] == "low" and lo["risk"] == 0.0
    # satellite part fades with the days, weather part does not
    assert br.risk({"score": 3.5, "rise": 2.0}, hot, wet, 5)["parts"]["level"] < hi["parts"]["level"]
    assert abs(sum(hi["parts"].values()) - hi["risk"]) < 0.02


def test_impact_counts_only_real_episodes_and_adds_up():
    im = bundle()["impact"]
    real = [e for e in im["episodes"] if not e["simulated"]]
    assert any(e["simulated"] for e in im["episodes"])  # A-17 is shown, not counted
    c = im["costs"]
    for key in ("to_date", "year"):
        t = im[key]
        assert t["cost_routine"] == t["visits"] * c["field_visit"] + t["samples_routine"] * c["lab_sample"]
        assert t["cost_targeted"] == t["episodes"] * (c["field_visit"] + c["lab_sample"])
        assert t["saved"] == t["cost_routine"] - t["cost_targeted"]
        assert t["samples_routine"] == t["visits"] * im["routine_points"]
    assert im["year"]["episodes"] == len(real)
    assert im["year"]["days_earlier"] == sum(e["days_earlier"] for e in real)
    assert all(v["day"].endswith("-15") for v in im["visits"])
    for e in real:
        assert e["detected"] <= e["next_visit"]


def test_forecast_and_impact_screens_exist():
    js = (ROOT / "assets" / "lakewatch-ui.js").read_text(encoding="utf-8")
    for needle in ("api.open-meteo.com", "lw-imp", "cmp_title", "fc_backtest", "im_cost_note"):
        assert needle in js


def test_pollution_sources_name_their_zone_and_reference():
    m = bundle()["map_layers"]
    codes = {"Z1", "Z2", "Z3", "Z4", "Z5"}
    assert set(m["centroids"]) == codes
    for s in m["sources"]:
        assert s["approximate"] is True and s["ref"].startswith("https://") and s["ref_title"]
        assert s["affects"] and set(s["affects"]) <= codes
    ghimia = next(s for s in m["sources"] if s["id"] == "src-ghimia")
    assert ghimia["affects"] == ["Z1"]  # the inflow is at the north-east bay
    ui = bundle()["ui"]
    for s in m["sources"]:
        for part in ("t", "d"):
            assert f"ml_src_{s['kind']}_{part}" in ui
        assert f"ml_act_{s['kind']}" in ui


def test_citizen_report_satellite_check():
    sys.path.insert(0, str(ROOT / "pipeline"))
    from lakewatch_data import map_layers as ml
    passes = [["2026-08-17", 0.9], ["2026-08-22", 5.7], ["2026-09-30", 0.1]]
    assert ml.check(passes, "green_water", "2026-08-21", "2026-12-06")["result"] == "confirmed"
    assert ml.check(passes, "green_water", "2026-08-21", "2026-12-06")["pass_day"] == "2026-08-22"  # nearest
    assert ml.check(passes, "scum", "2026-09-29", "2026-12-06")["result"] == "not_seen"
    assert ml.check(passes, "dead_fish", "2026-08-22", "2026-12-06")["result"] == "cannot_see"
    assert ml.check(passes, "green_water", "2026-07-01", "2026-12-06")["result"] == "no_image"
    assert ml.check(passes, "green_water", "2026-12-05", "2026-12-06")["result"] == "pending"
    # the examples in the bundle are marked, and show every kind of answer except pending
    samples = bundle()["map_layers"]["samples"]
    assert all(r["example"] for r in samples)
    assert {r["check"]["result"] for r in samples} >= {"confirmed", "not_seen", "no_image", "cannot_see"}


def test_map_layer_screens_exist():
    js = (ROOT / "assets" / "lakewatch-ui.js").read_text(encoding="utf-8")
    for needle in ("function satCheck", "ml_layer_sources", "ml_layer_reports", "satCheckText(chk)"):
        assert needle in js


def test_sentinel2_tile_of_a_point():
    sys.path.insert(0, str(ROOT / "pipeline"))
    from lakewatch_data.mgrs import tile_of
    assert tile_of(28.07, 45.48) == "35TNL"   # Brateș, as ingest_sentinel2.py
    assert tile_of(28.83, 45.175) == "35TPL"  # Zaghen, as onboard_zaghen.py
    assert tile_of(26.17, 44.71) == "35TMK"   # Snagov


def test_onboard_lake_rules():
    sys.path.insert(0, str(ROOT / "pipeline"))
    import onboard_lake as ol
    def st(day, ndci, clear=100, water=100, nir=0.02):
        return {"scene": day, "datetime": day + "T09:00:00Z", "tile_cloud": 5, "pixels": 100, "clear": clear,
                "water": water, "ndci": ndci, "nir": nir}
    stats = [st(f"2026-06-{d:02d}", 0.05) for d in (1, 8, 15, 22, 29)] + [st("2026-06-18", 0.30),
             st("2026-06-11", 0.05, clear=30), st("2026-06-12", 0.05, nir=0.2), st("2026-06-13", 0.05, water=5),
             {"scene": "x", "datetime": "2026-06-14T09:00:00Z", "tile_cloud": 90, "skipped": True}]
    ps = {p["day"]: p for p in ol.passes_from(stats)}
    assert "2026-06-13" not in ps and "2026-06-14" not in ps        # too little water; skipped for cloud
    assert ps["2026-06-11"]["quality"] == "cloudy" and ps["2026-06-12"]["quality"] == "suspect"
    assert ps["2026-06-18"]["level"] == "red" and ps["2026-06-01"]["level"] == "green"
    assert ol.summary(list(ps.values()))["red"] == 1


def test_add_lake_page_and_recorded_run():
    page = (ROOT / "add-lake.html").read_text(encoding="utf-8")
    for src in ("data/bundle.js", "assets/vendor/leaflet-1.9.4/leaflet.js", "assets/vendor/geotiff-2.1.3.min.js",
                "data/onboarded/snagov.js", "assets/add-lake.js"):
        assert f'src="{src}"' in page and (ROOT / src).exists()
    rec = json.loads((ROOT / "data" / "onboarded" / "snagov.json").read_text(encoding="utf-8"))
    js = (ROOT / "data" / "onboarded" / "snagov.js").read_text(encoding="utf-8")
    assert json.dumps(rec, ensure_ascii=False) in js
    assert rec["tile"] == "35TMK" and rec["summary"]["clear_passes"] == sum(p["quality"] == "ok" for p in rec["passes"])
    assert "add-lake.html" in (ROOT / "new-lake.html").read_text(encoding="utf-8")
    assert "add-lake.html" in (ROOT / "assets" / "lakewatch-ui.js").read_text(encoding="utf-8")
    eng = (ROOT / "assets" / "add-lake.js").read_text(encoding="utf-8")
    assert "sentinel-cogs.s3.us-west-2.amazonaws.com" in eng and "MIN_WATER_PIXELS = 15" in eng


def test_cost_page_prices_have_a_source_or_are_assumptions():
    from lakewatch_data import costs
    from lakewatch_data.ui_text import UI
    ids = [p["id"] for p in costs.PRICES]
    assert len(ids) == len(set(ids))
    for p in costs.PRICES:
        assert p["group"] in ("classic", "shared", "lake", "buoy")
        assert p["source"] is None or p["source"] == "model" or p["source"].startswith("https://"), p["id"]
        assert isinstance(p["value"], (int, float)) and p["value"] >= 0
        # label, unit and note in all six languages; the English note is the one in costs.py
        for key in ("co_p_" + p["id"], "co_u_" + p["unit"], "co_n_" + p["id"]):
            assert set(UI[key]) == {"en", "ro", "el", "hr", "no", "cs"} and all(UI[key].values()), key
        assert UI["co_n_" + p["id"]]["en"] == p["note"]
    # the impact counter keeps using the same two prices
    assert costs.COSTS_EUR == {"field_visit": costs.P["field_visit"], "lab_sample": costs.P["lab_sample"]}


def test_cost_per_lake_year_adds_up_and_agrees_with_the_impact_counter():
    from lakewatch_data import costs
    b = bundle()
    C, IM = b["costs"], b["impact"]
    vals = {p["id"]: p["value"] for p in C["prices"]}
    assert vals["episodes"] == IM["year"]["episodes"]
    one = C["one"]
    # classic per lake per year = the impact counter's routine year when it spans twelve visits
    assert one["total"]["classic"] == vals["routine_visits"] * (vals["field_visit"] + vals["routine_points"] * vals["lab_sample"])
    assert len(IM["visits"]) == 12 and one["total"]["classic"] == IM["year"]["cost_routine"]
    assert one["lines"]["satellite"]["targeted"] == IM["year"]["cost_targeted"]
    # shared costs shrink per lake as lakes are added; per-lake costs don't
    ten = C["ten"]
    assert ten["total"]["classic"] == one["total"]["classic"]
    assert ten["total"]["satellite"] < one["total"]["satellite"] and ten["total"]["buoys"] < one["total"]["buoys"]
    assert ten["lines"]["buoys"]["hardware"] == one["lines"]["buoys"]["hardware"]
    assert costs.per_lake_year(vals, 1, cloud=False)["lines"]["satellite"]["cloud"] == 12 * (vals["pages"] + vals["sentinel"])
    for k in ("classic", "satellite", "buoys"):
        assert abs(sum(one["lines"][k].values()) - one["total"][k]) < 1e-9


def test_cost_page_exists_offline_and_is_linked():
    page = (ROOT / "cost.html").read_text(encoding="utf-8")
    assert 'src="data/bundle.js"' in page and 'src="assets/cost.js"' in page
    assert "http" not in _loaded(page).replace("http://www.w3.org", "")
    js = (ROOT / "assets" / "cost.js").read_text(encoding="utf-8")
    for line in ("routine_visits", "routine_samples", "targeted", "cloud", "staff", "hardware", "upkeep", "sim", "service"):
        assert f"{line}:" in js
    assert "cost.html" in (ROOT / "new-lake.html").read_text(encoding="utf-8")
    assert "cost.html" in (ROOT / "assets" / "add-lake.js").read_text(encoding="utf-8")
    assert js.count("co_") > 20 and "cost.html" in (ROOT / "assets" / "lakewatch-ui.js").read_text(encoding="utf-8")


ASK_CASES = [
    # (lang, question, expected kind)
    ("en", "How was the lake in August?", "status"), ("ro", "Cum a fost lacul în august?", "status"),
    ("el", "Πώς ήταν η λίμνη τον Αύγουστο;", "status"), ("hr", "Kakvo je bilo jezero u kolovozu?", "status"),
    ("no", "Hvordan var innsjøen i august?", "status"), ("cs", "Jaké bylo jezero v srpnu?", "status"),
    ("ro", "Golful de nord-est în iulie", "status"), ("ro", "Spune-mi despre cazul A-17", "case"),
    ("en", "What is the risk for the next days?", "forecast"), ("ro", "Pot să înot azi?", "swim"),
    ("en", "May I swim today?", "swim"), ("ro", "Cât costă un lac pe an?", "cost"),
    ("ro", "Cum a fost Lacul Zaghen în iunie?", "status"), ("ro", "Toate cazurile", "cases"),
    ("ro", "Cât am economisit?", "impact"), ("ro", "Ce arată geamandurile?", "buoys"),
    ("ro", "Cum e lacul Trichonis?", "other_lake"), ("ro", "Ce faci?", "unknown"),
    ("ro", "22 august", "day"), ("en", "how was the centre in March 2025", "nodata"),
    ("cs", "Jaké bylo jezero v listopadu?", "status"), ("hr", "Kakvo je bilo jezero u listopadu?", "status"),
]


def _ask(cases):
    import shutil
    import subprocess
    import pytest
    if not shutil.which("node"):
        pytest.skip("node is not installed")
    out = subprocess.run(["node", str(ROOT / "pipeline" / "tests" / "ask_cases.js"), json.dumps([[l, q] for l, q, *_ in cases])],
                         capture_output=True, text=True, check=True).stdout
    return [json.loads(line) for line in out.splitlines()]


def test_ask_the_lake_understands_six_languages():
    res = _ask(ASK_CASES)
    for (lang, q, kind), r in zip(ASK_CASES, res):
        assert r["kind"] == kind, (lang, q, r)
        assert not re.search(r"\bas_[a-z_]+\b", r["text"]), r["text"]   # every string translated
    # the six "August" questions give the same numbers
    aug = [r["text"].split(" | ")[0].split(":")[-1] for r in res[:6]]
    assert len({re.sub(r"\D", "", a) for a in aug}) == 1


def test_ask_the_lake_numbers_come_from_the_bundle():
    b = bundle()
    tl = b["timeline"]
    idx = [i for i, d in enumerate(tl["days"]) if d.startswith("2026-08")]
    passes = [i for i in idx if tl["pass"][i] == tl["days"][i] and any(c != "u" for c in tl["levels"][i])]
    zi = tl["zones"].index("Z1")
    top = max((tl["chl"][i][zi], tl["days"][i]) for i in passes if tl["chl"][i][zi] is not None)
    r = _ask([("en", "How was the lake in August 2026?")])[0]
    assert f"August 2026: {len(passes)} clear Sentinel-2 passes" in r["text"]
    assert f"North-east bay: red on" in r["text"] and f"highest chlorophyll-a {top[0]:.1f} µg/L" in r["text"]
    assert "A-17" in r["text"] and "Data" not in r["text"].split(" | ")[0]
    c = _ask([("en", "case A-17")])[0]
    assert "simulated" in c["text"] and "still open" in c["text"]
    cost = _ask([("en", "how much does it cost")])[0]
    assert f"€{b['costs']['one']['total']['classic']:,.0f}" in cost["text"]
    page = INDEX.read_text(encoding="utf-8")
    assert page.index('src="assets/lakewatch-ui.js"') < page.index('src="assets/ask.js"')
    js = (ROOT / "assets" / "ask.js").read_text(encoding="utf-8")
    assert "fetch(" not in js and "XMLHttpRequest" not in js   # answers never leave the browser


def test_case_lifecycle_inputs_match_the_case_confidence():
    b = bundle()
    lc = b["lifecycle"]
    assert lc["case_id"] == b["case"]["id"] and lc["point"] == "S1" and not lc["lab_done"]
    # with no lab yet the lab part counts 0.5, as on the case
    assert round((sum(lc["parts"]) + 0.5) / (len(lc["parts"]) + 1), 2) == b["case"]["confidence"]
    assert lc["usual_chl"] and len(lc["alerts"]) >= 1
    js = (ROOT / "assets" / "lakewatch-ui.js").read_text(encoding="utf-8")
    for step in ('"lc_s1"', '"lc_s2"', '"lc_s3"', '"lc_s4"', '"lc_s5"', "lakewatch-lifecycle", "lifeRows()"):
        assert step in js


def test_presentation_mode_is_offline_and_linked():
    page = (ROOT / "present.html").read_text(encoding="utf-8")
    for src in ("data/bundle.js", "data/onboarded/snagov.js", "assets/ask.js", "assets/present.js"):
        assert f'src="{src}"' in page and (ROOT / src).exists()
    assert "http" not in _loaded(page)
    js = (ROOT / "assets" / "present.js").read_text(encoding="utf-8")
    keys = set(re.findall(r'"(pr_\d+_[a-z]+)"', js))
    from lakewatch_data.ui_text import UI
    assert len(keys) >= 25 and all(k in UI for k in keys)
    assert "present.html" in (ROOT / "assets" / "lakewatch-ui.js").read_text(encoding="utf-8")


def test_roadmap_and_wfd_pages_cite_sources_and_mark_targets():
    from lakewatch_data import roadmap, costs
    from lakewatch_data.ui_text import UI
    b = bundle()
    R = b["roadmap"]
    # every cited source exists and every link is https
    cited = {s for _, s in R["phases"] + R["partners"] + R["funding"] if s} | {s for *_, s in R["timeline"] if s} \
        | {s for _, _, ss in R["wfd_rows"] for s in ss}
    assert cited <= set(roadmap.SOURCES)
    assert all(v["url"] is None or v["url"].startswith("https://") for v in roadmap.SOURCES.values())
    # texts exist in six languages
    keys = [f"rm_{i}_t" for i, _ in R["phases"]] + [f"rm_{i}" for _, i, _ in R["timeline"]] + [f"rm_{i}" for i, _ in R["partners"] + R["funding"]] \
        + [f"rm_when_{w}" for w, *_ in R["timeline"]] + [f"wf_{r}_{c}" for r, *_ in R["wfd_rows"] for c in ("el", "ro", "lw")]
    for k in keys:
        assert k in UI and all(UI[k].values()), k
    assert "target" in UI["rm_partners"]["en"] and "to check" in UI["rm_funding"]["en"]
    # the pilot money comes from the cost page's prices
    P = R["pilot"]
    vals = {p["id"]: p["value"] for p in b["costs"]["prices"]}
    one = costs.per_lake_year(vals, 1)
    assert P["first_year"] == P["hardware"] + one["total"]["buoys"] - one["lines"]["buoys"]["hardware"]
    assert R["wfd_min_freq"] == {"phytoplankton": 6, "physico_chemical": 3}
    for page in ("roadmap.html", "wfd.html"):
        html = (ROOT / page).read_text(encoding="utf-8")
        assert 'src="data/bundle.js"' in html and 'src="assets/info-pages.js"' in html
        assert "http" not in _loaded(html)
    ui = (ROOT / "assets" / "lakewatch-ui.js").read_text(encoding="utf-8")
    assert "roadmap.html" in ui and "wfd.html" in ui


def test_authority_view_marks_unconfirmed_basins_and_example_owners():
    from lakewatch_data import roadmap
    from lakewatch_data.ui_text import UI
    A = bundle()["roadmap"]["authority"]
    ids = [L["id"] for L in A["lakes"]]
    assert ids == ["brates", "zaghen", "snagov"]
    for L in A["lakes"]:
        assert L["source"] in roadmap.SOURCES and roadmap.SOURCES[L["source"]]["url"].startswith("https://")
    # only Brateș is confirmed by a source naming the lake
    assert [L["id"] for L in A["lakes"] if L["confirmed"]] == ["brates"]
    assert set(A["owner"]) == {"red", "yellow"}
    for k in [k for k in UI if k.startswith("au_")]:
        assert all(UI[k].values()), k
    assert "example" in UI["au_ex_note"]["en"].lower() and "not a real record" in UI["au_ex_note"]["en"]
    assert "to confirm" == UI["au_confirm"]["en"]
    html = (ROOT / "authority.html").read_text(encoding="utf-8")
    assert 'src="data/bundle.js"' in html and 'src="data/onboarded/snagov.js"' in html and 'src="assets/info-pages.js"' in html
    assert "http" not in _loaded(html)
    assert "authority.html" in (ROOT / "assets" / "lakewatch-ui.js").read_text(encoding="utf-8")
