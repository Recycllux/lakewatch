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
