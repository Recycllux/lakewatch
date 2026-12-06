# PelaNode LakeWatch

Early detection of algae anomalies on Lake Brateș (Galați) for the ProCleanLakes hackathon, 14 Dec 2026. All data in this repository is simulated unless a row says otherwise.

The repository holds two things:

- **Dashboard** (`index.html`): the presentation dashboard, now showing the real data for Lake Brateș from `data/bundle.js`. Live at https://recycllux.github.io/lakewatch/
- **LakeWatch app** (`app/` + `data/` + `pipeline/`): the working demo, built step by step. Python scripts write the data as JSON files, and a static web app reads those files directly. No database, no server code, no Docker. Live at https://recycllux.github.io/lakewatch/app/ once merged to `main`.

## Start the app on your laptop

Needs Python 3.10 or newer.

```
python pipeline/serve.py
```

On Windows you can also double-click `start.bat`. The app opens at http://127.0.0.1:8000/app/ (the concept dashboard is at http://127.0.0.1:8000/). It works offline except for the satellite base map.

To rebuild the data and run the checks (offline, from the files in `data/raw/`):

```
pip install -r requirements.txt
python pipeline/build_all.py
python -m pytest pipeline/tests
```

To fetch fresh data (needs internet; no accounts or keys):

```
pip install -r requirements-ingest.txt
python pipeline/ingest_sentinel2.py      # new Sentinel-2 scenes since the last run
python pipeline/ingest_weather.py        # Galați weather station (or --source open_meteo)
python pipeline/import_organiser.py      # organiser files in data/raw/organiser/
python pipeline/import_pcl_database.py data/private/Database_PCL_HackatonVersion.xlsx
python pipeline/simulate_buoy.py         # buoy scenario A-17
python pipeline/build_all.py             # rebuild and validate everything
```

For the demo (section F of the plan; Romanian guides in `docs/`):

```
python pipeline/make_offline_package.py  # build/lakewatch-offline-<date>.zip, every tracked file, never data/private/
node pipeline/tests/e2e_offline.js       # every page x 6 languages, file:// and http://, network off, plus the A-17 story
node pipeline/record_demo.js build/video --lang en   # the backup video, captions included (also --lang ro)
```

- `docs/DEMO_SCRIPT.md`: the A-17 demo in 2:40, scene by scene, what to say (EN and RO), likely questions, the fallback plan.
- `docs/GHID_PORNIRE.md`: how the team opens, presents, resets and changes LakeWatch.

## Data sources

| Source | Script | Real or simulated | Rows |
|---|---|---|---|
| Sentinel-2 L2A, tile 35TNL, Dec 2025 to Dec 2026 (AWS Open Data COGs) | `ingest_sentinel2.py` | real; chlorophyll and turbidity are uncalibrated estimates | one value per zone, parameter and pass (NDCI, chl_a, turbidity) |
| Galați weather station, WMO 15310 (NOAA GHCN-Daily) | `ingest_weather.py` | real, measured | daily air temperature (mean, max, min) and rain |
| Open-Meteo archive (option) | `ingest_weather.py --source open_meteo` | real, modelled (ERA5) | adds wind and solar radiation |
| ProCleanLakes hackathon database (Excel from the organisers, Dec 2026) | `import_pcl_database.py` | real; published rows public, confidential rows (2020-2023) in `data/private/` only | Brateș water samples 2010-2023 |
| Other organiser files (WP1, ICRA/PANGAEA) | `import_organiser.py` | real when we receive them | any parameter, units normalised |
| PelaNode buoys PN-01..03 | `simulate_buoy.py` | **simulated** | 15-minute readings and camera events for 16-22 Aug 2026 |
| Copernicus Lake Water Quality | `check_copernicus_lwq.py` | not used for now | see [docs/decisions/copernicus-lwq.md](docs/decisions/copernicus-lwq.md) |

**Scenario A-17** is built on a real signal: on 22 Aug 2026 Sentinel-2 saw chlorophyll in the north-east bay (Z1) at about 2.5 times its summer median, after 34 °C at the Galați station on 20-21 Aug. The simulated buoy PN-02 in Z1 sees the same bloom from the afternoon of 20 Aug.

