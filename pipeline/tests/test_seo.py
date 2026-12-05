"""SEO / AEO metadata stays in step with pipeline/seo.py and stays valid."""
import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def _seo():
    import importlib.util
    spec = importlib.util.spec_from_file_location("seo", ROOT / "pipeline" / "seo.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_every_public_page_has_current_seo_block_and_valid_json_ld():
    seo = _seo()
    for name, (title, desc, _) in seo.PAGES.items():
        html = (ROOT / name).read_text(encoding="utf-8")
        assert f"<title>{title}</title>" in html, name
        m = re.search(re.escape(seo.START) + r"(.*?)" + re.escape(seo.END), html, re.S)
        assert m, f"{name}: run python3 pipeline/seo.py"
        assert m.group(0) == seo.block(name, title, desc), f"{name}: SEO block is stale, run python3 pipeline/seo.py"
        for ld in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S):
            json.loads(ld)
        assert html.count('rel="alternate" hreflang=') == 7, name


def test_sitemap_lists_every_page_in_six_languages_and_robots_points_to_it():
    seo = _seo()
    tree = ET.parse(ROOT / "sitemap.xml")
    locs = [e.text for e in tree.iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
    assert len(locs) == len(seo.PAGES) * 6 and len(set(locs)) == len(locs)
    assert (ROOT / "sitemap.xml").read_text(encoding="utf-8") == seo.sitemap()
    assert f"Sitemap: {seo.BASE}sitemap.xml" in (ROOT / "robots.txt").read_text(encoding="utf-8")


def test_no_email_address_is_published():
    pat = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}")
    for p in list(ROOT.glob("*.html")) + list((ROOT / "assets").glob("*.js")) + [ROOT / "data" / "bundle.js"]:
        found = [e for e in pat.findall(p.read_text(encoding="utf-8")) if not e.endswith((".png", ".svg"))]
        assert not found, f"{p.name}: {found[:3]}"
