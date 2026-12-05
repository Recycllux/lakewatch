"""Texts the dashboard bundle writes, in the six interface languages.

The dashboard (root index.html) translates by exact English text, so every
string the bundle puts on the page is registered here with its five
translations and shipped in the bundle's i18n list. Keep placeholders identical
across languages. Numbers keep a decimal point in every language, as the
dashboard already does.
"""
from __future__ import annotations

from .messages import LANGS, ZONE_NAMES

MONTH = {  # used after "in" / "for": locative or accusative where the language needs it
    "en": ["January", "February", "March", "April", "May", "June", "July", "August",
           "September", "October", "November", "December"],
    "ro": ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august",
           "septembrie", "octombrie", "noiembrie", "decembrie"],
    "el": ["Ιανουάριο", "Φεβρουάριο", "Μάρτιο", "Απρίλιο", "Μάιο", "Ιούνιο", "Ιούλιο", "Αύγουστο",
           "Σεπτέμβριο", "Οκτώβριο", "Νοέμβριο", "Δεκέμβριο"],
    "hr": ["siječnju", "veljači", "ožujku", "travnju", "svibnju", "lipnju", "srpnju", "kolovozu",
           "rujnu", "listopadu", "studenom", "prosincu"],
    "no": ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august",
           "september", "oktober", "november", "desember"],
    "cs": ["lednu", "únoru", "březnu", "dubnu", "květnu", "červnu", "červenci", "srpnu",
           "září", "říjnu", "listopadu", "prosinci"],
}

MONTH_ABBR = {
    "en": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    "ro": ["ian", "feb", "mar", "apr", "mai", "iun", "iul", "aug", "sep", "oct", "noi", "dec"],
    "el": ["Ιαν", "Φεβ", "Μαρ", "Απρ", "Μαΐ", "Ιουν", "Ιουλ", "Αυγ", "Σεπ", "Οκτ", "Νοε", "Δεκ"],
    "hr": ["sij", "velj", "ožu", "tra", "svi", "lip", "srp", "kol", "ruj", "lis", "stu", "pro"],
    "no": ["jan", "feb", "mar", "apr", "mai", "jun", "jul", "aug", "sep", "okt", "nov", "des"],
    "cs": ["led", "úno", "bře", "dub", "kvě", "čvn", "čvc", "srp", "zář", "říj", "lis", "pro"],
}

POINT_NAMES = {
    "S1": ZONE_NAMES["Z1"],
    "S2": {"en": "West littoral", "ro": "Litoralul vestic", "el": "Δυτική παράκτια ζώνη",
           "hr": "Zapadni priobalni pojas", "no": "Vestre strandsone", "cs": "Západní litorál"},
    "S3": {"en": "South", "ro": "Sud", "el": "Νότος", "hr": "Jug", "no": "Sør", "cs": "Jih"},
}

