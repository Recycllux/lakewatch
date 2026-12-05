# LakeWatch data model

Generated from `pipeline/lakewatch_data/model.py` by `python pipeline/build_schemas.py`. Do not edit by hand.

For the hackathon demo every table is one file in `data/tables/`. After the hackathon the same
tables move to PostgreSQL + PostGIS (draft in [`docs/sql/schema.sql`](sql/schema.sql)).

- A table with a geometry column is a GeoJSON FeatureCollection: `feature.id` is the primary key,
  `feature.properties` holds the other columns and `feature.geometry` becomes the PostGIS `geom` column.
- Any other table is `{"table": name, "rows": [...]}`.
- Times are ISO 8601 UTC with a trailing `Z`. Coordinates are WGS84 (EPSG:4326), `[lon, lat]`.
- `simulated: true` marks every value generated for the demo.

## `lake`  (lake.geojson)

One monitored lake.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `name` | text |  | Local name of the lake. |
| `country` | text |  | ISO 3166-1 alpha-2 country code. |
| `region` | text | yes | County or region. |
| `area_km2` | float | yes | Water surface area computed from the outline. |
| `geometry_source` | text |  | Where the outline comes from. |
| `geometry_license` | text |  | Licence of the outline. |
| geometry | Polygon |  | WGS84 geometry. |

## `zone`  (zone.geojson)

Part of a lake that gets its own baseline and status.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `lake_id` | text |  | Lake the zone belongs to. → `lake.id` |
| `code` | text |  | Short code shown on screen, for example Z1. |
| `name_en` | text |  | Zone name in English. |
| `name_ro` | text |  | Zone name in Romanian. |
| `description` | text | yes | Why the zone is drawn this way. |
| `area_km2` | float | yes | Water surface area of the zone. |
| geometry | Polygon |  | WGS84 geometry. |

## `sampling_point`  (sampling_point.geojson)

Fixed point where the field team takes water samples.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `lake_id` | text |  | Lake. → `lake.id` |
| `zone_id` | text |  | Zone that contains the point. → `zone.id` |
| `code` | text |  | Short code, for example S1. |
| `name_en` | text |  | Name in English. |
| `name_ro` | text |  | Name in Romanian. |
| `note` | text | yes | Why sampling here matters. |
| geometry | Point |  | WGS84 geometry. |

## `node`  (node.geojson)

A PelaNode buoy.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `lake_id` | text |  | Lake. → `lake.id` |
| `zone_id` | text |  | Zone where the buoy is moored. → `zone.id` |
| `kind` | text |  | Device type. One of: `buoy`. |
| `status` | text |  | Operating state. One of: `moored`, `verifying`, `offline`, `maintenance`. |
| `installed_at` | timestamp | yes | When the buoy was deployed. |
| `simulated` | bool |  | True when the row was generated for the demo, not measured. |
| geometry | Point |  | WGS84 geometry. |

## `observation`  (observation.geojson)

One value of one parameter from any outside source (satellite, organisers, weather, lab).

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `lake_id` | text |  | Lake. → `lake.id` |
| `zone_id` | text | yes | Zone the value is aggregated over; null for lake-wide values such as weather. → `zone.id` |
| `source` | text |  | Data source. One of: `sentinel2`, `copernicus_lwq`, `organiser`, `open_meteo`, `noaa_ghcn`, `buoy`, `lab`. |
| `source_ref` | text | yes | Identifier at the source, for example the Sentinel-2 product name. |
| `parameter` | text |  | Parameter code, for example ndci, chl_a, turbidity, air_temp, precipitation, wind_speed. |
| `value` | float |  | Value in the unit below. |
| `unit` | text |  | Unit, for example ug/L, NTU, degC, mm, m/s, or 1 for an index. |
| `observed_at` | timestamp |  | Time of measurement or satellite pass. |
| `quality` | text |  | Quality flag. One of: `ok`, `cloudy`, `suspect`, `rejected`. |
| `cloud_pct` | float | yes | Cloud cover over the zone, satellite rows only. |
| `license` | text |  | Licence of the source data, shown in the CSV export. |
| `simulated` | bool |  | True when the row was generated for the demo, not measured. |
| geometry | Point | yes | WGS84 geometry. |

