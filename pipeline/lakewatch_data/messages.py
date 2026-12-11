"""Texts the analysis writes into the data, in the six interface languages.

Languages match the dashboard: en, ro, el, hr, no, cs. Each template is filled
with str.format; keep the placeholders identical across languages.
"""
from __future__ import annotations

LANGS = ("en", "ro", "el", "hr", "no", "cs")

ZONE_NAMES = {
    "Z1": {"en": "North-east bay", "ro": "Golful de nord-est", "el": "Βορειοανατολικός κόλπος",
           "hr": "Sjeveroistočni zaljev", "no": "Nordøstbukta", "cs": "Severovýchodní záliv"},
    "Z2": {"en": "North-west", "ro": "Nord-vest", "el": "Βορειοδυτικά",
           "hr": "Sjeverozapad", "no": "Nordvest", "cs": "Severozápad"},
    "Z3": {"en": "Centre", "ro": "Centru", "el": "Κέντρο",
           "hr": "Središte", "no": "Midten", "cs": "Střed"},
    "Z4": {"en": "South-west shore", "ro": "Malul de sud-vest", "el": "Νοτιοδυτική ακτή",
           "hr": "Jugozapadna obala", "no": "Sørvestbredden", "cs": "Jihozápadní břeh"},
    "Z5": {"en": "South-east", "ro": "Sud-est", "el": "Νοτιοανατολικά",
           "hr": "Jugoistok", "no": "Sørøst", "cs": "Jihovýchod"},
}

TITLE = {
    "en": "Possible algae bloom: {zone}",
    "ro": "Posibilă înflorire algală: {zone}",
    "el": "Πιθανή άνθιση φυκιών: {zone}",
    "hr": "Moguće cvjetanje algi: {zone}",
    "no": "Mulig algeoppblomstring: {zone}",
    "cs": "Možný květ řas: {zone}",
}

ACTIONS = {
    # red, satellite and buoy agree
    "sample_48h": {
        "en": "Take a water sample at {point} within 48 h (chlorophyll-a, nutrients).",
        "ro": "Prelevați o probă de apă la {point} în 48 h (clorofilă a, nutrienți).",
        "el": "Πάρτε δείγμα νερού στο {point} εντός 48 ωρών (χλωροφύλλη α, θρεπτικά).",
        "hr": "Uzmite uzorak vode na {point} u roku od 48 h (klorofil a, nutrijenti).",
        "no": "Ta en vannprøve ved {point} innen 48 t (klorofyll a, næringssalter).",
        "cs": "Odeberte vzorek vody v {point} do 48 h (chlorofyl a, živiny).",
    },
    # red from the satellite only
    "check_buoy_then_sample": {
        "en": "Satellite only: check the nearest buoy, then sample at {point} within 72 h.",
        "ro": "Doar satelitul: verificați geamandura cea mai apropiată, apoi prelevați la {point} în 72 h.",
        "el": "Μόνο δορυφόρος: ελέγξτε την πλησιέστερη σημαδούρα και κάντε δειγματοληψία στο {point} εντός 72 ωρών.",
        "hr": "Samo satelit: provjerite najbližu plutaču, zatim uzorkujte na {point} u roku od 72 h.",
        "no": "Kun satellitt: sjekk nærmeste bøye, ta deretter prøve ved {point} innen 72 t.",
        "cs": "Pouze satelit: zkontrolujte nejbližší bóji, pak odeberte vzorek v {point} do 72 h.",
    },
    # yellow
    "watch_next_pass": {
        "en": "Watch: compare with the next satellite pass and the buoy readings before sampling.",
        "ro": "Urmăriți: comparați cu următoarea trecere a satelitului și cu datele geamandurii înainte de prelevare.",
        "el": "Παρακολούθηση: συγκρίνετε με την επόμενη διέλευση του δορυφόρου και τις μετρήσεις της σημαδούρας πριν τη δειγματοληψία.",
        "hr": "Pratite: usporedite sa sljedećim prolaskom satelita i očitanjima plutače prije uzorkovanja.",
        "no": "Følg med: sammenlign med neste satellittpassering og bøyemålingene før prøvetaking.",
        "cs": "Sledujte: před odběrem porovnejte s dalším přeletem satelitu a měřeními bóje.",
    },
}