WORDS = {
    "RED": {"en": "RED", "ro": "ROȘU", "el": "ΚΟΚΚΙΝΟ", "hr": "CRVENO", "no": "RØD", "cs": "ČERVENÁ"},
    "AMBER": {"en": "AMBER", "ro": "PORTOCALIU", "el": "ΠΟΡΤΟΚΑΛΙ", "hr": "NARANČASTO", "no": "ORANSJE", "cs": "ORANŽOVÁ"},
    "GREEN": {"en": "GREEN", "ro": "VERDE", "el": "ΠΡΑΣΙΝΟ", "hr": "ZELENO", "no": "GRØNN", "cs": "ZELENÁ"},
    "amber": {"en": "amber", "ro": "portocaliu", "el": "πορτοκαλί", "hr": "narančasto", "no": "oransje", "cs": "oranžová"},
    "green": {"en": "green", "ro": "verde", "el": "πράσινο", "hr": "zeleno", "no": "grønt", "cs": "zelená"},
    "confirms": {"en": "confirms", "ro": "confirmă", "el": "επιβεβαιώνει", "hr": "potvrđuje", "no": "bekrefter", "cs": "potvrzuje"},
    "steady": {"en": "steady", "ro": "stabil", "el": "σταθερό", "hr": "stabilno", "no": "stabil", "cs": "stabilní"},
    "rising": {"en": "rising", "ro": "în creștere", "el": "αυξάνεται", "hr": "raste", "no": "stigende", "cs": "stoupá"},
    "falling": {"en": "falling", "ro": "în scădere", "el": "μειώνεται", "hr": "pada", "no": "synkende", "cs": "klesá"},
    "normal": {"en": "normal", "ro": "normal", "el": "κανονικό", "hr": "normalno", "no": "normalt", "cs": "normální"},
    "lowest last night": {"en": "lowest last night", "ro": "minimul de azi-noapte", "el": "χαμηλότερη τιμή χθες τη νύχτα",
                          "hr": "najniža vrijednost prošle noći", "no": "laveste i natt", "cs": "minimum minulé noci"},
    "near_inflow": {"en": "next to the drainage canal inflow", "ro": "lângă intrarea canalului de drenaj",
                    "el": "δίπλα στην είσοδο του καναλιού αποστράγγισης", "hr": "uz ulaz odvodnog kanala",
                    "no": "ved innløpet fra dreneringskanalen", "cs": "u přítoku odvodňovacího kanálu"},
    "no clear view": {"en": "no clear satellite view", "ro": "fără imagine satelitară clară",
                      "el": "χωρίς καθαρή δορυφορική εικόνα", "hr": "bez jasne satelitske snimke",
                      "no": "ingen klar satellittvisning", "cs": "bez jasného satelitního snímku"},
    "Error reduced": {"en": "Error reduced", "ro": "Eroare redusă", "el": "Μείωση σφάλματος",
                      "hr": "Smanjenje pogreške", "no": "Redusert feil", "cs": "Snížení chyby"},
    "Chlorophyll error in µg/L": {"en": "Chlorophyll error in µg/L", "ro": "Eroarea la clorofilă, în µg/L",
                                  "el": "Σφάλμα χλωροφύλλης σε µg/L", "hr": "Pogreška klorofila u µg/L",
                                  "no": "Klorofyllfeil i µg/L", "cs": "Chyba chlorofylu v µg/L"},
    "Real satellite": {"en": "Real satellite", "ro": "Satelit real", "el": "Αληθινός δορυφόρος",
                       "hr": "Stvarni satelit", "no": "Ekte satellitt", "cs": "Skutečný satelit"},
    "simulated buoys": {"en": "simulated buoys", "ro": "geamanduri simulate", "el": "εικονικές σημαδούρες",
                        "hr": "simulirane plutače", "no": "simulerte bøyer", "cs": "simulované bóje"},
    "monthly PDF report": {"en": "monthly PDF report", "ro": "raport PDF lunar", "el": "μηνιαία αναφορά PDF",
                           "hr": "mjesečno PDF izvješće", "no": "månedlig PDF-rapport", "cs": "měsíční zpráva v PDF"},
    "Chlorophyll-a (probe)": {"en": "Chlorophyll-a (probe)", "ro": "Clorofilă a (sondă)", "el": "Χλωροφύλλη α (αισθητήρας)",
                              "hr": "Klorofil a (sonda)", "no": "Klorofyll a (sonde)", "cs": "Chlorofyl a (sonda)"},
    "Water temperature": {"en": "Water temperature", "ro": "Temperatura apei", "el": "Θερμοκρασία νερού",
                          "hr": "Temperatura vode", "no": "Vanntemperatur", "cs": "Teplota vody"},
    # camera labels
    "surface_scum": {"en": "surface scum", "ro": "spumă la suprafață", "el": "επιφανειακός αφρός",
                     "hr": "površinska pjena", "no": "overflateskum", "cs": "povrchový škraloup"},
    "dense_algae": {"en": "dense algae", "ro": "alge dense", "el": "πυκνά φύκια", "hr": "guste alge",
                    "no": "tette alger", "cs": "husté řasy"},
    "green_tint": {"en": "green tint", "ro": "nuanță verde", "el": "πράσινη απόχρωση", "hr": "zelena nijansa",
                   "no": "grønnfarget vann", "cs": "zelený nádech"},
    "clear_water": {"en": "clear water", "ro": "apă limpede", "el": "καθαρό νερό", "hr": "bistra voda",
                    "no": "klart vann", "cs": "čistá voda"},
}