## Layout

```
index.html              dashboard (served at the site root), reads data/bundle.js
app/                    static web app (Leaflet map + data tables)
  js/data.js            loads data/tables/*.json, no API
data/
  raw/                  source files as downloaded (OSM outline, Sentinel-2 zone stats, weather, organiser)
  tables/               one file per future PostgreSQL table  <- the app reads these
  bundle.js             what the dashboard shows, built from tables/ (generated)
  schema/               JSON Schema per table (generated)
pipeline/               Python scripts that produce data/tables/
  lakewatch_data/
    model.py            the data model: single source for schemas, SQL and docs
    tables.py           read/write helpers for data/tables/
    geo.py              small geometry helpers (area, clip, point in polygon)
  build_schemas.py      model.py -> data/schema/, docs/sql/schema.sql, docs/data-model.md
  build_geometry.py     lake outline, 5 zones, 3 sampling points, 3 buoys
  ingest_sentinel2.py   Sentinel-2 zone medians (cache in data/raw/sentinel2/)
  ingest_weather.py     Galați weather
  import_organiser.py   organiser CSV files + mapping (example in pipeline/examples/)
  check_copernicus_lwq.py  is Brateș in the Copernicus lake product?
  simulate_buoy.py      buoys PN-01..03 with the A-17 bloom
  make_sample_data.py   one simulated lab result, empty review table
  analyse.py            baselines, daily zone status, cases, next steps, sampling order, KPIs
  validate_data.py      schema, foreign key and geometry checks
  build_all.py          runs all of the above in order
  serve.py              local web server for the app
  tests/
docs/
  analysis/README.md    analysis results: KPIs, cases, baseline check (generated)
  data-model.md         every table and column
  FUNCTIONALITATI.md    every feature, functional and technical (Romanian)
  sql/schema.sql        PostgreSQL + PostGIS draft for after the hackathon
```

## Data files

Each file in `data/tables/` is one table with the same columns the PostgreSQL tables will have:
`lake`, `zone`, `sampling_point`, `node`, `observation`, `node_reading`, `node_event`, `case`, `case_evidence`, `review`, `lab_result`, `alert`. See [docs/data-model.md](docs/data-model.md).

- Tables with a geometry are GeoJSON FeatureCollections (`.geojson`): `feature.id` is the primary key and `feature.properties` holds the columns. Other tables are `{"table": ..., "rows": [...]}`.
- Times are UTC ISO 8601 with `Z`; coordinates are WGS84 `[lon, lat]`.
- `simulated: true` marks every generated value.

To change a column, edit `pipeline/lakewatch_data/model.py` and run `python pipeline/build_all.py`; the tests fail if the generated files are stale.

The organisers' Excel file is kept in `data/private/`, which git ignores: it contains unpublished, confidential monitoring data, and everything in `data/tables/` is public on GitHub Pages. The organisers allowed the confidential rows in the demo on condition they are not made public, so `import_pcl_database.py` writes them to `data/private/pcl_confidential.json` and `build_private.py` to `data/private/confidential.js`. The dashboard loads that file only in the Manager and Researcher views (never in the Public view), shows it on screen only, and the public site does not have it. `make_offline_package.py --with-confidential` adds it to a `-CONFIDENTIAL` zip for the demo laptop only.

## Analysis

`pipeline/analyse.py` turns the data into what the dashboard shows. Results are in [docs/analysis/README.md](docs/analysis/README.md).

- **Baseline**: for each zone and time of year, the median and spread of clear Sentinel-2 passes within ±45 days.
- **Score**: a robust z-score of the satellite against that baseline, and of each buoy against its own first 3 days. Green is under 2, yellow is 2 to 3.5, red is over 3.5 or satellite and buoy both over 2.
- **Cases** open on their own, with evidence from the same zone within ±48 h. Each case gets a next step and a ranked list S1 to S3 in 6 languages, plus a simulated SMS and e-mail when it is red.
- **KPIs**: the satellite error before and after learning from the buoy, the days gained compared with monthly sampling, the episodes found, and targeted against routine samples.

