"""Texts the dashboard's own scripts fill in at run time (time slider, review buttons, badges).

Shipped in data/bundle.js as "ui": {key: {en, ro, el, hr, no, cs}}. The page fills the
placeholders ({v}, {n} ...) in every language and registers the result with its
translator, so a string built in the browser switches language like the rest.
"""
from __future__ import annotations

from .dashboard_text import MONTH_ABBR, TEMPLATES, WORDS
from .messages import ZONE_NAMES

UI = {
    # 23: badges
    "simulated": {"en": "SIMULATED DATA", "ro": "DATE SIMULATE", "el": "ΠΡΟΣΟΜΟΙΩΜΕΝΑ ΔΕΔΟΜΕΝΑ",
                  "hr": "SIMULIRANI PODACI", "no": "SIMULERTE DATA", "cs": "SIMULOVANÁ DATA"},
    "simulated_buoys": {"en": "SIMULATED BUOYS", "ro": "GEAMANDURI SIMULATE", "el": "ΠΡΟΣΟΜΟΙΩΜΕΝΕΣ ΣΗΜΑΔΟΥΡΕΣ",
                        "hr": "SIMULIRANE PLUTAČE", "no": "SIMULERTE BØYER", "cs": "SIMULOVANÉ BÓJE"},
    "real_satellite": {"en": "REAL SATELLITE", "ro": "SATELIT REAL", "el": "ΑΛΗΘΙΝΟΣ ΔΟΡΥΦΟΡΟΣ",
                       "hr": "STVARNI SATELIT", "no": "EKTE SATELLITT", "cs": "SKUTEČNÝ SATELIT"},
    "simulated_tip": {
        "en": "Buoy readings, camera labels, alerts and lab results are simulated. Satellite and weather data are real.",
        "ro": "Citirile geamandurilor, etichetele camerei, alertele și rezultatele de laborator sunt simulate. Datele satelitare și meteo sunt reale.",
        "el": "Οι μετρήσεις σημαδούρων, οι ετικέτες κάμερας, οι ειδοποιήσεις και τα εργαστηριακά αποτελέσματα είναι προσομοιωμένα. Τα δορυφορικά και μετεωρολογικά δεδομένα είναι πραγματικά.",
        "hr": "Očitanja plutača, oznake kamere, upozorenja i laboratorijski nalazi su simulirani. Satelitski i meteorološki podaci su stvarni.",
        "no": "Bøyemålinger, kameraetiketter, varsler og labresultater er simulert. Satellitt- og værdata er ekte.",
        "cs": "Měření bójí, štítky kamery, výstrahy a laboratorní výsledky jsou simulované. Satelitní a meteorologická data jsou skutečná.",
    },
    # 17: time slider
    "time_title": {"en": "Lake status on", "ro": "Starea lacului pe", "el": "Κατάσταση λίμνης στις",
                   "hr": "Stanje jezera na dan", "no": "Innsjøens status", "cs": "Stav jezera dne"},
    "play": {"en": "Play", "ro": "Redă", "el": "Αναπαραγωγή", "hr": "Pokreni", "no": "Spill av", "cs": "Přehrát"},
    "pause": {"en": "Pause", "ro": "Pauză", "el": "Παύση", "hr": "Pauza", "no": "Pause", "cs": "Pauza"},
    "jump_case": {"en": "Go to {id}", "ro": "Mergi la {id}", "el": "Μετάβαση στο {id}", "hr": "Idi na {id}",
                  "no": "Gå til {id}", "cs": "Přejít na {id}"},
    "pass_on": {"en": "pass {date}", "ro": "trecere {date}", "el": "διέλευση {date}",
                "hr": "prolazak {date}", "no": "passering {date}", "cs": "přelet {date}"},
    "no_pass": {"en": "no clear satellite pass in the last 5 days", "ro": "nicio trecere clară a satelitului în ultimele 5 zile",
                "el": "καμία καθαρή διέλευση δορυφόρου τις τελευταίες 5 ημέρες", "hr": "nema jasnog prolaska satelita u zadnjih 5 dana",
                "no": "ingen klar satellittpassering de siste 5 dagene", "cs": "žádný jasný přelet satelitu za posledních 5 dní"},
    "case_on_day": {"en": "case {id}", "ro": "caz {id}", "el": "περιστατικό {id}", "hr": "slučaj {id}",
                    "no": "sak {id}", "cs": "případ {id}"},
    "UNKNOWN": {"en": "NO DATA", "ro": "FĂRĂ DATE", "el": "ΧΩΡΙΣ ΔΕΔΟΜΕΝΑ", "hr": "NEMA PODATAKA",
                "no": "INGEN DATA", "cs": "BEZ DAT"},
    # 18: review
    "review_q": {"en": "Your decision on {id}", "ro": "Decizia ta pentru {id}", "el": "Η απόφασή σας για το {id}",
                 "hr": "Vaša odluka za {id}", "no": "Din beslutning om {id}", "cs": "Vaše rozhodnutí k {id}"},
    "confirm": {"en": "Confirm", "ro": "Confirmă", "el": "Επιβεβαίωση", "hr": "Potvrdi", "no": "Bekreft", "cs": "Potvrdit"},
    "dismiss": {"en": "Dismiss", "ro": "Infirmă", "el": "Απόρριψη", "hr": "Odbaci", "no": "Avvis", "cs": "Zamítnout"},
    "send_team": {"en": "Send team", "ro": "Trimite echipa", "el": "Αποστολή ομάδας", "hr": "Pošalji tim",
                  "no": "Send team", "cs": "Vyslat tým"},
    "did_confirm": {"en": "Confirmed by {who} · {date}", "ro": "Confirmat de {who} · {date}",
                    "el": "Επιβεβαιώθηκε από {who} · {date}", "hr": "Potvrdio: {who} · {date}",
                    "no": "Bekreftet av {who} · {date}", "cs": "Potvrdil: {who} · {date}"},
    "did_dismiss": {"en": "Dismissed by {who} · {date}", "ro": "Infirmat de {who} · {date}",
                    "el": "Απορρίφθηκε από {who} · {date}", "hr": "Odbacio: {who} · {date}",
                    "no": "Avvist av {who} · {date}", "cs": "Zamítl: {who} · {date}"},
    "did_send_team": {"en": "Team sent by {who} · {date}", "ro": "Echipă trimisă de {who} · {date}",
                      "el": "Η ομάδα στάλθηκε από {who} · {date}", "hr": "Tim poslao: {who} · {date}",
                      "no": "Team sendt av {who} · {date}", "cs": "Tým vyslal: {who} · {date}"},
    "undo": {"en": "Undo", "ro": "Anulează", "el": "Αναίρεση", "hr": "Poništi", "no": "Angre", "cs": "Zpět"},
    "saved_here": {"en": "saved on this computer", "ro": "salvat pe acest calculator", "el": "αποθηκεύτηκε σε αυτόν τον υπολογιστή",
                   "hr": "spremljeno na ovom računalu", "no": "lagret på denne datamaskinen", "cs": "uloženo v tomto počítači"},
    "Manager": {"en": "Manager", "ro": "Manager", "el": "Διαχειριστής", "hr": "Upravitelj", "no": "Forvalter", "cs": "Správce"},
    "Researcher": {"en": "Researcher", "ro": "Cercetător", "el": "Ερευνητής", "hr": "Istraživač", "no": "Forsker", "cs": "Výzkumník"},
    "Public": {"en": "Public", "ro": "Public", "el": "Κοινό", "hr": "Javnost", "no": "Publikum", "cs": "Veřejnost"},
}


def ui_texts() -> dict:
    out = dict(UI)
    for key in ("chl_detail", "score"):
        out[key] = TEMPLATES[key]
    for key in ("RED", "AMBER", "GREEN", "no clear view"):
        out[key] = WORDS[key]
    for code, names in ZONE_NAMES.items():
        out["zone_" + code] = names
    out["months"] = MONTH_ABBR
    return out