TEMPLATES = {
    "confidence": {"en": "Confidence {c}", "ro": "Încredere {c}", "el": "Βεβαιότητα {c}",
                   "hr": "Pouzdanost {c}", "no": "Sikkerhet {c}", "cs": "Spolehlivost {c}"},
    "sources": {"en": "· {n} linked sources", "ro": "· {n} surse corelate", "el": "· {n} συνδεδεμένες πηγές",
                "hr": "· {n} povezana izvora", "no": "· {n} koblede kilder", "cs": "· {n} propojené zdroje"},
    "evidence_head": {"en": "EVIDENCE · {n} LINKED SOURCES", "ro": "DOVEZI · {n} SURSE CORELATE",
                      "el": "ΤΕΚΜΗΡΙΑ · {n} ΣΥΝΔΕΔΕΜΕΝΕΣ ΠΗΓΕΣ", "hr": "DOKAZI · {n} POVEZANA IZVORA",
                      "no": "BEVIS · {n} KOBLEDE KILDER", "cs": "DŮKAZY · {n} PROPOJENÉ ZDROJE"},
    "case_file": {"en": "CASE FILE {id}", "ro": "DOSAR {id}", "el": "ΦΑΚΕΛΟΣ {id}", "hr": "PREDMET {id}",
                  "no": "SAK {id}", "cs": "PŘÍPAD {id}"},
    "plain": {
        "en": "Algae are growing much faster than usual in the {zone} zone: {r}× the usual chlorophyll for {month}. Oxygen at night already fell to {do} mg/L.",
        "ro": "Algele cresc mult mai repede decât de obicei în zona {zone}: de {r}× mai multă clorofilă decât de obicei în {month}. Oxigenul a scăzut deja noaptea la {do} mg/L.",
        "el": "Τα φύκια αναπτύσσονται πολύ πιο γρήγορα από το συνηθισμένο στη ζώνη «{zone}»: {r}× η συνηθισμένη χλωροφύλλη για τον {month}. Το οξυγόνο τη νύχτα έπεσε ήδη στα {do} mg/L.",
        "hr": "Alge rastu mnogo brže nego inače u zoni {zone}: {r}× više klorofila nego inače u {month}. Kisik je noću već pao na {do} mg/L.",
        "no": "Algene vokser mye raskere enn vanlig i sonen {zone}: {r}× så mye klorofyll som vanlig i {month}. Oksygenet om natten har allerede falt til {do} mg/L.",
        "cs": "Řasy rostou mnohem rychleji než obvykle v zóně {zone}: {r}× více chlorofylu než obvykle v {month}. Kyslík v noci už klesl na {do} mg/L.",
    },
    "ev_sat": {"en": "{r}× the usual for {month}", "ro": "de {r}× nivelul obișnuit din {month}",
               "el": "{r}× το συνηθισμένο για τον {month}", "hr": "{r}× više nego inače u {month}",
               "no": "{r}× det vanlige for {month}", "cs": "{r}× více než obvykle v {month}"},
    "ev_probe": {"en": "Night-time oxygen {v} mg/L (usual {u})", "ro": "Oxigen noaptea {v} mg/L (de obicei {u})",
                 "el": "Οξυγόνο τη νύχτα {v} mg/L (συνήθως {u})", "hr": "Kisik noću {v} mg/L (inače {u})",
                 "no": "Oksygen om natten {v} mg/L (vanligvis {u})", "cs": "Kyslík v noci {v} mg/L (obvykle {u})"},
    "ev_lab_none": {"en": "No lab result for {case} yet → sample {point}",
                    "ro": "Încă niciun rezultat de laborator pentru {case} → probă la {point}",
                    "el": "Δεν υπάρχει ακόμη εργαστηριακό αποτέλεσμα για το {case} → δείγμα στο {point}",
                    "hr": "Još nema laboratorijskog nalaza za {case} → uzorak na {point}",
                    "no": "Ingen labresultat for {case} ennå → prøve ved {point}",
                    "cs": "Zatím žádný laboratorní výsledek pro {case} → vzorek v {point}"},
    "ev_lab_some": {"en": "Lab results received for {case}: {n}", "ro": "Rezultate de laborator primite pentru {case}: {n}",
                    "el": "Εργαστηριακά αποτελέσματα για το {case}: {n}", "hr": "Primljeni laboratorijski nalazi za {case}: {n}",
                    "no": "Labresultater mottatt for {case}: {n}", "cs": "Přijaté laboratorní výsledky pro {case}: {n}"},
    "sample_at": {"en": "Sample at {code}", "ro": "Probă la {code}", "el": "Δείγμα στο {code}",
                  "hr": "Uzorak na {code}", "no": "Prøve ved {code}", "cs": "Vzorek v {code}"},
    "priority_note": {"en": "Priority {rank}: {reasons}", "ro": "Prioritate {rank}: {reasons}",
                      "el": "Προτεραιότητα {rank}: {reasons}", "hr": "Prioritet {rank}: {reasons}",
                      "no": "Prioritet {rank}: {reasons}", "cs": "Priorita {rank}: {reasons}"},
    "public_lead": {"en": "Lake Brateș this week: {color}.", "ro": "Lacul Brateș săptămâna aceasta: {color}.",
                    "el": "Λίμνη Brateș αυτή την εβδομάδα: {color}.", "hr": "Jezero Brateș ovaj tjedan: {color}.",
                    "no": "Brateș-sjøen denne uken: {color}.", "cs": "Jezero Brateș tento týden: {color}."},
    "public_bloom": {"en": "Algae are blooming in: {zones}, so avoid swimming and fishing there.",
                     "ro": "Algele au înflorit în: {zones}, așa că evitați înotul și pescuitul acolo.",
                     "el": "Τα φύκια έχουν ανθίσει σε: {zones}, γι' αυτό αποφύγετε το κολύμπι και το ψάρεμα εκεί.",
                     "hr": "Alge cvjetaju u: {zones}, pa ondje izbjegavajte kupanje i ribolov.",
                     "no": "Algene blomstrer i: {zones}, så unngå bading og fiske der.",
                     "cs": "Řasy kvetou v: {zones}, proto se tam vyhněte koupání a rybaření."},
    "public_watch": {"en": "Watch: {zones}.", "ro": "Sub observație: {zones}.", "el": "Υπό παρακολούθηση: {zones}.",
                     "hr": "Pod praćenjem: {zones}.", "no": "Følges med: {zones}.", "cs": "Sledujeme: {zones}."},
    "public_normal": {"en": "Normal: {zones}.", "ro": "Normal: {zones}.", "el": "Κανονικά: {zones}.",
                      "hr": "Normalno: {zones}.", "no": "Normalt: {zones}.", "cs": "Normální: {zones}."},
    "public_all_normal": {"en": "The whole lake looks normal.", "ro": "Tot lacul arată normal.",
                          "el": "Όλη η λίμνη φαίνεται κανονική.", "hr": "Cijelo jezero izgleda normalno.",
                          "no": "Hele sjøen ser normal ut.", "cs": "Celé jezero vypadá normálně."},
    "chl_detail": {"en": "Chlorophyll-a {v} µg/L (usual {u})", "ro": "Clorofilă a {v} µg/L (de obicei {u})",
                   "el": "Χλωροφύλλη α {v} µg/L (συνήθως {u})", "hr": "Klorofil a {v} µg/L (inače {u})",
                   "no": "Klorofyll a {v} µg/L (vanligvis {u})", "cs": "Chlorofyl a {v} µg/L (obvykle {u})"},
    "score": {"en": "score {s}", "ro": "scor {s}", "el": "βαθμός {s}", "hr": "ocjena {s}", "no": "poeng {s}", "cs": "skóre {s}"},
    "usual_mgl": {"en": "usual {u} mg/L", "ro": "de obicei {u} mg/L", "el": "συνήθως {u} mg/L",
                  "hr": "inače {u} mg/L", "no": "vanligvis {u} mg/L", "cs": "obvykle {u} mg/L"},
    "zones_red_1": {"en": "1 zone red", "ro": "1 zonă roșie", "el": "1 ζώνη κόκκινη", "hr": "1 crvena zona",
                    "no": "1 rød sone", "cs": "1 červená zóna"},
    "zones_red_n": {"en": "{n} zones red", "ro": "{n} zone roșii", "el": "{n} ζώνες κόκκινες", "hr": "{n} crvene zone",
                    "no": "{n} røde soner", "cs": "{n} červené zóny"},
    "matchups": {"en": "{n} buoy matchups (simulated buoy)", "ro": "{n} comparații cu geamandura (geamandură simulată)",
                 "el": "{n} αντιστοιχίσεις με σημαδούρα (προσομοιωμένη)", "hr": "{n} usporedbi s plutačom (simulirana plutača)",
                 "no": "{n} samsvar med bøye (simulert bøye)", "cs": "{n} srovnání s bójí (simulovaná bóje)"},
    "alert_sent": {"en": "Alert sent {when} by SMS and e-mail", "ro": "Alertă trimisă pe {when} prin SMS și e-mail",
                   "el": "Ειδοποίηση εστάλη {when} με SMS και e-mail", "hr": "Upozorenje poslano {when} SMS-om i e-poštom",
                   "no": "Varsel sendt {when} via SMS og e-post", "cs": "Výstraha odeslána {when} SMS a e-mailem"},
    "zone_eyebrow": {lang: "{zone} · Sentinel-2" for lang in ("en", "ro", "el", "hr", "no", "cs")},
}