## Geometry of Lake Brateș

- **Outline**: real, from OpenStreetMap way 12211362 (© OpenStreetMap contributors, ODbL), retrieved 5 Dec 2026. Area 20.1 km², close to the published 21 km².
- **Zones Z1 to Z5**: demo boundaries we drew by cutting the outline along straight lines (north-east bay, north-west, centre, south-west shore, south-east). They are approximate and not official water-body units.
- **Sampling points S1 to S3 and buoys PN-01 to PN-03**: the same positions as the concept dashboard; illustrative, not surveyed.

## Search engines and answer engines

Every public page carries a managed metadata block (description, hreflang for the six `?lang=` versions,
Open Graph / Twitter card, favicon, JSON-LD) written by `python3 pipeline/seo.py`, which also writes
`sitemap.xml` and `robots.txt`. The pages built by JavaScript (roadmap, WFD, authority, cost, new lake)
also hold a pre-rendered English copy for crawlers that do not run JavaScript; refresh it after changing
texts with `NODE_PATH=$(npm root -g) node pipeline/prerender_pages.js`. `pipeline/tests/test_seo.py`
fails if the metadata or the sitemap are stale.

## After the hackathon

The JSON tables load one-to-one into PostgreSQL + PostGIS (`docs/sql/schema.sql`), then an API and the move to GCP (Cloud SQL, Cloud Run).

## Concept dashboard

`index.html` is one self-contained file: styles, fonts, map library and images are embedded, so it works offline. Only the satellite and dark base-map tiles need an internet connection; without it the map shows a grid with every overlay still active.

- Tabs: 1 Alert & next action · 2 Lake map & zones · 3 Buoy PN-02 readings · 4 Forecast, 6 lakes & AI
- Keys: `1`–`4` switch tabs, `←`/`→` move between tabs, `Esc` closes menus
- Languages: EN, RO, EL, HR, NO, CS (the choice is remembered on that computer)
- Designed for a 1920×1080 projector

### Where the dashboard's numbers come from

`pipeline/build_bundle.py` (last step of `build_all.py`) turns `data/tables/` into `data/bundle.js`, which `index.html` loads with a plain `<script src>`. That also works when the file is opened straight from disk, where a browser refuses to fetch JSON. Without `data/bundle.js` the page falls back to its built-in example values.

