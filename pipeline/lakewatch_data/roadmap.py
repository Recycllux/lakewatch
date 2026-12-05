"""The road after the hackathon (roadmap.html) and the Water Framework Directive mapping (wfd.html).

Facts here carry a source; plans and partners are targets, not agreements. Texts are in ui_text.py (rm_*, wf_*);
this file holds the structure, the dates and the links. Costs are computed from costs.py.
"""
from . import costs

SOURCES = {
    "annex": {"label": "PelaNode LakeWatch, technical annex (section 2: phased roadmap)", "url": None},
    "concept": {"label": "PelaNode product and venture concept (5.7 version path; funding fit)", "url": None},
    "aba": {"label": "Apele Române, ABA Prut-Bârlad, Galați water management system (document LI-465)",
            "url": "https://rowater.ro/wp-content/uploads/2023/10/LI-465-A4-ABA-Prut-Barlad-Galati-2023.01.30.pdf"},
    "mission": {"label": "Horizon Europe, Mission Restore our Ocean and Waters, 2027 topic OCEAN-04",
                "url": "https://projects.research-and-innovation.ec.europa.eu/en/funding/funding-opportunities/funding-programmes-and-open-calls/horizon-europe/eu-missions-horizon-europe/restore-our-ocean-and-waters/horizon-miss-2027-03-ocean-04-towards-community-driven-business-models-coastal-and-freshwaters"},
    "life": {"label": "LIFE programme, calls for proposals (CINEA)", "url": "https://cinea.ec.europa.eu/life-calls-proposals-2026_en"},
    "pdd": {"label": "Programul Dezvoltare Durabilă 2021–2027", "url": "https://www.startupcafe.ro/fonduri-europene/proiecte-mediu-aprobare-programul-dezvoltare-durabila-2021-2027-romania.htm"},
    "wfd": {"label": "Water Framework Directive 2000/60/EC, Annex V", "url": "https://www.legislation.gov.uk/eudr/2000/60/annex/V/2020-12-31/data.pdf"},
    "wfd_eurlex": {"label": "Directive 2000/60/EC on EUR-Lex", "url": "https://eur-lex.europa.eu/eli/dir/2000/60/oj"},
    "ro_class": {"label": "Apele Române, Annex 6.1: classification system for surface water bodies (Jiu basin plan; national method)",
                 "url": "https://jiu.rowater.ro/wordpress/wp-content/uploads/2021/07/ANEXA-6.1-Sistemul-de-clasificare-a-starii-corpurilor-de-apa-de-suprafata-.pdf"},
    "bathing": {"label": "Bathing Water Directive 2006/7/EC (Article 8: cyanobacteria)", "url": "https://eur-lex.europa.eu/eli/dir/2006/7"},
    "aba_bi": {"label": "Apele Române, ABA Buzău-Ialomița, updated river basin management plan (Snagov is in the Ialomița basin)",
               "url": "https://buzau-ialomita.rowater.ro/wp-content/uploads/2023/03/PMBH_Actualizat_Text_ABABI.pdf"},
    "aba_dl": {"label": "Apele Române, ABA Dobrogea-Litoral, Tulcea water management system (document LI-522)",
               "url": "https://rowater.ro/wp-content/uploads/2023/10/LI-522-A2-ABA-DOBROGEA-LITORAL-Tulcea-2023.05.19.pdf"},
}

PHASES = [  # (id, source)
    ("p1", "annex"), ("p2", "annex"), ("p3", "annex"),
]
TIMELINE = [  # (when, text id, source)
    ("2026-12", "t1", None), ("2027-Q1", "t2", "concept"), ("2027-Q1", "t3", None),
    ("2027-mid", "t4", "concept"), ("2028", "t5", "concept"),
]
PARTNERS = [("pa1", "aba"), ("pa2", "annex"), ("pa3", "annex"), ("pa4", None), ("pa5", None), ("pa6", None)]
FUNDING = [("f1", "mission"), ("f2", "life"), ("f3", "pdd"), ("f4", "concept")]

# WFD Annex V quality elements for lakes against what LakeWatch gives. fit: supports / partly / lab / no
WFD_ROWS = [
    ("phyto", "partly", ["wfd", "ro_class"]),
    ("transp", "partly", ["wfd"]),
    ("thermal", "partly", ["wfd"]),
    ("oxygen", "supports", ["wfd", "ro_class"]),
    ("nutrients", "lab", ["wfd", "ro_class"]),
    ("pollutants", "no", ["wfd", "ro_class"]),
    ("hydro", "no", ["wfd"]),
]
WFD_MIN_FREQ_MONTHS = {"phytoplankton": 6, "physico_chemical": 3}   # Annex V 1.3.4, surveillance monitoring, lakes


# Basin authority view (authority.html). The basin of each lake is our reading of Apele Române documents: only Brateș
# is confirmed by a source naming the lake. Who owns and closes a case is an EXAMPLE assignment (no real records yet).
AUTHORITY_LAKES = [
    {"id": "brates", "name": "Lacul Brateș", "county": "Galați", "aba": "ABA Prut-Bârlad", "office": "SGA Galați",
     "source": "aba", "confirmed": True, "setup": "buoys"},
    {"id": "zaghen", "name": "Lacul Zaghen", "county": "Tulcea", "aba": "ABA Dobrogea-Litoral", "office": "SGA Tulcea",
     "source": "aba_dl", "confirmed": False, "setup": "satellite"},
    {"id": "snagov", "name": "Lacul Snagov", "county": "Ilfov", "aba": "ABA Buzău-Ialomița", "office": None,
     "source": "aba_bi", "confirmed": False, "setup": "satellite"},
]
# example owner of a case by its level: a red case needs a water sample (the water office), an amber one a watch (the
# lake manager). The public health directorate is told when a bathing zone turns red.
AUTHORITY_OWNER = {"red": "office", "yellow": "manager"}


def pilot_costs(prices: dict) -> dict:
    """Pilot money from the cost page's prices: Brateș with buoys (first year buys the hardware) and six lakes by
    satellite only."""
    one = costs.per_lake_year(prices, 1)
    six = costs.per_lake_year(prices, 6)
    hw = prices["buoys"] * (prices["buoy_hull"] + prices["probe"] + prices["camera"])
    run = one["total"]["buoys"] - one["lines"]["buoys"]["hardware"]
    month = prices["cloud_db"] + prices["cloud_disk"] + prices["cloud_run"]
    return {"hardware": hw, "run": run, "first_year": hw + run,
            "six_total": six["total"]["satellite"] * 6, "six_per_lake": six["total"]["satellite"],
            "pages_month": prices["pages"], "cloud_month": month, "cloud_year": 12 * month}


def bundle(prices: dict) -> dict:
    return {"sources": SOURCES, "phases": PHASES, "timeline": TIMELINE, "partners": PARTNERS, "funding": FUNDING,
            "wfd_rows": WFD_ROWS, "wfd_min_freq": WFD_MIN_FREQ_MONTHS, "pilot": pilot_costs(prices),
            "authority": {"lakes": AUTHORITY_LAKES, "owner": AUTHORITY_OWNER}}