## `node_reading`  (node_reading.json)

Sensor readings from a buoy, one row per 15-minute interval.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `node_id` | text |  | Buoy. → `node.id` |
| `observed_at` | timestamp |  | Time of the reading. |
| `water_temp_c` | float | yes | Water temperature, degC. |
| `dissolved_oxygen_mg_l` | float | yes | Dissolved oxygen, mg/L. |
| `ph` | float | yes | pH. |
| `conductivity_us_cm` | float | yes | Conductivity, uS/cm. |
| `turbidity_ntu` | float | yes | Turbidity, NTU. |
| `chlorophyll_ug_l` | float | yes | Chlorophyll-a from the optional fluorometer pod, ug/L. |
| `simulated` | bool |  | True when the row was generated for the demo, not measured. |

## `node_event`  (node_event.json)

Something a buoy noticed, such as a camera classification.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `node_id` | text |  | Buoy. → `node.id` |
| `observed_at` | timestamp |  | Time of the event. |
| `kind` | text |  | Event type. One of: `camera`, `sensor_alarm`, `battery`, `position`. |
| `camera` | text | yes | Which camera, for camera events. One of: `surface`, `underwater`. |
| `label` | text |  | Class or message, for example surface_scum or clear_water. |
| `confidence` | float | yes | Model confidence between 0 and 1. |
| `image_url` | text | yes | Path to the photo, relative to the site root. |
| `simulated` | bool |  | True when the row was generated for the demo, not measured. |

## `case`  (case.json)

An anomaly the system opened for a person to check.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `lake_id` | text |  | Lake. → `lake.id` |
| `zone_id` | text |  | Zone. → `zone.id` |
| `opened_at` | timestamp |  | When the case was opened. |
| `level` | text |  | Status colour when opened. One of: `green`, `yellow`, `red`. |
| `score` | float |  | Combined anomaly score (green < 2, yellow 2 to 3.5, red > 3.5). |
| `status` | text |  | Workflow state. One of: `open`, `confirmed`, `dismissed`, `closed`. |
| `title` | text |  | Short headline. |
| `recommended_action` | text | yes | The next step, in plain words. |
| `model_output` | json | yes | What the scoring produced, kept unchanged after review. |
| `i18n` | json | yes | Title and recommended action in each interface language: {lang: {title, action}}. |
| `closed_at` | timestamp | yes | When the case was closed. |
| `simulated` | bool |  | True when the row was generated for the demo, not measured. |

## `case_evidence`  (case_evidence.json)

A piece of data attached to a case.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `case_id` | text |  | Case. → `case.id` |
| `ref_table` | text |  | Table the evidence row lives in. One of: `observation`, `node_reading`, `node_event`, `lab_result`. |
| `ref_id` | text |  | Primary key of that row. |
| `note` | text | yes | Why this row matters for the case. |

## `review`  (review.json)

A person's decision on a case. In the demo the browser keeps new reviews locally.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `case_id` | text |  | Case. → `case.id` |
| `reviewed_at` | timestamp |  | Time of the decision. |
| `reviewer` | text |  | Role or name of the person. |
| `decision` | text |  | Decision. One of: `confirm`, `dismiss`, `send_team`. |
| `comment` | text | yes | Free text. |

## `citizen_report`  (citizen_report.json)

Something a member of the public saw at the lake. In the demo the browser keeps reports locally.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `lake_id` | text |  | Lake. → `lake.id` |
| `zone_id` | text | yes | Zone, if the person chose one. → `zone.id` |
| `reported_at` | timestamp |  | Time of the report. |
| `kind` | text |  | What the person saw. One of: `green_water`, `scum`, `dead_fish`, `smell`, `other`. |
| `comment` | text | yes | Free text. |
| `photo` | text | yes | Photo: a JPEG data URL (at most 640 px) in the demo, a storage path later. |

## `subscription`  (subscription.json)

A person who wants an alert when a zone turns red. In the demo it never leaves the browser.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `lake_id` | text |  | Lake. → `lake.id` |
| `zone_id` | text | yes | Zone, or empty for the whole lake. → `zone.id` |
| `channel` | text |  | Channel. One of: `sms`, `email`. |
| `contact` | text |  | Phone number or e-mail address. Personal data: never published. |
| `created_at` | timestamp |  | Time of sign-up. |

