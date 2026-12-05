"""Section D checks: the dashboard bundle is current, complete and translated."""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import build_bundle  # noqa: E402
from lakewatch_data.tables import ROOT  # noqa: E402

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
