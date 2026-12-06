# Ghidul de pornire pentru echipă

Pasul 28 din plan. Pentru oricine din echipa Recycllux care trebuie să deschidă, să prezinte sau să modifice LakeWatch. Detaliile tehnice complete sunt în `docs/FUNCTIONALITATI.md`, iar demo-ul pas cu pas în `docs/DEMO_SCRIPT.md`.

## 1. Doar vreau să deschid aplicația

| Unde | Ce faci | Ai nevoie de |
|---|---|---|
| Online | https://recycllux.github.io/lakewatch/ | un browser (Chrome sau Edge) |
| Offline, fără instalare | dezarhivează `lakewatch-offline-<data>.zip`, apoi dublu-clic pe `lakewatch/index.html` | nimic |
| Offline, cu aplicația de date | dublu-clic pe `start.bat` (Windows) sau `python pipeline/serve.py`, apoi http://127.0.0.1:8000/ | Python 3.10+ |

Pagini utile:

| Pagină | Ce arată |
|---|---|
| `index.html` | tabloul de bord, cu taburile 1–4, cele 6 lacuri sus și rolurile Manager / Cercetător / Public în dreapta |
| `present.html` | modul de prezentare pentru proiector (12 ecrane) |
| `cost.html` | costul pe lac pe an |
| `add-lake.html?demo=1` | „Adaugă un lac în 5 minute”, cu rularea înregistrată pentru Snagov |
| `report.html` | raportul lunar (Brateș sau Zaghen), salvabil ca PDF |
| `roadmap.html`, `wfd.html`, `authority.html` | drumul după hackathon, Directiva Cadru Apă, autoritatea de bazin |
| `new-lake.html` | ce îi trebuie unui lac nou |
| `app/` | aplicația de date (doar cu `start.bat` / `serve.py`) |

**Limba:** meniul din dreapta sus pe tabloul de bord, sau `?lang=ro` la orice pagină. Alegerea se ține minte pe acel calculator.

**Pe telefon sau tabletă:** toate paginile merg; pe hartă o atingere o activează pentru tras, iar un deget în afara ei derulează pagina. Vederea Public arată lacul ales în bara de sus.

**Taste:** pe tabloul de bord `1`–`4` schimbă tabul; în `present.html` `←` / `→`, spațiu, `F` pentru ecran complet.

## 2. Înainte de demo

1. Copiază zip-ul offline și video-urile de rezervă pe laptopul de demo **și** pe un stick.
2. Dezarhivează zip-ul pe Desktop și deschide `index.html` o dată, ca să verifici că merge.
3. Repornește povestea: în tabul 1, sub traseul cazului, **Start the demo again** (și **Undo** la decizie, dacă apare).
4. Browser pe ecran complet (F11), rezoluția 1920×1080, zoom 100%.
5. Citește `docs/DEMO_SCRIPT.md` și repetă-l de 3 ori cu cronometrul.

## 3. Ce e salvat unde

- **Totul ce apeși în demo rămâne doar în browserul acelui calculator** (`localStorage`): deciziile, pașii cazului, abonările, rapoartele cetățenilor, prețurile schimbate pe pagina de costuri. Nu se trimite nimic nicăieri.
- Ca să ștergi tot: butonul **Start the demo again** pentru caz, sau din browser: Setări → Confidențialitate → Șterge datele site-ului.
- Pe un alt calculator, demo-ul pornește curat.

## 4. Pentru cine modifică

Ai nevoie de Python 3.10+, git și, pentru video și teste în browser, Node.js cu Playwright.

```
git clone https://github.com/Recycllux/lakewatch.git
cd lakewatch
pip install -r requirements.txt
python pipeline/build_all.py          # reconstruiește datele și le validează (offline)
python -m pytest -q pipeline/tests    # 72 de teste
python pipeline/serve.py              # http://127.0.0.1:8000/
```