## `lab_result`  (lab_result.json)

A laboratory result for a water sample.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `sampling_point_id` | text |  | Where the sample was taken. → `sampling_point.id` |
| `case_id` | text | yes | Case the sample was taken for, if any. → `case.id` |
| `sampled_at` | timestamp |  | When the sample was taken. |
| `parameter` | text |  | Parameter code, for example chl_a, total_p, nitrate. |
| `value` | float |  | Value. |
| `unit` | text |  | Unit. |
| `lab` | text | yes | Laboratory name. |
| `method` | text | yes | Analysis method. |
| `simulated` | bool |  | True when the row was generated for the demo, not measured. |

## `alert`  (alert.json)

A message sent to a person about a case. Always simulated in the demo.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `case_id` | text |  | Case. → `case.id` |
| `channel` | text |  | Channel. One of: `sms`, `email`. |
| `recipient` | text |  | Role of the recipient, never a real phone number or address in the demo. |
| `sent_at` | timestamp |  | Time the alert was sent. |
| `message` | text |  | Message text. |
| `status` | text |  | Delivery state. One of: `simulated`, `sent`, `failed`. |
| `simulated` | bool |  | True when the row was generated for the demo, not measured. |

## `baseline`  (baseline.json)

Normal level of a parameter for a zone and time of year (plan step 10).

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `lake_id` | text |  | Lake. → `lake.id` |
| `zone_id` | text | yes | Zone; null for a lake-wide baseline. → `zone.id` |
| `source` | text |  | Data the baseline is computed from. One of: `sentinel2`, `copernicus_lwq`, `organiser`, `open_meteo`, `noaa_ghcn`, `buoy`, `lab`. |
| `parameter` | text |  | Parameter code. |
| `unit` | text |  | Unit. |
| `month` | int | yes | Calendar month the baseline is centred on; null for a season. |
| `time_window` | text |  | Which observations went in, for example +-45 days around mid-month. |
| `median` | float |  | Median. |
| `mad` | float |  | Median absolute deviation. |
| `p10` | float | yes | 10th percentile. |
| `p90` | float | yes | 90th percentile. |
| `n` | int |  | Number of observations. |

## `zone_status`  (zone_status.json)

Daily status colour of each zone, for the map and its time slider (plan step 11).

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `zone_id` | text |  | Zone. → `zone.id` |
| `day` | date |  | Day (UTC). |
| `level` | text |  | Status; unknown when no clear satellite pass in the last 5 days and no buoy. One of: `green`, `yellow`, `red`, `unknown`. |
| `score` | float | yes | Combined anomaly score. |
| `satellite_score` | float | yes | Robust z-score of satellite chlorophyll against the baseline. |
| `buoy_score` | float | yes | Robust z-score from the buoy (chlorophyll up or oxygen down). |
| `satellite_day` | date | yes | Day of the satellite pass the score uses. |
| `case_id` | text | yes | Case open in this zone that day. → `case.id` |

## `sampling_priority`  (sampling_priority.json)

Ranked sampling points for a case, with reasons (plan step 14).

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `case_id` | text |  | Case. → `case.id` |
| `sampling_point_id` | text |  | Sampling point. → `sampling_point.id` |
| `rank` | int |  | 1 = sample here first. |
| `score` | float |  | Priority score between 0 and 1. |
| `reasons` | json |  | Reason codes with values, for example [{code: near_inflow}]. |
| `i18n` | json | yes | Reasons as text in each interface language. |

## `kpi`  (kpi.json)

Headline numbers for the dashboard and the pitch (plan steps 15 and 15b).

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | text |  | Primary key. |
| `value` | float |  | The number. |
| `value_before` | float | yes | Comparison value (before, or the conventional approach). |
| `unit` | text |  | Unit. |
| `simulated` | bool |  | True when the number depends on simulated data. |
| `method` | text |  | How the number is computed, in one or two sentences. |
| `i18n` | json | yes | Label in each interface language. |
