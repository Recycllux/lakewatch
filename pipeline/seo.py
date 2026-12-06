"""SEO / AEO metadata for the GitHub Pages site.

Writes, into every public page, one managed block between <!-- seo:start --> and <!-- seo:end -->:
description, robots, hreflang for the six languages, Open Graph / Twitter cards, favicon,
theme colour and JSON-LD; plus sitemap.xml and robots.txt at the site root.

Run after changing a page title or description:  python3 pipeline/seo.py
It is idempotent (running it twice changes nothing) and needs no network.

Every page takes ?lang=en|ro|el|hr|no|cs and renders in that language in the browser, so the
language versions are the ?lang= URLs. The canonical link is set by a small inline script so that
each language URL is its own canonical (a static canonical would point all six at the English page
and cancel the hreflang). Texts below are taken from the pages themselves; nothing is invented.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://recycllux.github.io/lakewatch/"
LANGS = ["en", "ro", "el", "hr", "no", "cs"]
HREFLANG = {"en": "en", "ro": "ro", "el": "el", "hr": "hr", "no": "nb", "cs": "cs"}
OG_IMAGE = BASE + "assets/og-image.jpg"
SITE_NAME = "PelaNode LakeNexus"
LAST_MOD = "2026-12-05"

# file -> (title, description, sitemap priority). Descriptions summarise the page's own lead text.
PAGES = {
    "index.html": (
        "PelaNode LakeNexus · Early warning for algae blooms on Lake Brateș",
        "LakeNexus finds algae blooms early on Lake Brateș (Galați, Romania) from a year of real "
        "Sentinel-2 satellite data, and tells the lake manager where to sample next. Five more "
        "ProCleanLakes lakes are watched too. Buoys, camera and alerts are simulated for this demo.",
        "1.0",
    ),
    "present.html": (
        "LakeNexus · Presentation: early warnings for a lake from space, the surface and below",
        "The LakeNexus pitch in 12 slides: a year of real Sentinel-2 data on Lake Brateș, the A-17 "
        "algae-bloom case from alert to closed case, costs and the road after the hackathon.",
        "0.8",
    ),
    "report.html": (
        "LakeNexus · Monthly lake report (printable PDF)",
        "A printable monthly report for each lake: zone level day by day, chlorophyll-a at each "
        "Sentinel-2 pass, the cases opened and closed, and the alerts sent. Saves to PDF and works offline.",
        "0.6",
    ),
    "cost.html": (
        "LakeNexus · What watching a lake costs per year",
        "Classic lake monitoring against LakeNexus, for one lake and for many. Every price shows its "
        "source or is marked as an assumption; change any value and the page recomputes.",
        "0.8",
    ),
    "add-lake.html": (
        "LakeNexus · Add a lake in 5 minutes from Sentinel-2",
        "Draw the shore of any lake on the map and your browser reads a year of Sentinel-2 images of "
        "it from the free archive, showing chlorophyll pass by pass with the same rules as Lake Brateș.",
        "0.7",
    ),
    "new-lake.html": (
        "LakeNexus · What a new lake needs to be watched",
        "LakeNexus can watch a lake from the satellite alone from the first day. Buoys, samples and "
        "contacts make it better, but they can come later. Lake Zaghen was added this way.",
        "0.7",
    ),
    "roadmap.html": (
        "LakeNexus · The road after the hackathon",
        "What comes next for LakeNexus: from today's software to a pilot on Lake Brateș and then six "
        "lakes. Dates and partners are targets, not agreements; the money comes from the cost page.",
        "0.7",
    ),
    "wfd.html": (
        "LakeNexus and the EU Water Framework Directive",
        "How LakeNexus fits the Water Framework Directive: it does not replace official lake "
        "monitoring, it watches between the official samples, with satellite passes and buoy readings.",
        "0.7",
    ),
    "authority.html": (
        "LakeNexus · Basin authority view of lakes and cases",
        "What a water authority would see: every lake LakeNexus watches, grouped by basin authority, "
        "and the cases each institution opened and closed. Example data is marked as such.",
        "0.6",
    ),
}

START, END = "<!-- seo:start -->", "<!-- seo:end -->"

CANONICAL_JS = (
    "<script>/* each language URL is its own canonical; see pipeline/seo.py */(function(){"
    "var l=(new URLSearchParams(location.search).get('lang')||'').toLowerCase();"
    "if(['ro','el','hr','no','cs'].indexOf(l)<0)l='';"
    "var u=%s+(l?'?lang='+l:'');"
    "var c=document.createElement('link');c.rel='canonical';c.href=u;document.head.appendChild(c);"
    "var o=document.querySelector('meta[property=\"og:url\"]');if(o)o.content=u;})();</script>"
)


def page_url(name: str) -> str:
    return BASE if name == "index.html" else BASE + name


def json_ld(name: str, title: str, desc: str) -> dict:
    site = {"@type": "WebSite", "@id": BASE + "#website", "name": SITE_NAME, "url": BASE,
            "inLanguage": LANGS, "publisher": {"@id": BASE + "#pelanode"}}
    org = {"@type": "Organization", "@id": BASE + "#pelanode", "name": "PelaNode", "url": BASE,
           "logo": BASE + "assets/icon-512.png"}
    page = {"@type": "WebPage", "@id": page_url(name) + "#page", "url": page_url(name), "name": title,
            "description": desc, "inLanguage": "en", "isPartOf": {"@id": BASE + "#website"},
            "primaryImageOfPage": {"@type": "ImageObject", "url": OG_IMAGE, "width": 1200, "height": 630}}
    graph = [site, org, page]
    if name == "index.html":
        page["about"] = {"@id": BASE + "#app"}
        graph.append({
            "@type": "WebApplication", "@id": BASE + "#app", "name": "LakeNexus", "url": BASE,
            "applicationCategory": "Environmental monitoring", "operatingSystem": "Any (web browser)",
            "isAccessibleForFree": True, "creator": {"@id": BASE + "#pelanode"},
            "description": desc, "inLanguage": LANGS,
            "featureList": [
                "Algae-bloom detection from Sentinel-2 chlorophyll-a, zone by zone",
                "Case file per episode, from alert to lab result to closed case",
                "Where to sample first, ranked by urgency",
                "Public view for citizens and a researcher view with downloadable data",
                "Monthly report that saves to PDF",
                "Works offline",
            ],
            "screenshot": OG_IMAGE,
        })
    else:
        page["breadcrumb"] = {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": SITE_NAME, "item": BASE},
            {"@type": "ListItem", "position": 2, "name": title.split(" · ", 1)[-1], "item": page_url(name)}]}
    return {"@context": "https://schema.org", "@graph": graph}


def block(name: str, title: str, desc: str) -> str:
    url = page_url(name)
    esc = lambda s: s.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")
    lines = [
        START,
        f'<meta name="description" content="{esc(desc)}">',
        '<meta name="robots" content="index, follow, max-image-preview:large">',
        '<meta name="theme-color" content="#0b111b">',
        '<link rel="icon" href="assets/favicon.ico" sizes="any">',
        '<link rel="icon" href="assets/favicon-32.png" type="image/png" sizes="32x32">',
        '<link rel="apple-touch-icon" href="assets/icon-180.png">',
    ]
    for l in LANGS:
        lines.append(f'<link rel="alternate" hreflang="{HREFLANG[l]}" href="{url}{"" if l == "en" else "?lang=" + l}">')
    lines += [
        f'<link rel="alternate" hreflang="x-default" href="{url}">',
        '<meta property="og:type" content="website">',
        f'<meta property="og:site_name" content="{SITE_NAME}">',
        f'<meta property="og:title" content="{esc(title)}">',
        f'<meta property="og:description" content="{esc(desc)}">',
        f'<meta property="og:url" content="{url}">',
        f'<meta property="og:image" content="{OG_IMAGE}">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        '<meta property="og:image:alt" content="The LakeNexus dashboard: case A-17, a possible algae bloom in the north-east bay of Lake Brateș, and where to sample first">',
        '<meta property="og:locale" content="en_GB">',
        *[f'<meta property="og:locale:alternate" content="{c}">' for c in ["ro_RO", "el_GR", "hr_HR", "nb_NO", "cs_CZ"]],
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{esc(title)}">',
        f'<meta name="twitter:description" content="{esc(desc)}">',
        f'<meta name="twitter:image" content="{OG_IMAGE}">',
        CANONICAL_JS % json.dumps(url),
        '<script type="application/ld+json">' + json.dumps(json_ld(name, title, desc), ensure_ascii=False, separators=(",", ":")) + "</script>",
        END,
    ]
    return "\n".join(lines)


def apply(name: str) -> bool:
    title, desc, _ = PAGES[name]
    path = ROOT / name
    html = path.read_text(encoding="utf-8")
    new = re.sub(r"<title>.*?</title>", lambda m: f"<title>{title}</title>", html, count=1, flags=re.S)
    b = block(name, title, desc)
    if START in new:
        new = re.sub(re.escape(START) + r".*?" + re.escape(END), lambda m: b, new, count=1, flags=re.S)
    else:
        new = new.replace(f"<title>{title}</title>", f"<title>{title}</title>\n{b}", 1)
    if new != html:
        path.write_text(new, encoding="utf-8")
        return True
    return False


def sitemap() -> str:
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for name, (_, _, prio) in PAGES.items():
        url = page_url(name)
        for l in LANGS:
            loc = url if l == "en" else f"{url}?lang={l}"
            out.append(f"  <url><loc>{loc.replace('&', '&amp;')}</loc><lastmod>{LAST_MOD}</lastmod><priority>{prio}</priority>")
            for a in LANGS:
                href = url if a == "en" else f"{url}?lang={a}"
                out.append(f'    <xhtml:link rel="alternate" hreflang="{HREFLANG[a]}" href="{href}"/>')
            out.append(f'    <xhtml:link rel="alternate" hreflang="x-default" href="{url}"/>')
            out.append("  </url>")
    out.append("</urlset>")
    return "\n".join(out) + "\n"


ROBOTS = f"""# PelaNode LakeNexus: every page is public. Raw data tables are allowed too (they back the researcher view).
User-agent: *
Allow: /

Sitemap: {BASE}sitemap.xml
"""


def main() -> None:
    changed = [n for n in PAGES if apply(n)]
    for fname, text in (("sitemap.xml", sitemap()), ("robots.txt", ROBOTS)):
        p = ROOT / fname
        if not p.exists() or p.read_text(encoding="utf-8") != text:
            p.write_text(text, encoding="utf-8")
            changed.append(fname)
    print("changed:", ", ".join(changed) if changed else "nothing")


if __name__ == "__main__":
    main()