| Vrei să… | Faci |
|---|---|
| schimbi un text de pe ecran | `pipeline/lakewatch_data/ui_text.py` (toate cele 6 limbi), apoi `python pipeline/build_bundle.py` |
| pui prețurile reale PelaNode (Sorina) | `pipeline/lakewatch_data/costs.py` și textele `co_n_*` din `ui_text.py`; vezi `docs/LISTA_SORINA.md` |
| aduci treceri Sentinel-2 noi | `pip install -r requirements-ingest.txt`, apoi `python pipeline/ingest_sentinel2.py` și `python pipeline/build_all.py` |
| imporți date de la organizatori | fișierul + `.mapping.json` în `data/raw/organiser/`, apoi `python pipeline/import_organiser.py` |
| imporți Excelul ProCleanLakes | pune-l în `data/private/` (nu se publică), apoi `python pipeline/import_pcl_database.py data/private/Database_PCL_HackatonVersion.xlsx` și `python pipeline/build_private.py`. Rândurile confidențiale merg doar în `data/private/` și apar doar în vederile Manager și Cercetător. |
| refaci rapoartele PDF | `node pipeline/print_reports.js 2026-08`, apoi `python pipeline/build_bundle.py` |
| refaci video-ul de rezervă | `node pipeline/record_demo.js build/video --lang en` (și `--lang ro`) |
| faci zip-ul offline | `python pipeline/make_offline_package.py` → `build/lakewatch-offline-<data>.zip` (fără datele confidențiale; acesta se poate da altora) |
| faci zip-ul pentru laptopul de demo, cu datele confidențiale | `python pipeline/make_offline_package.py --with-confidential` → `build/lakewatch-offline-<data>-CONFIDENTIAL.zip`. **Rămâne pe laptop: nu se încarcă la predare și nu se trimite.** |
| verifici totul offline | `node pipeline/tests/e2e_offline.js` (sau cu folderul dezarhivat ca argument) |
| schimbi titlul sau descrierea unei pagini pentru Google | `PAGES` în `pipeline/seo.py`, apoi `python pipeline/seo.py` și `NODE_PATH=$(npm root -g) node pipeline/prerender_pages.js` |

**Reguli de lucru:**

- Lucrezi pe un branch și deschizi un PR; în `main` intră doar după „Merge”.
- Nu pui niciodată în git: `data/private/`, chei API, parole, date personale. Tabelele `subscription` și `citizen_report` rămân goale (există un test pentru asta).
- După orice schimbare: `python pipeline/build_all.py` și testele.

## 5. Dacă ceva nu merge

| Simptom | Cauza și soluția |
|---|---|
| Harta e o grilă gri | Nu e internet pentru fundalul din satelit. Straturile merg; e normal offline. |
| `app/` arată „Datele nu s-au încărcat” | `app/` cere server: pornește `start.bat` sau `python pipeline/serve.py`. |
| `start.bat` se închide imediat | Lipsește Python sau nu e în PATH. Instalează Python 3.10+ cu „Add to PATH”, sau deschide direct `index.html`. |
| Pagina e în altă limbă | Meniul de limbă din dreapta sus, sau `?lang=en` în adresă. |
| Vederea Public arată alt lac decât Brateș | Alege **Brateș** în bara lacurilor de sus. |
| Cazul A-17 apare deja închis | Povestea a fost rulată pe acest calculator: **Start the demo again**. |
| Numerele nu se potrivesc între pagini după o schimbare | Rulează `python pipeline/build_bundle.py` (sau `build_all.py`) și reîncarcă pagina. |
| „Ask the lake” nu înțelege întrebarea | Folosește un exemplu din panou: lună, zonă, caz, „today”, „cost”. Nu e un model de limbaj. |

## 6. Ziua demo-ului: cine ce face (propunere)

Rolurile vin din planul echipei (concept PelaNode); confirmați-le între voi.

| Cine | Ce |
|---|---|
| Alin | conduce laptopul și demo-ul; răspunde la întrebările tehnice |
| Sorina și Andrei | povestea, impactul, costurile și drumul după hackathon (slide-urile) |
| Antonia | sursele de date și ce e real / simulat; cronometrul |
| Mihaela | partea de camere și AI a geamandurii |
| Oricine e liber | ține stick-ul cu video-ul de rezervă și zip-ul offline |
