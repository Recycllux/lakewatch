# PelaNode LakeNexus: toate funcționalitățile, explicate funcțional și tehnic

Documentul descrie tot ce e implementat în depozitul `Recycllux/lakewatch` la data de 5 decembrie 2026, după PR 26, pentru hackathonul ProCleanLakes (14 decembrie 2026, Lacul Brateș, Galați). Toate cifrele de mai jos provin din fișierele din depozit (`data/tables/`, `data/bundle.js`, `docs/analysis/README.md`). Pentru fiecare cifră spunem dacă e reală, simulată sau o ipoteză.

Site public: https://recycllux.github.io/lakewatch/

---

## Cuprins

1. [Pe scurt](#1-pe-scurt)
2. [Ce e real, ce e simulat și ce e ipoteză](#2-ce-e-real-ce-e-simulat-și-ce-e-ipoteză)
3. [Arhitectura](#3-arhitectura)
4. [Structura depozitului](#4-structura-depozitului)
5. [Sursele de date](#5-sursele-de-date)
6. [Modelul de date (tabelele)](#6-modelul-de-date-tabelele)
7. [Pipeline-ul Python, pas cu pas](#7-pipeline-ul-python-pas-cu-pas)
8. [Analiza: linii de bază, scoruri, cazuri, KPI](#8-analiza-linii-de-bază-scoruri-cazuri-kpi)
9. [Pachetul pentru browser (`data/bundle.js`)](#9-pachetul-pentru-browser-databundlejs)
10. [Tabloul de bord (`index.html`)](#10-tabloul-de-bord-indexhtml)
11. [Ecranele de lucru (secțiunea E)](#11-ecranele-de-lucru-secțiunea-e)
12. [Prognoză, impact, hartă, lac nou, costuri, întrebări (secțiunea F)](#12-prognoză-impact-hartă-lac-nou-costuri-întrebări-secțiunea-f)
13. [Ciclul cazului, prezentare, drum, DCA, autoritate (secțiunea G)](#13-ciclul-cazului-prezentare-drum-dca-autoritate-secțiunea-g)
14. [Aplicația de date (`app/`)](#14-aplicația-de-date-app)
15. [Limbi, offline, ecrane, accesibilitate, căutare](#15-limbi-offline-ecrane-accesibilitate-căutare)
16. [Securitate și date confidențiale](#16-securitate-și-date-confidențiale)
17. [Testele](#17-testele)
18. [Cum se pornește și cum se reconstruiesc datele](#18-cum-se-pornește-și-cum-se-reconstruiesc-datele)
19. [Limite cunoscute](#19-limite-cunoscute)
20. [Ce rămâne deschis](#20-ce-rămâne-deschis)
21. [Istoricul pe PR-uri](#21-istoricul-pe-pr-uri)

---

## 1. Pe scurt

LakeNexus observă un lac din satelit (Sentinel-2) și din geamanduri PelaNode, spune când o zonă a lacului iese din normal (posibilă înflorire algală) și transformă asta într-un **caz**. Cazul are un pas următor clar („ia o probă la S1 în 48 h”), o ordine de prelevare, alerte SMS și e-mail și un traseu până la închidere. Pe lângă asta există:

- o vedere publică („e sigur lacul azi?”) pentru fiecare din cele 6 lacuri, cu harta zonelor și formulare de abonare și de raportare;
- o vedere pentru cercetători, cu exporturi CSV;
- rapoarte lunare în PDF;
- o prognoză de risc pe 5 zile;
- un contor de impact și o pagină de costuri;
- adăugarea oricărui lac în 5 minute, direct din browser;
- un „Întreabă lacul” care merge fără internet;
- un mod de prezentare pentru proiector;
- paginile despre drumul după hackathon, Directiva Cadru Apă și vederea pentru autoritatea de bazin.

**Momentul din demonstrație** este cazul **A-17, 22 august 2026, ora 13:00 (ora Galațiului)**. Atunci Sentinel-2 vede clorofila din Golful de nord-est (Z1) la de circa 2,4–2,5 ori valoarea obișnuită pentru august, după 34 °C la stația Galați pe 20–21 august. Geamandura simulată PN-02 vede înflorirea cu 29 de ore înaintea satelitului.

**Principii tehnice:**

- Site static pe GitHub Pages: fără server, bază de date, chei API sau Docker.
- Python scrie datele ca JSON, iar paginile le citesc direct.
- Totul merge offline, în afară de fundalul de hartă din satelit și de linkurile spre surse.
- Șase limbi: engleză, română, greacă, croată, norvegiană și cehă.
- Merge pe orice ecran: telefon (de la 360 px), tabletă, laptop și proiector (1920×1080), verificat pagină cu pagină.
- Poate fi găsit de motoarele de căutare și de asistenții AI: titluri și descrieri pe pagină, `hreflang` pentru cele 6 limbi, date structurate JSON-LD, `sitemap.xml`.

---

## 2. Ce e real, ce e simulat și ce e ipoteză

| Element | Stare | Detalii |
|---|---|---|
| Conturul Lacului Brateș | **real** | OpenStreetMap, way 12211362 (ODbL). Aria calculată e 20,1 km², față de 21 km² publicat. |
| Zonele Z1–Z5 | **demonstrativ** | Le-am trasat tăind conturul cu linii drepte. Nu sunt corpuri de apă oficiale. |
| Punctele de prelevare S1–S3 și pozițiile geamandurilor | **ilustrativ** | Pozițiile vin din dashboard-ul concept. Nu au fost măsurate pe teren. |
| Sentinel-2 L2A Brateș | **real** | 109 zile cu treceri între 5 dec. 2025 și 2 dec. 2026, cu 595 de valori pentru fiecare parametru (NDCI, clorofilă-a, turbiditate). |
| Clorofila-a din satelit | **real, dar estimare** | Formula Mishra & Mishra (2012) nu e calibrată pentru Brateș. Se citește ca schimbare față de normalul lacului, nu ca valoare de laborator. |
| Vremea Galați (NOAA GHCN, stația 15310) | **real, măsurat** | 1.341 de valori zilnice: temperatura medie, maximă și minimă și precipitațiile. |
| Baza de date ProCleanLakes (Excel de la organizatori) | **real** | 150 de observații publicate pentru Brateș din 2010, 2022 și 2023, publice. Plus 629 de valori confidențiale (39 de probe, 2020–2023), folosite cu acordul organizatorilor doar în vederile Manager și Cercetător, niciodată publicate. |
| Lacul Zaghen (Tulcea) | **real** | 380 de valori Sentinel-2 și conturul găsit în 115 imagini (tile 35TPL). Nu are geamanduri și nici date de teren. |
| Lacul Snagov (rularea „Adaugă un lac”) | **real** | 308 produse găsite, 145 citite, 38 de treceri senine, mediana 40,2 µg/L și 5 treceri portocalii. |
| Geamandurile PN-01..03 | **simulat** | 2.016 citiri la 15 minute (16–22 aug. 2026) și 196 de evenimente de cameră. Toate au `simulated: true`. |
| Rezultatele de laborator | **simulat** | 2 rânduri. |
| Alertele SMS și e-mail | **simulat** | 12 rânduri. Nu se trimite nimic. |
| Cazurile A-11..A-18 | **reale**, în afară de A-17 | A-11..A-16 și A-18 pornesc din Sentinel-2. A-17 e declanșat de geamandura simulată și confirmat de o trecere reală. |
| Prețurile din pagina de costuri | **ipoteză sau sursă publică** | Fiecare preț are o sursă publică sau e marcat ca ipoteză. Prețurile geamandurilor sunt ipoteze până vin cele reale de la PelaNode (pe lista Sorinei). |
| Bazinele Zaghen și Snagov | **interpretarea noastră** | Apar pe pagină cu „de confirmat”. |
| Cine răspunde de fiecare caz (pagina autorității) | **exemplu** | E o regulă: cazurile roșii merg la SGA, cele portocalii la administratorul lacului. Pagina spune asta. |
| Partenerii și finanțarea (drumul după hackathon) | **ținte** | Nu sunt acorduri. |
| Prognoza de risc pe 5 zile | **regulă deschisă, EXPERIMENTAL** | Nu e un model antrenat. |

Fiecare ecran care arată date simulate are o insignă **DATE SIMULATE** cu explicație.

---

## 3. Arhitectura

```
  surse (internet, fără conturi)          pipeline Python                     site static (GitHub Pages)
  ────────────────────────────          ────────────────────────            ──────────────────────────────
  Sentinel-2 L2A (AWS sentinel-cogs) ─┐
  NOAA GHCN / Open-Meteo ─────────────┤   ingest_*.py
  OSM (conturul lacului) ─────────────┤   import_*.py         data/tables/*.json   ─► app/ (hartă + tabele)
  Excel ProCleanLakes (data/private) ─┤   simulate_buoy.py ─► data/tables/*.geojson
  fișiere organizatori (CSV + mapping)┘   analyse.py           data/exports/*.csv   ─► vederea Cercetător
                                          build_bundle.py  ─►  data/bundle.js       ─► index.html + toate paginile
                                          build_exports.py     data/reports/*.pdf   ─► raportul lunar
                                          validate_data.py
```

- **Un singur model de date** (`pipeline/lakewatch_data/model.py`). Din el se generează schemele JSON (`data/schema/`), schema SQL pentru PostgreSQL + PostGIS (`docs/sql/schema.sql`) și documentația (`docs/data-model.md`).
- **Fără server.** Paginile încarcă `data/bundle.js` cu un simplu `<script src>`, deci merg și deschise direct de pe disc (`file://`), unde browserul refuză `fetch` pe JSON.
- **Stare locală.** Ce face utilizatorul (decizii, abonări, rapoarte cetățenești, pașii cazului, prețuri editate) rămâne în `localStorage`, în același format ca tabelele viitoare.
- **După hackathon,** tabelele JSON intră unu la unu în PostgreSQL + PostGIS. Urmează un API, apoi mutarea pe Google Cloud (Cloud SQL, Cloud Run), la aproximativ 10 €/lună.

---

## 4. Structura depozitului

```
index.html              tabloul de bord principal (4 taburi), citește data/bundle.js
report.html             raportul lunar pe lac (se salvează ca PDF)
new-lake.html           „De ce are nevoie un lac nou”
add-lake.html           „Adaugă un lac în 5 minute” (Sentinel-2 citit în browser)
cost.html               „Cât costă un lac pe an”
present.html            modul de prezentare (12 ecrane)
404.html                pagina „nu există” (noindex, cu linkuri înapoi)
sitemap.xml, robots.txt harta site-ului pentru motoarele de căutare (generate de pipeline/seo.py)
roadmap.html            „Drumul după hackathon”
wfd.html                „LakeNexus și Directiva Cadru Apă”
authority.html          „Vedere pentru autoritatea de bazin”
start.bat               pornire cu dublu-clic pe Windows
app/                    aplicația de date (hartă Leaflet + tabele), citește data/tables/
assets/
  lakewatch-ui.js       ecranele de lucru adăugate peste tabloul de bord
  ask.js                motorul „Întreabă lacul” (fără model, fără internet)
  add-lake.js           citirea Sentinel-2 în browser
  cost.js               calculul costurilor (aceeași formulă ca în Python)
  present.js            modul de prezentare
  info-pages.js / .css  drumul după hackathon, DCA și autoritatea de bazin
  favicon.ico, favicon-32/64.png, icon-180.png, icon-512.png   pictograma LakeNexus (favicon și ecranul telefonului)
  lakenexus-logo-dark.png, lakenexus-logo.png   logo-ul LakeNexus (pe fond închis, în antet / pe fond deschis)
  og-image.jpg          imaginea pentru distribuire
  vendor/               Leaflet 1.9.4 (BSD-2), geotiff.js 2.1.3 (MIT), păstrate local
data/
  raw/                  fișierele sursă (OSM, statistici Sentinel-2, vreme, organizatori)
  tables/               un fișier pe tabel (18 tabele)
  schema/               JSON Schema pe tabel (generat)
  exports/              CSV-urile publice pentru cercetători (7 fișiere)
  reports/              rapoartele PDF pe august 2026 (2 lacuri × 6 limbi)
  onboarded/            lacurile adăugate cu onboard_lake.py (Snagov)
  bundle.js             ce arată paginile (generat)
  private/              Excelul organizatorilor (IGNORAT de git, nu se publică)
pipeline/               scripturile Python (vezi secțiunea 7)
  lakewatch_data/       modulele comune: model, tabele, geometrie, texte, costuri, roadmap, risc, straturi de hartă
  seo.py                scrie blocul SEO din fiecare pagină, sitemap.xml și robots.txt
  prerender_pages.js    pune textul englezesc direct în HTML-ul paginilor de informare (pentru motoarele de căutare)
  tests/                72 de teste pytest, testul cap-coadă offline și cazurile de test pentru „Întreabă lacul”
docs/
  data-model.md         fiecare tabel și coloană (generat)
  sql/schema.sql        schița PostgreSQL + PostGIS
  analysis/README.md    rezultatele analizei (generat)
  decisions/copernicus-lwq.md  de ce nu folosim (încă) produsul Copernicus Lake Water Quality
  FUNCTIONALITATI.md    acest document
```

---

## 5. Sursele de date

| Sursă | Script | Ce aduce | Licență |
|---|---|---|---|
| **Sentinel-2 L2A**, tile 35TNL (Brateș), COG-uri din AWS Open Data `sentinel-cogs` (Element 84) | `ingest_sentinel2.py` | NDCI, clorofilă-a, turbiditate și apă liberă, pe zonă și pe trecere | Copernicus (CC BY-SA 3.0 IGO) |
| **Sentinel-2 L2A**, tile 35TPL (Zaghen) | `onboard_zaghen.py` | conturul apei libere și valorile pe 2 zone | idem |
| **NOAA GHCN-Daily**, stația Galați (WMO 15310, `ROE00108895`) | `ingest_weather.py` | temperatura medie, maximă și minimă a aerului și precipitațiile | domeniu public |
| **Open-Meteo** (opțional, ERA5) | `ingest_weather.py --source open_meteo` | adaugă vântul și radiația solară | CC BY 4.0 |
| **OpenStreetMap**, way 12211362 | `build_geometry.py` | conturul Lacului Brateș | ODbL |
| **Baza de date ProCleanLakes** (Excel, dec. 2026) | `import_pcl_database.py` | probele de apă de la Brateș, 2010–2023, doar studiile publicate | sursa originală e trecută pe fiecare rând |
| **Alte fișiere ale organizatorilor** (WP1, ICRA/PANGAEA) | `import_organiser.py` | orice parametru, cu unitățile normalizate, printr-un fișier de mapare | după sursă |
| **Copernicus Lake Water Quality** | `check_copernicus_lwq.py` | doar verifică acoperirea; nu e folosit acum | gratuit |

### Cum se citește Sentinel-2 (`ingest_sentinel2.py`)

- Din fiecare fișier se citește doar o fereastră mică în jurul lacului, de circa 300 × 300 pixeli, prin cereri HTTP pe intervale.
- Se iau pixelii din zonă, la cel puțin un pixel de 20 m de mal.
- Sunt eliminați pixelii pe care clasificarea SCL îi marchează ca nori, umbră de nori, cirrus, zăpadă, saturați sau fără date.
- **NDCI** = (B05 − B04) / (B05 + B04), mediana pe zonă.
- **Clorofila-a** = max(0; 14,039 + 86,115·NDCI + 194,325·NDCI²), după Mishra & Mishra (2012), necalibrată.
- **Turbiditatea** vine din reflectanța roșie la 665 nm (Nechad et al. 2009), în FNU.
- Calitatea primește „cloudy” când e senină mai puțin de jumătate din zonă și „suspect” când infraroșul apropiat e prea luminos pentru apă liberă (ceață ratată de SCL sau spumă).
- Statisticile pe scenă sunt păstrate în `data/raw/sentinel2/zone_stats.json`, așa că o rulare nouă descarcă doar scenele noi.

### De ce nu folosim produsul Copernicus LWQ

Decizia e în `docs/decisions/copernicus-lwq.md`:

- LWQ 100 m dă medii pe 10 zile, prea rar pentru alertare timpurie.
- La 100 m, cea mai mică zonă (Z4, 1,9 km²) are sub 200 de pixeli, față de circa 4.600 la 20 m.
- Acoperirea Brateșului nu e confirmată.

LWQ rămâne o verificare independentă pentru după hackathon.

### Excelul ProCleanLakes (`import_pcl_database.py`)

- Se citește foaia „Brates - physicochemical”, blocul WATER. Un rând este o probă, iar fiecare celulă completată devine o observație.
- Data lipsă e completată (ziua 15 sau 1 iulie), iar rândul e marcat „suspect”.
- Valorile „<LOQ” sunt sărite, iar virgula zecimală e acceptată.
- Doar punctul „middle of the lake” poate fi plasat (în zona centrală, aproximativ). „Costi village” și „lake dam” nu au coordonate în fișier.
- **Rândurile „Confidential data - unpublished” nu intră niciodată în `data/tables/`.** Alexandru (organizatori) a permis pe 6 decembrie folosirea lor în demo, cu condiția să nu fie făcute publice. Importul le scrie în `data/private/pcl_confidential.json` (ignorat de git), iar `build_private.py` face din ele `data/private/confidential.js`. `--skip-confidential` le lasă complet deoparte.
- Rezultatul: 150 de observații pentru 30 de parametri (de exemplu temperatura apei, pH, PO₄, nitrați, nitriți, amoniu, fier, mangan, aluminiu, fenoli).

### Fișierele organizatorilor (`import_organiser.py`)

Orice CSV pus în `data/raw/organiser/` cu un fișier `.mapping.json` alături (exemplu complet în `pipeline/examples/organiser/`) devine observații cu unitățile convertite. Opțiunea `--check` testează o mapare fără să scrie nimic.

---

## 6. Modelul de date (tabelele)

Fiecare fișier din `data/tables/` este un tabel, cu aceleași coloane pe care le vor avea tabelele PostgreSQL:

- Tabelele cu geometrie sunt GeoJSON FeatureCollection: `feature.id` e cheia primară, iar `feature.properties` ține coloanele.
- Celelalte tabele au forma `{"table": ..., "rows": [...]}`.
- Timpii sunt în UTC, ISO 8601 cu `Z`. Coordonatele sunt WGS84 `[lon, lat]`.
- `simulated: true` marchează fiecare valoare generată.

| Tabel | Rânduri | Ce ține |
|---|---|---|
| `lake` | 2 | Brateș și Zaghen: nume, țară, regiune, arie, sursa și licența conturului |
| `zone` | 7 | Brateș Z1–Z5 (Golful de nord-est 3,47 km², Nord-vest 4,90, Centru 6,81, Malul de sud-vest 1,89, Sud-est 3,00) și Zaghen Z1–Z2 (bazinul vestic 1,01, bazinul estic 0,64) |
| `sampling_point` | 3 | S1 (Z1), S2 (Z3), S3 (Z4) |
| `node` | 3 | geamandurile PN-01 (Z4), PN-02 (Z1), PN-03 (Z3), cu stările `moored` / `verifying` / `offline` / `maintenance` |
| `observation` | 3.371 | valori pe zonă și sursă: `sentinel2`, `noaa_ghcn`, `organiser` (și, pregătite, `copernicus_lwq`, `open_meteo`, `buoy`, `lab`); calitate `ok` / `cloudy` / `suspect` / `rejected` |
| `node_reading` | 2.016 | citirile la 15 minute: temperatura apei, O₂ dizolvat, pH, conductivitate, turbiditate, clorofilă |
| `node_event` | 196 | evenimentele de cameră (suprafață sau subacvatică) cu etichetă și încredere |
| `case` | 8 | cazurile A-11..A-18 |
| `case_evidence` | 19 | dovezile fiecărui caz (satelit, geamandură, cameră, laborator) |
| `review` | 0 | deciziile (Confirmă / Respinge / Trimite echipa); în demonstrație stau în browser |
| `citizen_report` | **0** | rapoartele cetățenilor; **rămâne gol în depozit (date personale)** |
| `subscription` | **0** | abonările la alerte; **rămâne gol în depozit (date personale)** |
| `lab_result` | 2 | rezultatele de laborator (simulate) |
| `alert` | 12 | SMS și e-mail pentru cazuri (simulate) |
| `baseline` | 172 | normalul pe zonă și lună: mediană, MAD, n |
| `zone_status` | 2.515 | nivelul zilnic pe zonă: verde, galben, roșu sau necunoscut, cu scoruri |
| `sampling_priority` | 24 | ordinea S1–S3 pentru fiecare caz, cu motive |
| `kpi` | 6 | cifrele principale (secțiunea 8) |

Pentru o coloană nouă se modifică `pipeline/lakewatch_data/model.py` și se rulează `python pipeline/build_all.py`. Testele pică dacă fișierele generate au rămas în urmă.

---

## 7. Pipeline-ul Python, pas cu pas

`python pipeline/build_all.py` rulează totul offline, din `data/raw/`:

| Script | Ce face |
|---|---|
| `build_schemas.py` | din `model.py` scrie `data/schema/*.json`, `docs/sql/schema.sql` și `docs/data-model.md` |
| `build_geometry.py` | conturul lacului, cele 5 zone, cele 3 puncte de prelevare și cele 3 geamanduri |
| `ingest_sentinel2.py` | treceri Sentinel-2 noi (doar cu internet, `requirements-ingest.txt`: rasterio, numpy) |
| `onboard_zaghen.py` | Lacul Zaghen din Sentinel-2 |
| `ingest_weather.py` | vremea de la Galați |
| `import_organiser.py` / `import_pcl_database.py` | datele organizatorilor |
| `simulate_buoy.py` | geamandurile PN-01..03 cu scenariul A-17 (determinist, cu sămânță fixă) |
| `make_sample_data.py` | un rezultat de laborator simulat și tabelul de decizii gol |
| `analyse.py` | liniile de bază, nivelurile zilnice, cazurile, pașii următori, ordinea de prelevare și KPI |
| `build_exports.py` | CSV-urile publice din `data/exports/` (doar rânduri publice) |
| `build_bundle.py` | `data/bundle.js` pentru toate paginile |
| `validate_data.py` | verifică schemele, cheile străine și geometria |
| `onboard_lake.py` | adaugă orice lac dintr-un `lake.json` (`--demo` refă rularea Snagov) |
| `print_reports.js` | tipărește rapoartele PDF cu Playwright (`node pipeline/print_reports.js 2026-08`) |
| `serve.py` | server web local pentru aplicație |

Modulele din `pipeline/lakewatch_data/`:

| Modul | Rol |
|---|---|
| `model.py` | modelul de date, sursa unică |
| `tables.py` | citește și scrie `data/tables/` |
| `geo.py` | arie, decupare, punct în poligon |
| `mgrs.py` | tile-ul Sentinel-2 dintr-o coordonată |
| `messages.py` | titlurile cazurilor și pașii următori în 6 limbi |
| `dashboard_text.py` | textele adăugate tabloului de bord |
| `ui_text.py` | toate textele ecranelor noi, în 6 limbi (ajutorul `_six(en, ro, el, hr, no, cs)`) |
| `bloom_risk.py` | regula de risc pe 5 zile |
| `map_layers.py` | sursele de poluare și rapoartele cetățenești verificate din satelit |
| `costs.py` | prețurile și calculul costului pe lac pe an |
| `roadmap.py` | drumul după hackathon, tabelul DCA și vederea autorității (structură, date, surse) |

---

## 8. Analiza: linii de bază, scoruri, cazuri, KPI

Toată analiza e în `pipeline/analyse.py`. Rezultatele sunt în `docs/analysis/README.md`.

### Linia de bază (normalul)

- Pentru fiecare zonă și moment al anului se iau toate trecerile senine din ±45 de zile. Sunt lăsate deoparte trecerile din ±5 zile față de cea evaluată.
- Normalul e mediana și MAD-ul acestor treceri.
- Cu mai puțin de 8 treceri de referință (de obicei iarna), încrederea e mică, iar nivelul nu trece niciodată de galben.

### Scorul

- **Satelit:** z robust = (valoare − mediană) / (1,4826 × MAD). MAD-ul are o limită inferioară de 10% din mediană. Scorul unei treceri e folosit 5 zile.
- **Geamandură:** fiecare geamandură e comparată cu primele ei 72 de ore, la aceeași oră din zi. Contează clorofila care crește sau oxigenul care scade, iar abaterea trebuie să țină 2 ore.

### Nivelul zonei

- **Roșu:** satelitul și geamandura trec amândouă de 2 (confirmare), sau unul singur trece de 3,5.
- **Galben:** peste 2.
- **Verde:** altfel.
- **Necunoscut:** nu există date.

### Cazurile

- Un caz se deschide la primul galben sau roșu dintr-un lac care a fost liniștit 4 zile. Ține până când lacul e din nou liniștit 4 zile.
- Zona cazului e cea cu scorul cel mai mare.
- Dovezile vin din aceeași zonă, în ±48 h.
- Fiecare caz primește un pas următor și ordinea S1–S3 în 6 limbi, plus SMS și e-mail simulate când e roșu.

| Caz | Deschis (UTC) | Zonă | Nivel | Scor | Declanșator | Pasul următor |
|---|---|---|---|---|---|---|
| A-11 | 19.12.2025 09:08 | Z2 | roșu | 4,0 | satelit | verificați geamandura cea mai apropiată, apoi prelevați la S1 în 72 h |
| A-12 | 29.12.2025 09:08 | Z4 | roșu | 4,07 | satelit | idem |
| A-13 | 07.03.2026 09:07 | Z2 | roșu | 8,45 | satelit | idem |
| A-14 | 18.05.2026 09:08 | Z2 | roșu | 3,83 | satelit | idem |
| A-15 | 25.06.2026 09:07 | Z4 | galben | 2,74 | satelit | urmăriți următoarea trecere și geamandurile |
| A-16 | 14.08.2026 09:07 | Z4 | roșu | 6,93 | satelit | prelevați la S3 în 72 h |
| **A-17** | 21.08.2026 04:00 | **Z1** | **roșu** | **11,2** | **geamandură, confirmat** | **luați o probă la S1 în 48 h (clorofilă-a, nutrienți)** |
| A-18 | 03.10.2026 09:07 | Z1 | galben | 2,7 | satelit | urmăriți |

### Încrederea în caz

Încrederea e media a patru părți:

- scorul satelitului / 3,5 (maxim 1);
- scorul geamandurii / 3,5 (maxim 1);
- încrederea camerei;
- partea de laborator: 1 confirmă, 0 contrazice, 0,5 cât timp nu există rezultat.

Pentru A-17 cele patru părți sunt 1,0, 1,0, 0,98 și 0,5, deci încrederea e **0,87**. Un laborator care confirmă o duce la **0,99**, unul care contrazice la **0,75**.

### KPI (cifrele principale)

| Cifră | Valoare | Comparat cu | Simulat? |
|---|---|---|---|
| Geamandura învață satelitul: eroarea la clorofilă | **0,8 µg/L** | 8,3 înainte de corecție | da (geamandurile) |
| Zile mai devreme decât prelevarea lunară | **16,1 zile** | vizita de rutină pe 15 ale lunii | nu |
| Episoade de înflorire prinse | **7** | 2 prinse de rutină | nu |
| Probe pe an | **7 țintite** | 36 de rutină (3 puncte × 12 luni) | nu |
| Ore în care geamandura a văzut A-17 înaintea satelitului | **29 h** | | da |
| Zile cu imagini satelitare utilizabile în 12 luni | **86** | 12 vizite pe teren | nu |

Verificarea normalului față de datele publicate: temperatura apei vara are mediana 23,5 °C (n=21) în studii și 24,6 °C pe geamandurile simulate; pH-ul are 8,75 (n=14) față de 8,70. Datele publicate nu au clorofilă-a pentru Brateș, așa că normalul din satelit nu se poate verifica încă pe teren (întrebare pentru organizatori).

---

## 9. Pachetul pentru browser (`data/bundle.js`)

`pipeline/build_bundle.py` scrie `window.LAKEWATCH_DATA` din tabele. Cheile principale:

| Cheie | Conține |
|---|---|
| `as_of`, `as_of_local` | momentul demonstrației (22 aug. 2026, 10:00 UTC, adică 13:00 la Galați) |
| `case`, `cases`, `alerts` | cazul curent, toate cazurile, alertele |
| `confidence_pct`, `calibration`, `chart` | încrederea, calibrarea satelit–geamandură, graficul din tabul 4 |
| `lake`, `lakes.zaghen` | harta Brateș (zone, geamanduri, probe) și Lacul Zaghen |
| `timeline` | fiecare zi Dec 2025–Dec 2026: nivelurile pe zone (`g`, `y`, `r`, `u`), scorurile, clorofila, trecerile, normalul |
| `forecast` | riscul pe 5 zile (reluare, data tabloului) și regula |
| `impact`, `costs` | contorul de impact, episoadele, prețurile și costurile pentru 1 și 10 lacuri |
| `lifecycle` | traseul cazului A-17 (punctul S1, valoarea obișnuită 18,2 µg/L, părțile încrederii, alertele) |
| `roadmap` | drumul după hackathon, DCA, autoritatea de bazin, sursele numerotate |
| `map_layers` | sursele de poluare și rapoartele-exemplu |
| `exports`, `reports` | linkurile spre CSV-uri și PDF-uri |
| `kpis`, `priorities`, `levels` | cifrele principale, ordinea de prelevare, nivelurile |
| `ui`, `i18n` | toate textele în 6 limbi |

Fără `data/bundle.js`, tabloul de bord revine la valorile-exemplu încorporate.

---

## 10. Tabloul de bord (`index.html`)

Un singur fișier autonom (stiluri, fonturi, biblioteca de hartă și imaginile sunt încorporate). A fost gândit pentru un proiector de 1920×1080 și se adaptează la orice ecran (vezi secțiunea 15).

- **Bara de sus:** cele 6 lacuri (Brateș, Trichonis, Langvatnet, Vrana, Medard, Zaghen), limba și eticheta „Satelit real · geamanduri simulate”. Sub 1440 px lacurile trec pe un rând propriu, care se derulează orizontal pe telefon.
- **Rolurile Manager / Cercetător / Public** stau mereu în dreapta, pe toate lățimile, și nu se mișcă atunci când schimbi rolul: aceeași poziție și aceeași mărime în toate cele trei vederi.

- **Tabul 1, Alertă și pasul următor:**
  - cazul A-17, cu pasul următor și dovezile (satelit, geamandură, cameră, laborator);
  - încrederea;
  - „Unde să prelevezi întâi” (S1–S3, cu motive);
  - anunțul public pe baza nivelurilor zonelor.
- **Tabul 2, Harta și zonele:**
  - cele 5 zone colorate după clorofila trecerii și conturate după nivel;
  - geamandurile și punctele de prelevare.
  - Stațiile WP1, punctele ICRA și canalul rămân ilustrative până vin datele organizatorilor.
- **Tabul 3, Geamandura PN-02:** citirile de la ora 13:00, iar oxigenul dizolvat arată minimul de azi-noapte față de primele trei nopți. Ficocianina nu e măsurată de geamandură și e înlocuită cu sonda de clorofilă-a.
- **Tabul 4, Prognoză, 6 lacuri și AI:**
  - trecerile reale Sentinel-2 din Golful de nord-est, cu intervalul normal lunar (p10–p90) și o prognoză simplă de trend (trendul de 48 h al geamandurii, care se stinge în 3 zile);
  - cardul de calibrare;
  - riscul de înflorire pe 5 zile.
  - Celelalte lacuri ProCleanLakes (Trichonis, Langvatnet, Vrana, Medard) sunt încă valori-exemplu; Zaghen are date reale.
- **Taste:** `1`–`4` schimbă tabul, `←` / `→` trec între taburi, `Esc` închide meniurile.
- **Fundalul hărții:** tile-uri Esri fără cheie. Fără internet, harta arată o grilă și toate straturile rămân active.

---

## 11. Ecranele de lucru (secțiunea E)

Sunt adăugate de `assets/lakewatch-ui.js`; textele sunt în `ui_text.py`, în 6 limbi.

### Cursorul de timp (tabul 2)

- Fiecare zi din decembrie 2025 până în decembrie 2026, cu nivelurile, scorurile și clorofila din `zone_status` și trecerile Sentinel-2.
- **Redă** sare din trecere în trecere, iar **Mergi la A-17** revine la caz.
- Banda de sub cursor arată cea mai rea zonă din fiecare zi.
- Lacul Zaghen are propriul cursor.

### Analiza cazului (tabul 1)

- Butoanele **Confirmă**, **Respinge** și **Trimite echipa**, plus **Anulează**.
- Decizia se păstrează în browser (`localStorage`, cheia `lakewatch-reviews`), în formatul tabelului `review`.
- Rolul activ (Manager, Cercetător, Public) apare ca autor al deciziei.

### Insignele DATE SIMULATE

Apar pe fiecare tab, cu o explicație despre ce e simulat (geamanduri, cameră, alerte, laborator) și ce e real (satelit, vreme).

### Vederea publică (`index.html#public` sau rolul Public)

**Urmează lacul ales sus.** Numele lacului, starea, harta, zonele, sfaturile și listele „Unde” se schimbă când alegi alt lac din bara de sus.

- **E sigur lacul azi?** Starea pe scurt („Atenție” sau „Arată normal”), cu data actualizării.
- **Zonele azi:**
  - o hartă mare a zonelor, colorată după starea de azi, cu etichete Z1, Z2… lizibile în mijlocul fiecărei zone;
  - o explicație scurtă și o legendă: roșu = evitați contactul, galben = atenție, verde = normal;
  - lista zonelor, cu un pătrățel de aceeași culoare ca pe hartă.
  - **Ce desenăm pe fiecare lac:**
    - Brateș (5 zone) și Zaghen (2 zone) au conturul real al zonelor și nivelurile zilnice din pachet.
    - Trichonis, Langvatnet, Vrana și Medard nu au contur în date. Zonele lor apar ca cercurile de pe harta principală, iar numele zonelor sunt traduse în 6 limbi (`pz_*` în `ui_text.py`).
- **Ce să faceți:** cu zone roșii, trei sfaturi (nu înotați, țineți copiii și câinii departe de spumă, spălați-vă după contact). Doar cu zone galbene, ultimele două. Altfel, „niciun sfat special azi”.
- **Pe laptop și proiector, fără scroll în card:** lista zonelor și sfaturile stau lângă hartă, iar harta se mărește sau se micșorează după înălțimea ecranului. Pe 1920×1080 totul încape. Pe un ecran mai scund se derulează pagina întreagă, nu cardul. Pe telefon totul e pe o coloană.
- **Primește o alertă:** e-mail sau telefon și o zonă a lacului ales, în formatul tabelului `subscription`.
- **Raportează ce vezi:**
  - tipul observației: apă verde, spumă, pești morți, miros sau altceva;
  - zona lacului ales;
  - o fotografie, micșorată în browser la cel mult 640 px JPEG;
  - un comentariu.
  - Formatul e cel al tabelului `citizen_report`.
- Fiecare abonare și raport își păstrează lacul (`lake_id`) și apare ca „Brateș · Z1 · Golful de nord-est”. Verificarea din satelit a raportului se face doar pe Brateș, unde avem seria zilnică pe zone.
- Ambele formulare rămân în browser (`lakewatch-subscriptions`, `lakewatch-reports`). **Nu se trimite nimic.**

### Vederea Cercetător (`index.html#research` sau rolul Cercetător)

- CSV-urile din `data/exports/`: `baseline`, `cases`, `node_readings`, `observations_field`, `observations_sentinel2`, `observations_weather` și `zone_status`, doar rânduri publice.
- O notă de metodă și un explorator al stării zilnice pe zone pentru Brateș (titlul o spune), cu filtre pe dată, zonă și „doar zilele cu trecere a satelitului”, aliniate pe un rând, care descarcă rândurile selectate.
- Un al doilea buton descarcă ce s-a păstrat în browser: decizii, rapoarte, pașii cazului.
- Linkuri spre lacul nou, adăugarea unui lac, costuri, drumul după hackathon, DCA și autoritatea de bazin.

### Alerta (în subsol: „Alertă trimisă … prin SMS și e-mail”)

Arată SMS-ul și e-mailul primite de administratorul lacului pentru caz, în limba paginii, abonații de pe acest calculator care le-ar primi și toate alertele din tabelul `alert`. Totul e simulat.

### Raportul lunar (`report.html?lake=brates&month=2026-08&lang=ro`)

- Un raport pe lac, cu selector de lac. Conține:
  - luna pe scurt;
  - nivelurile zonelor zi de zi;
  - clorofila la fiecare trecere;
  - cazurile și alertele;
  - rezultatele pe 12 luni.
- Brateș și Zaghen au rapoarte reale. Celelalte patru lacuri spun că LakeNexus nu are încă date pentru ele.
- **Salvează ca PDF** tipărește din browser. PDF-urile gata făcute pentru august 2026 (2 lacuri × 6 limbi) sunt în `data/reports/`.

### Lacul Zaghen (al doilea lac, doar din satelit)

- Fără geamanduri și fără date de teren.
- Conturul este bazinul de apă liberă găsit în 115 imagini ale anului (tile 35TPL), împărțit într-o zonă vestică și una estică.
- Clorofila e luată doar din pixelii de apă liberă, pentru că stuful și plantele plutitoare ar arăta ca algele.
- Are 47 de zile senine, aceleași reguli de normal și niveluri ca Brateș, apare pe hartă cu cursor propriu, are raport lunar și intră în exporturile CSV.

### De ce are nevoie un lac nou (`new-lake.html`)

- Cei cinci pași gratuiți: un punct, un contur, zone, un an de Sentinel-2, apoi harta și raportul.
- Ce îl face mai bun mai târziu: probe de laborator, geamanduri PelaNode, contacte pentru alerte.
- Limitele, cu Zaghen ca exemplu lucrat.

---

## 12. Prognoză, impact, hartă, lac nou, costuri, întrebări (secțiunea F)

### F1. Riscul de înflorire pe 5 zile (tabul 4, marcat EXPERIMENTAL)

Riscul e scăzut, mediu sau ridicat, pe zonă și zi. Regula e deschisă (`bloom_risk.py`), nu un model antrenat:

- **0,35 ×** nivelul ultimei treceri senine (scorul / 3,5);
- **+ 0,25 ×** creșterea față de trecerea anterioară (raportată la 2);
- **+ 0,25 ×** zilele calde (de la 20 °C la 30 °C);
- **+ 0,15 ×** zilele uscate (sub 10 mm de ploaie în 3 zile).
- Primii doi termeni se sting în 6 zile.
- Riscul e **ridicat de la 0,50** și **mediu de la 0,40**. O trecere e folosită cel mult 20 de zile.

Trei moduri de vizualizare:

- **Reluare:** prognoza emisă pe 19 aug. 2026, cu vremea măsurată la Galați. Arată Z1 cu risc ridicat de pe 20 august, deci înainte de A-17.
- **Data tabloului:** prognoza emisă pe 22 aug. 2026.
- **Live:** browserul cere prognoza Open-Meteo pentru lac și aplică aceeași regulă. Offline, pagina spune asta.

**Verificarea pe tot anul:** 48 din 140 de avertizări ridicate au fost urmate de galben sau roșu în 5 zile (circa 1 din 3, față de 1 din 11 la întâmplare). 33% dintre trecerile la galben sau roșu au fost avertizate.

### F1. Contorul de impact și „Cu și fără LakeNexus”

- **Contorul** (în subsol, vederea Manager) arată episoadele găsite, zilele câștigate, probele economisite și banii economisiți din decembrie 2025.
  - Comparația e cu o vizită de rutină pe 15 ale fiecărei luni, cu 3 puncte.
  - Sunt numărate doar episoadele reale din Sentinel-2 (A-17 e simulat).
  - Prețurile vin din `costs.py`: vizita pe teren 250 €, proba de laborator 90 €. Ambele sunt ipoteze, de înlocuit cu cele ale administratorului.
- **Cu și fără LakeNexus** (clic pe contor) arată aceleași 12 luni pe o axă: episoadele, vizitele de rutină (care prind un episod doar dacă mai ține în ziua vizitei) și LakeNexus, cu zilele câștigate, vizitele, probele și costul fiecăruia.

### F2. Sursele de poluare și rapoartele cetățenilor pe hartă

Două straturi noi pe harta Brateș, fiecare cu propriul comutator (`map_layers.py`).

- **Sursele de poluare (aproximative)**, din descrieri publicate:
  - pârâul Ghimia, care leagă lacul de Prut (limnology.ro, 2012);
  - terenul agricol de pe partea de lac desecată în 1947–1949;
  - piscicultura de pe tot lacul, care e concesionat și repopulat (financiarul.ro);
  - marginea orașului Galați, unde stațiile de canalizare doar separă solidele (PMC3415155).
  
  Clic pe o sursă arată ce aduce, zona afectată și nivelul ei la data tabloului, ce poate face administratorul și referința. Locurile sunt desenate pe malul descris de sursă, nu la guri de vărsare măsurate, iar fiecare fereastră spune asta.
- **Rapoartele cetățenilor, verificate din satelit:**
  - Sunt incluse rapoartele din vederea publică și șase exemple marcate ca atare.
  - Fiecare raport e comparat cu cea mai apropiată trecere senină a zonei lui, în ±5 zile:
    - scor de cel puțin 2: „satelitul confirmă”;
    - scor mai mic: „nu se vede”;
    - pești morți, miros și altele: „satelitul nu poate vedea”, cu nivelul zonei;
    - „fără imagine senină” sau „se așteaptă trecerea următoare” când nu există imagine.
  - Exemplele există doar în pachet; tabelul `citizen_report` rămâne gol.

### F3. Adaugă un lac în 5 minute (`add-lake.html`)

Desenezi malul oricărui lac pe hartă, iar browserul citește un an de Sentinel-2 L2A direct din arhiva AWS Open Data (`sentinel-cogs` permite citirea din orice pagină web). Nu e nevoie de server sau de cont.

1. Se calculează tile-ul Sentinel-2 din contur.
2. Se listează fiecare produs din perioadă.
3. Produsele cu prea mulți nori sunt sărite.
4. Pentru fiecare produs se citește o fereastră mică din 5 benzi: SCL, B03, B04, B05 și B08.
5. Pixelii seniní de apă liberă din contur dau un NDCI median, transformat în clorofilă-a.
6. Fiecare trecere e comparată cu normalul lacului pentru acea perioadă, cu aceleași praguri ca la Brateș.

- **Rezultat:** un grafic trecere cu trecere, un CSV și un `lake.json`. 12 luni durează circa un minut, 3 luni circa 15 secunde.
- **Același calcul în pipeline:** `python pipeline/onboard_lake.py lake.json`. Pe Snagov, în iunie 2026, browserul și pipeline-ul dau aceeași clorofilă cu o diferență de cel mult 0,2 µg/L.
- **Offline:** „Vezi rularea înregistrată” (`add-lake.html?demo=1`) reia rularea Snagov.
- **Limite:**
  - Formula nu e calibrată pentru un lac nou.
  - Se citește un singur tile.
  - Browserul refuză contururi peste 60 km²; pentru acestea se folosește pipeline-ul.

### F4. Cât costă un lac pe an (`cost.html`)

Pagina compară trei feluri de a urmări un lac, pe lac și pe an:

- **Clasic:** o vizită cu barca pe lună, cu probe la 3 puncte.
- **LakeNexus doar satelit:** o vizită țintită și o probă pe episod, plus cloud și timpul personalului.
- **LakeNexus cu geamanduri:** la fel, plus geamandurile, sondele și camerele împărțite pe durata de viață, întreținerea, datele mobile și vizitele de service.

**Rezultatul implicit pentru un lac:** clasic **6.240 €**, doar satelit **3.364 €**, cu 3 geamanduri **9.059 €**. La 10 lacuri, costurile comune se împart și varianta doar satelit coboară la **2.738 €** pe lac. Pentru un singur lac, geamandurile costă mai mult decât metoda clasică; ce cumpără ele e timpul (o citire la 15 minute, noaptea și sub nori), iar pagina o spune.

Prețurile (`costs.py`):

| Preț | Valoare | Sursă |
|---|---|---|
| vizita pe teren | 250 € | ipoteză |
| proba de laborator | 90 € | ipoteză |
| GitHub Pages | 0 € | limitele GitHub Pages |
| datele Sentinel | 0 € | ESA, acces gratuit |
| Cloud SQL (db-f1-micro) | 8 €/lună | prețuri Cloud SQL |
| discul din cloud | 2 €/lună | ipoteză |
| Cloud Run | 0 €/lună | nivelul gratuit Cloud Run |
| ora de lucru | 12 € | câștigul salarial mediu INS |
| timpul pe platformă | 4 h/lună | ipoteză |
| timpul de analiză | 2 h/lună | ipoteză |
| corpul geamandurii | 1.500 € | **ipoteză, de înlocuit cu prețul real PelaNode** |
| sonda | 2.500 € | **ipoteză, de înlocuit** |
| camera | 300 € | **ipoteză, de înlocuit** |
| durata de viață | 5 ani | ipoteză |
| întreținerea | 15%/an | ipoteză |
| datele mobile | 5 €/lună | ipoteză |
| vizitele de service | 4/an | ipoteză |

- Fiecare valoare se poate schimba în pagină; schimbarea rămâne în browser.
- Numărul de lacuri și comutatorul Google Cloud intră în URL (`cost.html?lakes=10&cloud=0`).
- Același calcul există de două ori: `costs.per_lake_year()` în Python și `perLakeYear()` în `assets/cost.js`. Un test verifică totalurile.

### F5. Întreabă lacul

Butonul galben deschide un chat. Poți scrie în oricare dintre cele 6 limbi, de exemplu „Cum a fost lacul în august?”, „Golful de nord-est în iulie” sau „Spune-mi despre cazul A-17”. Răspunsul vine în limba tabloului.

- **Fără model și fără internet.** `assets/ask.js` recunoaște:
  - lacul (Brateș sau Zaghen);
  - zona, după cod sau după nume, în orice limbă;
  - luna, ziua sau anul;
  - id-ul unui caz;
  - subiectele: starea, cazurile, riscul, geamandurile, economiile, costurile, înotul.
  
  Apoi citește răspunsul din `data/bundle.js`. Nimic din ce scrii nu iese din browser și nu e nevoie de cheie API.
- **Fiecare răspuns arată datele folosite.** Dacă întrebarea nu e înțeleasă, spune asta și propune exemple. Un lac fără date (Trichonis, Langvatnet, Vrana) primește un „nu avem date” cu link spre „Adaugă un lac”.
- **„Azi”** înseamnă data tabloului (22 aug. 2026). La întrebările despre înot se adaugă că informația vine din satelit și nu e o decizie oficială de îmbăiere.
- **Teste:** 22 de întrebări în 6 limbi (`pipeline/tests/ask_cases.js`), iar cifrele din august trebuie să se potrivească cu pachetul.

---

## 13. Ciclul cazului, prezentare, drum, DCA, autoritate (secțiunea G)

### G1. De la alertă la caz închis (tabul 1, sub butoanele de decizie)

1. **Alertă trimisă:** din tabelul `alert`.
2. **Decizie:** Confirmă, Respinge sau Trimite echipa.
3. **Probă la S1:** un buton.
4. **Rezultat de laborator:** clorofila-a, plus fosforul total dacă există.
5. **Caz închis:** ca înflorire confirmată sau ca alarmă falsă.

- Rezultatul de laborator schimbă încrederea cu aceeași regulă ca în Python. Peste valoarea obișnuită a zonei (18,2 µg/L) rezultatul confirmă și încrederea trece de la 0,87 la 0,99. Sub ea, rezultatul contrazice și încrederea scade la 0,75.
- Respingerea închide cazul ca alarmă falsă.
- **Ceasul demonstrației** pornește din momentul tabloului: decizia la 22 aug. 13:00, proba la 15:00, laboratorul pe 23 aug. la 11:00, închiderea pe 23 aug. la 15:00.
- Pașii se păstrează în browser (`localStorage`, cheia `lakewatch-lifecycle`), iar **„Pornește demonstrația din nou”** îi șterge.
- CSV-ul local din vederea Cercetător include proba, rândurile de laborator (în forma `lab_result`) și închiderea.
- Interfața JS: `window.LakeWatchLifecycle`.

### G2. Modul de prezentare (`present.html`, „▶ Prezentare” în subsol)

Povestea A-17 în 12 ecrane cu text mare:

1. titlul;
2. problema (2 din 7 episoade găsite de vizitele de rutină);
3. alerta (A-17 la 43,8 µg/L, de 2,4 ori normalul);
4. unde să prelevezi întâi (S1);
5. următoarele 5 zile;
6. de la alertă la caz închis;
7. vederea publică;
8. impactul;
9. costul;
10. orice lac în 5 minute (Snagov);
11. întreabă lacul;
12. întrebări, cu link spre drumul după hackathon.

- Toate cifrele vin din pachet. Ecranele cu date simulate sunt marcate.
- Fiecare ecran are „Arată în aplicație”.
- Navigare: `←` / `→`, spațiu, `Home` / `End`, `F` pentru ecran complet. `?lang=ro&s=3` deschide direct ecranul 3 în română.
- 6 limbi, offline.

### G3. Drumul după hackathon (`roadmap.html`)

- **Trei etape** (din anexa tehnică):
  - Etapa 1, lunile 0–6: doar software;
  - Etapa 2, lunile 6–18: pilot pe Lacul Brateș;
  - Etapa 3, din anul 2: șase lacuri și mai departe.
- **Calendarul:**
  - dec. 2026: demonstrația de la hackathon;
  - T1 2027: nodul V1 „Scout” (flotor, două camere, GNSS, 4G);
  - T1 2027: procesarea pe Google Cloud, în fiecare noapte, pentru 6 lacuri;
  - mijlocul lui 2027: nodul V2 „Survey”, cu 2–3 noduri pe Brateș;
  - 2028: V3 „Fleet” și un API deschis.
- **De la GitHub Pages la Google Cloud:** circa 10 €/lună (120 €/an).
- **Banii pentru pilot**, calculați din prețurile paginii de costuri:
  - Brateș cu 3 geamanduri: hardware 12.900 €, funcționare 6.479 €, deci **19.379 € în primul an**;
  - șase lacuri doar din satelit: **16.704 €/an** (2.784 € pe lac).
- **Parteneri țintă:**
  - Apele Române (ABA Prut-Bârlad, SGA Galați);
  - ICRA;
  - echipele ProCleanLakes WP1;
  - Primăria Galați;
  - un laborator universitar din Galați;
  - APM Galați.
- **Finanțare posibilă:**
  - Horizon Europe, Misiunea „Restore our Ocean and Waters” 2027;
  - LIFE;
  - Programul Dezvoltare Durabilă 2021–2027;
  - piloți municipali și achiziții de inovare.
- Totul e marcat ca **țintă**, cu surse numerotate.

### G4. LakeNexus și Directiva Cadru Apă (`wfd.html`)

Elementele de calitate din Anexa V pentru lacuri, comparate cu metoda românească de clasificare (Anexa 6.1 Apele Române) și cu ce dă LakeNexus:

| Element DCA | Ce dă LakeNexus | Potrivire |
|---|---|---|
| Fitoplancton (compoziție, abundență, biomasă) | clorofila-a din Sentinel-2 la fiecare trecere senină (86 la Brateș într-un an): biomasa, nu speciile | parțial |
| Transparență | turbiditatea la 15 minute pe geamanduri (simulată) | parțial |
| Condiții termice | temperatura apei la 15 minute (simulată) și temperatura aerului în regula de risc | parțial |
| Regimul de oxigen | oxigenul dizolvat la 15 minute, inclusiv minimul de noapte (simulat) | susține |
| Nutrienți (N, P) | nu din spațiu: prin laborator, când un caz cere o probă | prin laborator |
| Poluanți specifici și substanțe prioritare | nu se măsoară; LakeNexus spune unde să se preleveze | nu |
| Hidromorfologie | încă nu; masca de apă liberă ar putea arăta un lac care se micșorează | nu |

- **Frecvența:** minimul Directivei este fitoplancton la 6 luni și fizico-chimice la 3 luni. LakeNexus are 86 de treceri senine pe an și geamandurile citesc la 15 minute.
- Pagina explică și legătura cu Directiva privind apele de îmbăiere (2006/7/CE, art. 8, cianobacterii) și cu exporturile spre baza de date a autorității.
- **Pagina spune clar că LakeNexus nu înlocuiește clasificarea oficială făcută de laboratoare acreditate.**

### G5. Vederea pentru autoritatea de bazin (`authority.html`)

Ce ar vedea Apele Române:

- **Filtru pe bazin:** toate bazinele sau unul singur.
- **Patru cifre:**
  - lacuri urmărite: 3;
  - cazuri deschise: 1, adică A-17 cât timp nu e închis în tablou;
  - cazuri închise: 7;
  - mediana zilelor până la închidere: 7,6.
- **Lacurile:**

| Lac | Administrația bazinală | Urmărit prin | Zile satelit utilizabile | Sursa bazinului |
|---|---|---|---|---|
| Brateș (Galați) | ABA Prut-Bârlad, SGA Galați | satelit + geamanduri (simulate) | 86 | document Apele Române LI-465 (confirmat) |
| Zaghen (Tulcea) | ABA Dobrogea-Litoral, SGA Tulcea | doar satelit | 47 | document LI-522, **de confirmat** |
| Snagov (Ilfov) | ABA Buzău-Ialomița | doar satelit | 38 | planul de management ABABI, **de confirmat** |

- **Cazurile:** cine le-a deschis (LakeNexus prin satelit sau prin geamandurile simulate), responsabilul (exemplu), data închiderii și zilele cât a stat deschis.
- **Tabelul pe instituții:** LakeNexus (alerte automate), SGA (probe) și administratorul lacului. DSP este informată la cazurile roșii.
- **Exemplu, nu înregistrare reală:** nicio instituție nu a folosit încă LakeNexus, așa că responsabilul vine dintr-o regulă (roșu la SGA, portocaliu la administrator). Cazurile, datele și nivelurile sunt cele reale.
- A-17 urmează ciclul cazului din tablou: dacă îl închizi acolo, apare închis și aici.

---

## 14. Aplicația de date (`app/`)

O aplicație statică separată (`app/index.html`, `app/js/data.js`, `app/js/main.js`) care citește direct `data/tables/*.json`, fără API:

- harta Leaflet cu conturul, zonele, punctele de prelevare și geamandurile;
- cazul deschis, cu pasul următor și dovezile;
- tabelele de date, primele rânduri din fiecare, cu numărul total;
- limbile RO și EN, cu insignă DATE SIMULATE.

Arată că fiecare fișier din `data/tables/` devine un tabel PostgreSQL după hackathon. Pornire: `python pipeline/serve.py`, apoi http://127.0.0.1:8000/app/.

---

## 15. Limbi, offline, ecrane, accesibilitate, căutare

- **6 limbi** pe toate paginile: EN, RO, EL, HR, NO, CS.
  - Alegerea e ținută în `localStorage` (`lakewatch-lang`) și poate fi forțată cu `?lang=ro`, inclusiv pe `index.html`.
  - Datele și numerele sunt formatate după limbă (de exemplu „7,6” în română și „7.6” în engleză).
  - Toate textele sunt în Python (`ui_text.py`, `messages.py`, `dashboard_text.py`), cu un test care cere text completat în toate limbile.
- **Offline:**
  - Toate paginile merg fără internet: datele sunt în `data/bundle.js`, iar bibliotecile sunt în `assets/vendor/`, fără CDN.
  - Fără internet lipsesc doar fundalul de hartă din satelit, prognoza „Live” (Open-Meteo), citirea de imagini noi în „Adaugă un lac” (rularea înregistrată merge) și linkurile spre surse.
  - Paginile merg și deschise direct de pe disc.

### Ecrane: de la telefon la proiector

Toate paginile au fost verificate automat (Playwright) la 320, 360, 390, 414, 768, 1024, 1280, 1366 și 1920 px, în toate cele 6 limbi: fără depășiri orizontale și fără text tăiat.

- **Proiector (≥1440 × ≥900):** ciclul cazului pe orizontală, dovezile pe 4 coloane și spațiere strânsă. Cardul cazului A-17 încape întreg la 1920×1080 în toate limbile.
- **Laptop (1024–1439 px):** lacurile au un rând propriu, iar taburile își împart rândul și textul lor trece pe două rânduri. Contoarele din subsol trec pe rândul următor, iar butonul „Întreabă lacul” are culoarul lui și nu mai acoperă nimic.
- **Tabletă și telefon (≤1023 px):**
  - pagina se derulează normal, iar cardurile nu mai „prind” degetul;
  - pe harta Leaflet un deget derulează pagina; o atingere pe hartă o activează pentru tras, iar o atingere în afara ei o eliberează (mesajul e tradus în 6 limbi);
  - navigare compactă, cu butonul „Întreabă lacul” doar ca pictogramă; tooltip-urile se ascund la derulare.
- **Raportul lunar:** harta de căldură se derulează orizontal pe telefon, iar bara lipicioasă e oprită acolo.

### Accesibilitate (auditul ui-ux-pro-max, toate cele 13 observații rezolvate)

- **Contrast:** textele mici și notele au cel puțin 4,5:1 pe fundalul închis; culorile din raport și din prezentare au fost închise sau deschise unde nu treceau.
- **Ținte de atingere:** 44 px pe ecranele tactile și 24 px pe desktop (rolurile, taburile, butoanele, punctele din prezentare).
- **Etichete:** `aria-label` pe câmpul de raport și pe câmpul „Întreabă lacul”; un link „Sari la conținut” spre `#main`, tradus.
- **Pictograme SVG în loc de emoji:** în ecranele de lucru, în „Întreabă lacul”, în prezentare și pe linkul „▶ Prezentare”, care are acum spațiu față de text.
- **Font:** cel puțin 12 px peste tot; `color-scheme: dark`, ca bara de derulare și controalele native să fie închise.
- Temă întunecată; culorile graficului de costuri sunt validate pentru contrast și daltonism.

### Motoare de căutare și de răspuns (SEO / AEO)

- **`pipeline/seo.py`** scrie în fiecare pagină un bloc `<!-- seo:start -->…<!-- seo:end -->`, care se poate regenera oricând:
  - titlu și descriere proprii pe pagină, `robots`, `theme-color`, pictograme;
  - `hreflang` pentru cele 6 limbi plus `x-default`; adresa canonică și `og:url` urmează `?lang=`;
  - Open Graph și Twitter card, cu `assets/og-image.jpg`;
  - date structurate JSON-LD: WebSite, Organization (PelaNode), WebPage cu imagine, WebApplication pe `index.html` și BreadcrumbList pe celelalte pagini.
- Același script scrie **`sitemap.xml`** (54 de adrese: 9 pagini × 6 limbi, cu alternative) și **`robots.txt`**.
- **`pipeline/prerender_pages.js`** pune textul englezesc direct în HTML-ul paginilor `roadmap`, `wfd`, `authority`, `cost` și `new-lake`, ca să-l poată citi un robot fără JavaScript. Pagina îl înlocuiește la încărcare, deci nimic nu apare de două ori.
- **`404.html`** e marcată `noindex` și duce înapoi la tabloul de bord.
- Niciun e-mail în cod sau în datele structurate (verificat de test).
- **De făcut de proprietar:** trimiterea `sitemap.xml` în Google Search Console (`robots.txt` de sub `/lakewatch/` nu e citit de motoare) și, opțional, linkuri sociale și un contact pentru Organization.

---

## 16. Securitate și date confidențiale

- **Excelul organizatorilor nu se publică.** Stă în `data/private/`, ignorat de git (`.gitignore`).
- **Datele confidențiale (acordul lui Alexandru din 6 dec.: se pot folosi în demo, dar nu se fac publice):**
  - stau doar în `data/private/` (`pcl_confidential.json` și `confidential.js`), deci nu ajung pe GitHub Pages;
  - tabloul de bord le cere doar în vederile Manager și Cercetător; vederea Public nu le încarcă deloc;
  - se văd doar pe ecran, marcate „CONFIDENȚIAL · NU SE PUBLICĂ”, fără buton de descărcare; nu intră în `data/tables/`, `data/exports/`, `data/bundle.js` sau rapoarte;
  - zip-ul offline obișnuit nu le conține; `make_offline_package.py --with-confidential` face `...-CONFIDENTIAL.zip`, doar pentru laptopul de demo, care nu se trimite nimănui;
  - testul `test_private_folder_is_never_published` verifică toate acestea.
- **Datele personale nu intră în depozit.** Tabelele `subscription` și `citizen_report` sunt goale, iar un test din `test_dashboard.py` verifică asta. Ce introduce publicul rămâne doar în browserul lui.
- **Nicio cheie API** în cod. Toate sursele folosite (AWS Open Data, NOAA, Open-Meteo, OSM, tile-urile Esri) merg fără cont.
- **Nu se trimite nimic.** SMS-urile și e-mailurile sunt simulate, iar „Întreabă lacul” nu trimite textul nicăieri.
- **Exporturile CSV** conțin doar rânduri publice, fiecare cu licența sursei.

---

## 17. Testele

`python -m pytest -q pipeline/tests` rulează **72 de teste**, toate trecute la 5 dec. 2026:

| Fișier | Teste | Ce verifică |
|---|---|---|
| `test_foundation.py` | 11 | schemele generate la zi, validarea tabelelor, aria lacului, zonele și punctele, reproductibilitatea, marcajul `simulated`, Lacul Zaghen |
| `test_data_sources.py` | 12 | Sentinel-2, vremea, importul organizatorilor, simulatorul de geamandură |
| `test_pcl_database.py` | 3 | importul Excelului, inclusiv că rândurile confidențiale nu intră |
| `test_analysis.py` | 9 | liniile de bază, scorurile, cazurile, KPI-urile |
| `test_seo.py` | 3 | blocul SEO la zi pe fiecare pagină, JSON-LD valid, 7 `hreflang` pe pagină, `sitemap.xml` și `robots.txt` valide, niciun e-mail |
| `test_dashboard.py` | 34 | pachetul, tabelele `subscription` și `citizen_report` goale, textele în 6 limbi, prognoza, impactul, costurile (Python față de JS), „Întreabă lacul” (22 de întrebări), ciclul cazului, prezentarea, drumul, DCA și autoritatea (surse, ținte, marcaje „de confirmat”) |

Pe lângă teste:

- `node pipeline/tests/e2e_offline.js` deschide fiecare pagină fără internet, în 6 limbi, și parcurge povestea A-17.
- Fiecare pagină a fost verificată în Chromium (Playwright) în toate cele 6 limbi: fără chei de text netraduse, fără `NaN` sau `undefined`, fără depășiri de ecran și fără erori JS, la lățimile din secțiunea 15.

---

## 18. Cum se pornește și cum se reconstruiesc datele

Ai nevoie de Python 3.10 sau mai nou.

```
python pipeline/serve.py          # aplicația la http://127.0.0.1:8000/app/, tabloul de bord la http://127.0.0.1:8000/
```

Pe Windows: dublu-clic pe `start.bat`. Paginile se pot deschide și direct din fișier (`index.html`).

**Reconstruire și verificare (offline):**

```
pip install -r requirements.txt
python pipeline/build_all.py
python -m pytest pipeline/tests
```

**Date noi (cu internet, fără conturi):**

```
pip install -r requirements-ingest.txt
python pipeline/ingest_sentinel2.py
python pipeline/ingest_weather.py            # sau --source open_meteo
python pipeline/import_organiser.py
python pipeline/import_pcl_database.py data/private/Database_PCL_HackatonVersion.xlsx
python pipeline/simulate_buoy.py
python pipeline/build_all.py
```

**Un lac nou:** `python pipeline/onboard_lake.py lake.json` (fișierul `lake.json` vine din `add-lake.html`).

**Rapoartele PDF:** `node pipeline/print_reports.js 2026-08`, apoi `python pipeline/build_bundle.py`.

**SEO, după ce schimbi titluri sau pagini:** `python pipeline/seo.py`, apoi `NODE_PATH=$(npm root -g) node pipeline/prerender_pages.js`.

---

## 19. Limite cunoscute

- **Clorofila din satelit nu e calibrată** pentru Brateș, iar datele publicate nu au clorofilă-a. Se citește ca schimbare față de normal. Corecția „geamandura învață satelitul” e demonstrată doar pe date simulate.
- **Zonele Z1–Z5 sunt demonstrative**, iar S1–S3 și pozițiile geamandurilor nu sunt măsurate pe teren.
- **Geamandurile, camerele, alertele și laboratorul sunt simulate.** A-17 e construit pe un semnal real din satelit, dar declanșatorul lui e simulat.
- **Iarna normalul e slab** (sub 8 treceri de referință), așa că nivelul nu trece de galben.
- **Prognoza de risc e o regulă simplă**, nu un model antrenat. Prinde circa 1 din 3 avertizări corect.
- **Prețurile geamandurilor sunt ipoteze** până vin cele reale de la PelaNode.
- **„Adaugă un lac”** citește un singur tile, refuză contururi peste 60 km² în browser și nu creează automat zone, niveluri zilnice și raport (pentru asta se urmează pașii de la Zaghen).
- **Celelalte lacuri ProCleanLakes** (Trichonis, Langvatnet, Vrana, Medard) au încă valori-exemplu în tabul 4 și în vederea publică, unde zonele lor sunt cercuri, nu contururi.
- **Exploratorul zilnic din vederea Cercetător** arată doar seria Brateș.
- **„Întreabă lacul”** înțelege doar tiparele pe care le cunoaște. Nu e un model de limbaj.
- **Ce introduce utilizatorul** (decizii, rapoarte, pași) rămâne pe calculatorul lui. Nu există încă un server comun.
- **Bazinele Zaghen și Snagov** și responsabilii cazurilor sunt de confirmat sau exemple.

---

## 20. Ce rămâne deschis

- **Prețurile reale PelaNode** (corp, sondă, cameră, durata de viață, întreținere, date mobile, vizite de service), pe lista Sorinei (`lakewatch-todo/lista-sorina.md` în fișierele proiectului). Anexa tehnică dă circa 1.700–2.100 € pentru un nod de bază și 1.500–2.500 € pentru fiecare fluorimetru Cyclops.
- **Datele organizatorilor** (WP1, ICRA): stațiile, punctele și eventual clorofila-a de teren, pentru verificarea normalului din satelit.
- **Confirmarea cu Apele Române** a bazinelor pentru Zaghen și Snagov și a oficiului local pentru Snagov.
- **Copernicus LWQ:** rularea `check_copernicus_lwq.py` pentru acoperirea Brateșului.
- **După hackathon:** PostgreSQL + PostGIS (`docs/sql/schema.sql`), un API și Google Cloud (Cloud SQL, Cloud Run), conform `roadmap.html`.

---

## 21. Istoricul pe PR-uri

| PR | Ce a adus |
|---|---|
| 1 | fundația: modelul de date JSON, geometria Brateș, aplicația statică |
| 2 | secțiunea B: Sentinel-2, vremea Galați, importul organizatorilor, simulatorul de geamanduri |
| 3 | importul bazei de date ProCleanLakes pentru Brateș (fără rândurile confidențiale) |
| 4 | secțiunea C: liniile de bază, scorurile, cazurile, pașii următori, KPI |
| 5 | secțiunea D: tabloul de bord citește datele reale (A-17 pe 22 august) |
| 6 | secțiunea E, partea 1: cursorul de timp, analiza cazului, insignele DATE SIMULATE |
| 7 | scoaterea workflow-ului de teste din GitHub Actions (testele se rulează local) |
| 8 | secțiunea E, partea 2: vederea publică, alertele și rapoartele, vederea Cercetător cu CSV |
| 9 | secțiunea E, părțile 3–4: alertele, rapoartele lunare pe lac, Lacul Zaghen, „De ce are nevoie un lac nou” |
| 10 | secțiunea F, partea 1: riscul pe 5 zile, contorul de impact, cu și fără LakeNexus |
| 11 | secțiunea F, partea 2: sursele de poluare și rapoartele cetățenilor verificate din satelit |
| 12 | secțiunea F, partea 3: „Adaugă un lac în 5 minute” (Sentinel-2 în browser) |
| 13 | secțiunea F, partea 4: cât costă un lac pe an |
| 14 | secțiunea F, partea 5: „Întreabă lacul” |
| 15 | secțiunea G: ciclul cazului, modul de prezentare, drumul după hackathon, Directiva Cadru Apă, vederea autorității de bazin |
| 16 | acest document (`docs/FUNCTIONALITATI.md`) |
| 17 | planul și stadiul (`docs/PLAN_SI_STADIU.md`) și lista Sorinei |
| 18 | secțiunea F de livrare: scriptul demo, testul cap-coadă offline, pachetul offline, video-ul de rezervă, ghidul echipei |
| 19 | responsiv: fiecare pagină, de la telefon de 360 px la proiector de 1920 px |
| 20 | telefon: derulare ușoară (harta nu mai prinde degetul) și navigare compactă |
| 21 | auditul ui-ux-pro-max: contrast, ținte de atingere, etichete, pictograme SVG, potrivire pe proiector |
| 22 | SEO și AEO: metadate, `hreflang`, date structurate, `sitemap.xml`, text citibil de motoare, `404.html` |
| 23 | rolurile Manager / Cercetător / Public în dreapta, pe toate lățimile |
| 24 | rolurile nu se mai mișcă la schimbarea vederii |
| 25 | vederea publică urmează lacul ales; harta zonelor mare, cu legendă; filtrele Cercetătorului aliniate; spațiu la „▶ Prezentare” |
| 26 | vederea publică fără scroll în card pe laptop și proiector |

Înainte de PR 1, pe `main` exista dashboard-ul concept într-un singur fișier HTML, cu tile-uri Esri fără cheie, servit de la rădăcina site-ului și îmbunătățit pentru accesibilitate.