REASONS = {
    "zone_anomaly": {
        "en": "anomaly in its zone (score {score})", "ro": "anomalie în zona sa (scor {score})",
        "el": "ανωμαλία στη ζώνη του (βαθμός {score})", "hr": "anomalija u njegovoj zoni (ocjena {score})",
        "no": "avvik i sonen (poeng {score})", "cs": "anomálie v jeho zóně (skóre {score})",
    },
    "near_inflow": {
        "en": "closest to the drainage canal inflow", "ro": "cel mai aproape de intrarea canalului de drenaj",
        "el": "πλησιέστερα στην είσοδο του καναλιού αποστράγγισης", "hr": "najbliže ulazu odvodnog kanala",
        "no": "nærmest innløpet fra dreneringskanalen", "cs": "nejblíže přítoku odvodňovacího kanálu",
    },
    "after_rain": {
        "en": "{mm} mm of rain in the last 3 days", "ro": "{mm} mm de ploaie în ultimele 3 zile",
        "el": "{mm} mm βροχής τις τελευταίες 3 ημέρες", "hr": "{mm} mm kiše u posljednja 3 dana",
        "no": "{mm} mm regn de siste 3 dagene", "cs": "{mm} mm srážek za poslední 3 dny",
    },
    "history": {
        "en": "{n} earlier case(s) in this zone", "ro": "{n} caz(uri) anterioare în această zonă",
        "el": "{n} προηγούμενα περιστατικά στη ζώνη", "hr": "{n} ranijih slučajeva u ovoj zoni",
        "no": "{n} tidligere sak(er) i denne sonen", "cs": "{n} dřívějších případů v této zóně",
    },
}

KPI_LABELS = {
    "kpi-calibration": {
        "en": "The buoy teaches the satellite: chlorophyll error", "ro": "Geamandura învață satelitul: eroarea la clorofilă",
        "el": "Η σημαδούρα διδάσκει τον δορυφόρο: σφάλμα χλωροφύλλης", "hr": "Plutača uči satelit: pogreška klorofila",
        "no": "Bøya lærer satellitten: feil i klorofyll", "cs": "Bóje učí satelit: chyba chlorofylu",
    },
    "kpi-days-earlier": {
        "en": "Days earlier than monthly sampling", "ro": "Zile mai devreme decât prelevarea lunară",
        "el": "Ημέρες νωρίτερα από τη μηνιαία δειγματοληψία", "hr": "Dana ranije od mjesečnog uzorkovanja",
        "no": "Dager tidligere enn månedlig prøvetaking", "cs": "Dní dříve než měsíční odběr",
    },
    "kpi-episodes-caught": {
        "en": "Bloom episodes caught (routine sampling vs LakeNexus)", "ro": "Episoade de înflorire prinse (prelevare de rutină vs LakeNexus)",
        "el": "Επεισόδια άνθισης που εντοπίστηκαν (συνήθης δειγματοληψία vs LakeNexus)", "hr": "Otkrivene epizode cvjetanja (rutinsko uzorkovanje vs LakeNexus)",
        "no": "Oppblomstringer fanget opp (rutineprøver vs LakeNexus)", "cs": "Zachycené epizody květu (běžný odběr vs LakeNexus)",
    },
    "kpi-samples": {
        "en": "Samples per year (routine vs targeted)", "ro": "Probe pe an (rutină vs țintite)",
        "el": "Δείγματα ανά έτος (συνήθη vs στοχευμένα)", "hr": "Uzorci godišnje (rutinski vs ciljani)",
        "no": "Prøver per år (rutine vs målrettet)", "cs": "Vzorky za rok (běžné vs cílené)",
    },
    "kpi-buoy-lead": {
        "en": "Hours the buoy saw A-17 before the satellite", "ro": "Ore în care geamandura a văzut A-17 înaintea satelitului",
        "el": "Ώρες που η σημαδούρα είδε το A-17 πριν από τον δορυφόρο", "hr": "Sati koliko je plutača vidjela A-17 prije satelita",
        "no": "Timer bøya så A-17 før satellitten", "cs": "Hodin, o které bóje viděla A-17 dříve než satelit",
    },
    "kpi-clear-passes": {
        "en": "Usable satellite days in 12 months", "ro": "Zile cu imagini satelitare utilizabile în 12 luni",
        "el": "Ημέρες με αξιοποιήσιμες δορυφορικές εικόνες σε 12 μήνες", "hr": "Dani s upotrebljivim satelitskim snimkama u 12 mjeseci",
        "no": "Dager med brukbare satellittbilder på 12 måneder", "cs": "Dny s použitelnými satelitními snímky za 12 měsíců",
    },
}


def all_langs(table: dict, **values) -> dict:
    out = {lang: table[lang].format(**values) for lang in LANGS}
    return out