class Texts:
    """Collects every English string the bundle emits, with its translations."""

    def __init__(self):
        self.rows: dict[str, list[str]] = {}

    def add(self, by_lang: dict) -> str:
        en = by_lang["en"]
        row = [by_lang[lang] for lang in LANGS[1:]]
        if any(v != en for v in row) or en not in self.rows:
            self.rows[en] = row
        return en

    def word(self, key: str) -> str:
        return self.add(WORDS[key])

    def t(self, key: str, **values) -> str:
        def fill(lang):
            vals = {k: (v[lang] if isinstance(v, dict) else v) for k, v in values.items()}
            return TEMPLATES[key][lang].format(**vals)
        return self.add({lang: fill(lang) for lang in LANGS})

    def zone(self, code: str, upper: bool = False) -> str:
        names = ZONE_NAMES[code]
        return self.add({k: v.upper() for k, v in names.items()} if upper else names)

    def joined(self, parts: list[dict], sep: str = ", ") -> dict:
        return {lang: sep.join(p[lang] for p in parts) for lang in LANGS}

    def date(self, dt, with_time: bool = True) -> dict:
        out = {}
        for lang in LANGS:
            s = f"{dt.day} {MONTH_ABBR[lang][dt.month - 1]}"
            out[lang] = f"{s} {dt:%H:%M}" if with_time else s
        return out

    def i18n(self) -> list[list[str]]:
        return [[en, *row] for en, row in self.rows.items()]