- The moment shown is the open case **A-17 on 22 August 2026**, one hour after the Sentinel-2 pass (12:17 local time) that confirmed it. The buoy raised it on 21 August, 29 hours earlier; the SMS and e-mail alert went out then.
- Tab 1: case, next action, evidence and confidence from `case`, `case_evidence`, `node_reading`, `node_event`, `lab_result`; *Where to look first* from `sampling_priority`; the public notice from the zone levels in `zone_status`.
- Tab 2: the five zones drawn from `zone`, coloured by the chlorophyll-a of that pass and outlined by their level; buoys and sampling points from `node` and `sampling_point`. WP1 stations, ICRA points and the canal stay illustrative until the organisers' data is in.
- Tab 3: PN-02 at 13:00 local time; dissolved oxygen shows last night's minimum against the buoy's first three nights. Phycocyanin, which the buoy does not measure, is replaced by its chlorophyll-a probe.
- Tab 4: the chart shows real Sentinel-2 passes for the North-east bay, the monthly normal range (p10 to p90 from `baseline`) and a simple trend forecast (the buoy's 48 h trend, fading over 3 days; not a trained model). The calibration card is `kpi-calibration`. The other five lakes are still example values.
- Confidence = mean of satellite score / 3.5 and buoy score / 3.5 (each capped at 1), the camera's label confidence, and the lab (1 confirms, 0 contradicts, 0.5 while no result has arrived).
- Every string the bundle adds carries its five translations (`pipeline/lakewatch_data/dashboard_text.py`); times are local time in Galați.

### Interface screens (section E)

`assets/lakewatch-ui.js` adds the working screens on top of the dashboard. Its texts are in `pipeline/lakewatch_data/ui_text.py`, in all six languages.

- **Time slider** (tab 2): every day from Dec 2025 to Dec 2026, with the zone levels, scores and chlorophyll from `zone_status` and the Sentinel-2 passes. *Play* jumps from pass to pass; *Go to A-17* returns to the case. The strip under the slider shows the worst zone of each day.
- **Case review** (tab 1): *Confirm*, *Dismiss* or *Send team*. The decision is kept in this browser (`localStorage`, key `lakewatch-reviews`) in the format of the `review` table, with the active role (Manager, Researcher, Public) as reviewer; *Undo* removes it.
- **SIMULATED DATA badges** on every tab, with a tooltip that says what is simulated (buoys, camera, alerts, lab) and what is real (satellite, weather).
- **Public view** (role chip *Public*, or open `index.html#public`): is the lake safe today, a simple zone map (avoid contact / take care / normal), what to do, and two forms:
  - *Get an alert*: e-mail or phone and a zone, in the format of the `subscription` table.
  - *Report what you see*: green water, scum, dead fish, smell or other, a zone, a photo (shrunk to at most 640 px JPEG in the browser) and a comment, in the format of the `citizen_report` table.
  Both stay in this browser (`lakewatch-subscriptions`, `lakewatch-reports`); nothing is sent. The two tables stay empty in the repository because they hold personal data.
- **Researcher view** (role chip *Researcher*, or `index.html#research`): CSV downloads from `data/exports/` (written by `pipeline/build_exports.py`, public rows only), a short methods note, and an explorer of the daily zone status with date and zone filters that downloads the selected rows. A second button downloads the reviews and reports kept in this browser.
- **Alert** (footer, *Alert sent … by SMS and e-mail*): the SMS and e-mail that the lake manager got for the case, in the page language, the subscribers on this computer who would also get it, and every alert in the `alert` table. All simulated: nothing is sent.
- **Monthly report** (footer, *monthly PDF report*, or `report.html?lake=brates&month=2026-08&lang=ro`): one per lake, with a lake selector. The month at a glance, zone levels day by day, chlorophyll at each satellite pass, cases, alerts and the 12-month results. Brateș and Zaghen have real reports; the other four lakes say that LakeWatch has no data for them yet. *Save as PDF* prints it from the browser. Ready PDFs for August 2026 (both lakes, six languages) are in `data/reports/`, made with `node pipeline/print_reports.js 2026-08` (then `python pipeline/build_bundle.py` so the page links them).
- **Lake Zaghen** (step 23b, `pipeline/onboard_zaghen.py`): a second lake from Sentinel-2 alone, with no buoys and no field data. The outline is the open-water basin found in 115 images of the year (tile 35TPL), split into a west and an east zone. Chlorophyll is taken only from open-water pixels, because reeds and floating plants would look like algae. Baselines and daily levels use the same rules as Brateș. It is on the map (with its own time slider), in the monthly report and in the CSV exports.
- **What a new lake needs** (`new-lake.html`, six languages): the five free steps (a point, an outline, zones, a year of Sentinel-2, then map and report), what makes it better later (lab samples, PelaNode buoys, alert contacts) and the limits, with Zaghen as the worked example.

### Forecast and impact (section F, part 1)

- **Bloom risk, next 5 days** (tab 4, *Bloom risk, next 5 days* above the chart; marked EXPERIMENTAL): low, medium or high for each Brateș zone and day. It is a simple open rule (`pipeline/lakewatch_data/bloom_risk.py`), not a trained model: 0.35 × the zone's latest satellite level + 0.25 × its rise since the pass before (both fade over the days) + 0.25 × warm days (20 °C to 30 °C) + 0.15 × dry days (under 10 mm of rain in 3 days); high from 0.50, medium from 0.40. Three views:
  - *Replay*: issued 19 Aug 2026, two days before case A-17, with the weather as it was measured at Galați (NOAA), so a best case for the weather part. It shows Z1 at high risk from 20 Aug. A-17 itself comes from the simulated buoys.
  - *Dashboard date*: issued 22 Aug 2026.
  - *Live*: the browser fetches the Open-Meteo forecast for the lake and applies the same rule with the last clear satellite pass; offline it says so.
  - Backtest on every green zone-day of the year: 48 of 140 high-risk warnings were followed by amber or red within 5 days (about 1 in 3, against 1 in 11 by chance), and 33% of the changes to amber or red were warned.
- **Impact counter** (footer, Manager view): episodes found, days earlier, lab samples saved and money saved since Dec 2025, against a routine field visit on the 15th of each month with 3 sampling points. Only real Sentinel-2 episodes are counted (A-17 is simulated). Prices are assumptions in `pipeline/lakewatch_data/costs.py` (field visit €250, lab sample €90), to be replaced with the lake manager's; LakeWatch's own cost is not subtracted.
- **With and without LakeWatch** (click the counter): the same 12 months on one timeline. Episodes, the routine visits (which find an episode only if it is still going on that day) and LakeWatch (from the day it is found), with the days gained, then the visits, samples and cost of each, to the dashboard date and for the whole year.

### Pollution sources and citizen reports on the map (section F, part 2)

Two more layers on the map of Lake Brateș (tab 2), each with its own switch. Both come from `pipeline/lakewatch_data/map_layers.py`.

- **Pollution sources (approximate)**: what brings nutrients or dirt into the lake, from published descriptions. Click a source to see what it brings, the zone it affects and that zone's level on the dashboard date, what the manager can do, and the reference.
  - The Ghimia brook, which connects the lake with the Prut (limnology.ro, 2012).
  - Farmland on the part of the lake that was drained in 1947 to 1949.
  - Fish farming across the whole lake, which is leased and restocked (financiarul.ro).
  - The edge of Galați, whose sewage stations only separate solids (PMC3415155).
  
  The places are drawn on the shore the source describes, not at surveyed outlets, and every popup says so. The zone a source affects is the zone nearest to it, computed from the zone polygons; the fishery affects every zone.
- **Citizen reports, checked by satellite**: the reports from the Public view, plus six marked examples, placed near the centre of their zone. Each report is checked against the clear Sentinel-2 pass of its zone nearest in time, at most 5 days before or after. A score of 2 or more is *the satellite agrees*; lower is *not seen*. Dead fish, smell and other things a satellite cannot see get *cannot see*, still with the zone's level. The other answers are *no clear image* (clouds) and *waiting for the next pass*. The Public view shows the same check under each report sent from that computer. The examples live only in the bundle; the `citizen_report` table stays empty.

### Add a lake in 5 minutes (section F, part 3)

`add-lake.html` (linked from *What a new lake needs* and from the Researcher view). You draw the shore of any lake on the map, then your browser reads a year of Sentinel-2 L2A for it, directly from the AWS Open Data archive. That archive (`sentinel-cogs`) allows reading from any web page, so there is no server and no account.

- **Steps:**
  1. The Sentinel-2 tile is computed from the outline.
  2. Every product of the period is listed.
  3. Products above the chosen cloud cover are skipped.
  4. For each remaining product, a small window around the lake is read from 5 bands: SCL, B03, B04, B05 and B08.
  5. The clear open-water pixels inside the outline give a median NDCI, which is converted to chlorophyll-a.
  6. Each clear pass is scored against the lake's own normal for that time of year, with the same thresholds as Brateș.
  
  The result is a chart pass by pass, a CSV and `lake.json`. Twelve months take about a minute; three months take about 15 seconds.
- **The same steps in the pipeline:** `python pipeline/onboard_lake.py lake.json` writes `data/onboarded/<id>.json` and `.js`. On Lake Snagov in June 2026, the browser and the pipeline give the same chlorophyll within 0.2 µg/L. The small difference comes from averaging the 10 m bands to 20 m.
- **Offline:** *Watch the recorded run* (or `add-lake.html?demo=1`) replays the run for Lake Snagov made with `python pipeline/onboard_lake.py --demo`. That run found 308 products, read 145, and kept 38 clear passes, with a median of 40.2 µg/L and 5 amber passes.
- **Libraries:** Leaflet 1.9.4 (BSD-2) and geotiff.js 2.1.3 (MIT), both kept in `assets/vendor/`, so the page needs nothing from a CDN.
- **Limits:**
  - The chlorophyll formula is not calibrated for a new lake, so read it as change against the lake's own normal.
  - Only one tile is read, so a lake on the edge of a tile may be cut.
  - The browser refuses outlines over 60 km²; use the pipeline for those.
  - Adding the lake to the dashboard, with zones, daily levels and a report, still follows the Zaghen steps.

### What a lake costs per year (section F, part 4)

`cost.html` (linked from the *With and without LakeWatch* dialog, the Researcher view, *What a new lake needs* and *Add a lake*). It compares three ways of watching a lake, per lake per year, and shows how the total grows with the number of lakes.

- **The three ways:**
  - Classic: a routine boat visit every month, with lab samples at 3 points (as in the impact counter).
  - LakeWatch, satellite only: one targeted visit with one sample per episode found, the cloud, and staff time.
  - LakeWatch with buoys: the same, plus buoys, probes and cameras spread over their life, upkeep, mobile data and boat trips to service them.
- **Default result for one lake:** classic €6,240, satellite only €3,364, with 3 buoys €9,059. With 10 lakes the shared costs are split, so satellite only drops to €2,738 per lake. Buoys cost more than classic for one lake; what they buy is time (a reading every 15 minutes, at night and under clouds). The page says so.
- **One file for the prices:** `pipeline/lakewatch_data/costs.py`. Each price has a public source (GitHub Pages limits, ESA on free Sentinel data, Cloud SQL and Cloud Run pricing, the INS average wage) or is marked as our assumption. The buoy prices are assumptions to replace with PelaNode's real ones. The impact counter takes its two prices from the same file, and the episodes a year come from the impact counter, so the pages agree.
- **Editable in the page:** every value can be changed; the change stays only in that browser (`localStorage`). The number of lakes and the Google Cloud switch go into the URL (`cost.html?lakes=10&cloud=0`).
- **Same sum twice:** `costs.per_lake_year()` in Python and `perLakeYear()` in `assets/cost.js`; a test checks the Python totals and the browser was checked against them.
- **Offline:** prices and sums are in `data/bundle.js`; only the source links need a connection. Six languages (`co_*` strings in `ui_text.py`).

### Ask the lake (section F, part 5)

A yellow **Ask the lake** button on the dashboard opens a chat. You can type in any of the six languages, for example "How was the lake in August?", "Golful de nord-est în iulie" or "Tell me about case A-17". The answer comes in the dashboard's language.

- **No model and no internet:** `assets/ask.js` matches the question against the lake (Brateș or Zaghen), the zone (by code or by name in any language), a month, a day or a year, a case id, and a few topics: cases, bloom risk, buoys, savings, costs and swimming. It then reads the answer from `data/bundle.js`. Nothing typed leaves the browser, and no API key is needed.
- **Every answer shows the data it used** (for example the daily zone status from Sentinel-2, the zone's usual value for the month, cases and alerts). When the question cannot be matched, it says so and offers example questions. A lake without a daily record (Trichonis, Langvatnet, Vrana) gets a plain "no data", with a link to *Add a lake*.
- **What a month answer holds:** the number of clear passes; for each zone, how many passes were red, amber and green, and the highest chlorophyll-a against the usual value for that month; the worst moment; and the cases opened in that month.
- **"Today"** means the dashboard's date (22 Aug 2026). Swimming questions add that the information comes from the satellite and is not an official bathing-water decision.
- **Tests:** `pipeline/tests/ask_cases.js` runs the engine under Node. `test_dashboard.py` checks 22 questions in six languages and checks that the August numbers match the bundle.

### From alert to closed case (section G, part 1)

Under the decision buttons on tab 1, a five-step track follows case A-17:
1. **Alert sent**, from the alert table.
2. **Decision:** Confirm, Dismiss or Send team.
3. **Sample at S1**, with one button.
4. **Lab result:** chlorophyll-a, plus total phosphorus if you have it.
5. **Case closed**, as a confirmed bloom or as a false alarm.

- **The lab result moves the confidence**, with the same rule as the case in `build_bundle.py`. A value above the zone's usual one confirms the alert, and the confidence goes from 0.87 to 0.99; a lower value contradicts it, and the confidence drops to 0.75.
- **Dismissing the alert** closes the case as a false alarm.
- **Times use a demo clock** that starts at the dashboard's moment, so the story stays in August 2026.
- **Storage:** every step is kept in this browser (`localStorage`, key `lakewatch-lifecycle`), and *Start the demo again* clears it.
- **Export:** the Researcher view's local CSV includes the sample, the lab rows (in the `lab_result` shape) and the closing of the case.

### Presentation mode (section G, part 2)

`present.html`, linked as ▶ *Present* in the dashboard footer, tells the A-17 story in 12 screens with large text: a title screen, then
1. the problem (2 of 7 episodes found by routine visits);
2. the alert;
3. where to sample first;
4. the next 5 days;
5. alert to closed case;
6. the public view;
7. the impact;
8. the cost;
9. any lake in 5 minutes;
10. asking the lake;
11. questions.

- **Numbers come from the bundle**, so they match the app.
- **Navigation:** use ← → or the space bar, F for full screen, and the *Next* button. `?lang=ro&s=3` opens slide 3 in Romanian.
- **Links back to the app:** each slide has *Show it in the app*.
- **Offline**, in six languages.

### The road after the hackathon (section G, part 3)

`roadmap.html` is linked from the Researcher view, the cost page and the last slide. It shows:
- **The plan:** three phases (software only, then a pilot on Lake Brateș, then six lakes) and the hardware timeline, both from our technical annex and our product concept.
- **The move to the cloud:** from GitHub Pages to Google Cloud.
- **What the pilot costs:** Brateș with 3 buoys costs €19,379 in the first year; six lakes by satellite only cost €16,704 a year. Both numbers are computed from the cost page's prices.
- **Partners and funding:** the target partners and the possible funding, each with a source.

Partners and dates are marked as targets, not agreements. The structure and the links are in `pipeline/lakewatch_data/roadmap.py`.

### LakeWatch and the Water Framework Directive (section G, part 4)

`wfd.html` sets the Directive's Annex V quality elements for lakes against two things: Romania's classification method (from Apele Române's Annex 6.1) and what LakeWatch gives. Each row is marked *supports*, *partly*, *through the lab* or *not covered*.

The page then compares how often each one looks at the lake. The Directive's minimum is phytoplankton every 6 months and physico-chemical elements every 3 months. LakeWatch had 86 clear passes at Brateș in a year, and its buoys read every 15 minutes.

It also explains how LakeWatch relates to:
- the Bathing Water Directive (Article 8, cyanobacteria);
- the authority's own monitoring database.

The page states plainly that LakeWatch does not replace the official classification by accredited labs.

### Basin authority view (section G, part 5)

`authority.html` shows LakeWatch as a water authority (Apele Române) would see it. A filter picks one basin authority or all of them. The page shows:
- four headline numbers: lakes watched, open cases, closed cases and median days to close;
- every lake with its basin authority, how it is watched, its usable satellite days, its last clear pass and its cases;
- every case with who opened it (LakeWatch, by satellite or by the simulated buoys), its owner, when it closed and how many days it stayed open;
- a table per institution: LakeWatch's automatic alerts, the water management office and the lake manager.

Brateș's basin (ABA Prut-Bârlad, SGA Galați) comes from an Apele Române document. Zaghen (ABA Dobrogea-Litoral) and Snagov (ABA Buzău-Ialomița) are our reading of the basin documents and are marked *to confirm*.

No institution has used LakeWatch yet, so case owners follow an example rule: red cases go to the water office for a sample, amber ones to the lake manager. The page says this. The cases, dates and levels are the real ones. A-17 follows the dashboard's case lifecycle: close it there and it shows as closed here.

The structure is `AUTHORITY_*` in `pipeline/lakewatch_data/roadmap.py`; the texts are `au_*` in `ui_text.py`.
