# PelaNode LakeWatch

Early detection of algae anomalies on Lake Brateș (Galați) for the ProCleanLakes hackathon, 14 Dec 2026. All data in this repository is simulated unless a row says otherwise.

The repository holds two things:

- **Concept dashboard** (`index.html`): the polished, single-file presentation dashboard. Live at https://recycllux.github.io/lakewatch/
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

## Data sources

| Source | Script | Real or simulated | Rows |
|---|---|---|---|
| Sentinel-2 L2A, tile 35TNL, Dec 2025 to Dec 2026 (AWS Open Data COGs) | `ingest_sentinel2.py` | real; chlorophyll and turbidity are uncalibrated estimates | one value per zone, parameter and pass (NDCI, chl_a, turbidity) |
| Galați weather station, WMO 15310 (NOAA GHCN-Daily) | `ingest_weather.py` | real, measured | daily air temperature (mean, max, min) and rain |
| Open-Meteo archive (option) | `ingest_weather.py --source open_meteo` | real, modelled (ERA5) | adds wind and solar radiation |
| ProCleanLakes hackathon database (Excel from the organisers, Dec 2026) | `import_pcl_database.py` | real; published studies only, confidential rows left out | Brateș water samples 2010-2023 |
| Other organiser files (WP1, ICRA/PANGAEA) | `import_organiser.py` | real when we receive them | any parameter, units normalised |
| PelaNode buoys PN-01..03 | `simulate_buoy.py` | **simulated** | 15-minute readings and camera events for 16-22 Aug 2026 |
| Copernicus Lake Water Quality | `check_copernicus_lwq.py` | not used for now | see [docs/decisions/copernicus-lwq.md](docs/decisions/copernicus-lwq.md) |

**Scenario A-17** is built on a real signal: on 22 Aug 2026 Sentinel-2 saw chlorophyll in the north-east bay (Z1) at about 2.5 times its summer median, after 34 °C at the Galați station on 20-21 Aug. The simulated buoy PN-02 in Z1 sees the same bloom from the afternoon of 20 Aug.

## Layout

```
index.html              concept dashboard (unchanged, served at the site root)
app/                    static web app (Leaflet map + data tables)
  js/data.js            loads data/tables/*.json, no API
data/
  raw/                  source files as downloaded (OSM outline, Sentinel-2 zone stats, weather, organiser)
  tables/               one file per future PostgreSQL table  <- the app reads these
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
  sql/schema.sql        PostgreSQL + PostGIS draft for after the hackathon
```

## Data files

Each file in `data/tables/` is one table with the same columns the PostgreSQL tables will have:
`lake`, `zone`, `sampling_point`, `node`, `observation`, `node_reading`, `node_event`, `case`, `case_evidence`, `review`, `lab_result`, `alert`. See [docs/data-model.md](docs/data-model.md).

- Tables with a geometry are GeoJSON FeatureCollections (`.geojson`): `feature.id` is the primary key and `feature.properties` holds the columns. Other tables are `{"table": ..., "rows": [...]}`.
- Times are UTC ISO 8601 with `Z`; coordinates are WGS84 `[lon, lat]`.
- `simulated: true` marks every generated value.

To change a column, edit `pipeline/lakewatch_data/model.py` and run `python pipeline/build_all.py`; the tests fail if the generated files are stale.

The organisers' Excel file is kept in `data/private/`, which git ignores: it contains unpublished, confidential monitoring data, and everything in `data/tables/` is public on GitHub Pages.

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

## After the hackathon

The JSON tables load one-to-one into PostgreSQL + PostGIS (`docs/sql/schema.sql`), then an API and the move to GCP (Cloud SQL, Cloud Run).

## Concept dashboard

`index.html` is one self-contained file: styles, fonts, map library and images are embedded, so it works offline. Only the satellite and dark base-map tiles need an internet connection; without it the map shows a grid with every overlay still active.

- Tabs: 1 Alert & next action · 2 Lake map & zones · 3 Buoy PN-02 readings · 4 Forecast, 6 lakes & AI
- Keys: `1`–`4` switch tabs, `←`/`→` move between tabs, `Esc` closes menus
- Languages: EN, RO, EL, HR, NO, CS (the choice is remembered on that computer)
- Designed for a 1920×1080 projector
