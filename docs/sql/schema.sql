-- PostgreSQL 16 + PostGIS draft for after the hackathon (plan step 29).
-- Generated from pipeline/lakewatch_data/model.py; do not edit by hand.
-- Each table matches one file in data/tables/.

CREATE EXTENSION IF NOT EXISTS postgis;

-- One monitored lake.
CREATE TABLE lake (
  id text PRIMARY KEY,
  name text NOT NULL,
  country char(2) NOT NULL,
  region text,
  area_km2 double precision,
  geometry_source text NOT NULL,
  geometry_license text NOT NULL,
  geom geometry(Polygon, 4326) NOT NULL
);
CREATE INDEX ON lake USING gist (geom);

-- Part of a lake that gets its own baseline and status.
CREATE TABLE zone (
  id text PRIMARY KEY,
  lake_id text NOT NULL,
  code text NOT NULL,
  name_en text NOT NULL,
  name_ro text NOT NULL,
  description text,
  area_km2 double precision,
  geom geometry(Polygon, 4326) NOT NULL,
  FOREIGN KEY (lake_id) REFERENCES lake (id)
);
CREATE INDEX ON zone USING gist (geom);

-- Fixed point where the field team takes water samples.
CREATE TABLE sampling_point (
  id text PRIMARY KEY,
  lake_id text NOT NULL,
  zone_id text NOT NULL,
  code text NOT NULL,
  name_en text NOT NULL,
  name_ro text NOT NULL,
  note text,
  geom geometry(Point, 4326) NOT NULL,
  FOREIGN KEY (lake_id) REFERENCES lake (id),
  FOREIGN KEY (zone_id) REFERENCES zone (id)
);
CREATE INDEX ON sampling_point USING gist (geom);

-- A PelaNode buoy.
CREATE TABLE node (
  id text PRIMARY KEY,
  lake_id text NOT NULL,
  zone_id text NOT NULL,
  kind text NOT NULL,
  status text NOT NULL,
  installed_at timestamptz,
  simulated boolean NOT NULL DEFAULT false,
  geom geometry(Point, 4326) NOT NULL,
  FOREIGN KEY (lake_id) REFERENCES lake (id),
  FOREIGN KEY (zone_id) REFERENCES zone (id),
  CHECK (kind IN ('buoy')),
  CHECK (status IN ('moored', 'verifying', 'offline', 'maintenance'))
);
CREATE INDEX ON node USING gist (geom);

-- One value of one parameter from any outside source (satellite, organisers, weather, lab).
CREATE TABLE observation (
  id text PRIMARY KEY,
  lake_id text NOT NULL,
  zone_id text,
  source text NOT NULL,
  source_ref text,
  parameter text NOT NULL,
  value double precision NOT NULL,
  unit text NOT NULL,
  observed_at timestamptz NOT NULL,
  quality text NOT NULL,
  cloud_pct double precision,
  license text NOT NULL,
  simulated boolean NOT NULL DEFAULT false,
  geom geometry(Point, 4326),
  FOREIGN KEY (lake_id) REFERENCES lake (id),
  FOREIGN KEY (zone_id) REFERENCES zone (id),
  CHECK (source IN ('sentinel2', 'copernicus_lwq', 'organiser', 'open_meteo', 'noaa_ghcn', 'buoy', 'lab')),
  CHECK (quality IN ('ok', 'cloudy', 'suspect', 'rejected'))
);
CREATE INDEX ON observation USING gist (geom);

-- Sensor readings from a buoy, one row per 15-minute interval.
CREATE TABLE node_reading (
  id text PRIMARY KEY,
  node_id text NOT NULL,
  observed_at timestamptz NOT NULL,
  water_temp_c double precision,
  dissolved_oxygen_mg_l double precision,
  ph double precision,
  conductivity_us_cm double precision,
  turbidity_ntu double precision,
  chlorophyll_ug_l double precision,
  simulated boolean NOT NULL DEFAULT false,
  FOREIGN KEY (node_id) REFERENCES node (id)
);

-- Something a buoy noticed, such as a camera classification.
CREATE TABLE node_event (
  id text PRIMARY KEY,
  node_id text NOT NULL,
  observed_at timestamptz NOT NULL,
  kind text NOT NULL,
  camera text,
  label text NOT NULL,
  confidence double precision,
  image_url text,
  simulated boolean NOT NULL DEFAULT false,
  FOREIGN KEY (node_id) REFERENCES node (id),
  CHECK (kind IN ('camera', 'sensor_alarm', 'battery', 'position')),
  CHECK (camera IN ('surface', 'underwater'))
);

-- An anomaly the system opened for a person to check.
CREATE TABLE "case" (
  id text PRIMARY KEY,
  lake_id text NOT NULL,
  zone_id text NOT NULL,
  opened_at timestamptz NOT NULL,
  level text NOT NULL,
  score double precision NOT NULL,
  status text NOT NULL,
  title text NOT NULL,
  recommended_action text,
  model_output jsonb,
  i18n jsonb,
  closed_at timestamptz,
  simulated boolean NOT NULL DEFAULT false,
  FOREIGN KEY (lake_id) REFERENCES lake (id),
  FOREIGN KEY (zone_id) REFERENCES zone (id),
  CHECK (level IN ('green', 'yellow', 'red')),
  CHECK (status IN ('open', 'confirmed', 'dismissed', 'closed'))
);

-- A piece of data attached to a case.
CREATE TABLE case_evidence (
  id text PRIMARY KEY,
  case_id text NOT NULL,
  ref_table text NOT NULL,
  ref_id text NOT NULL,
  note text,
  FOREIGN KEY (case_id) REFERENCES "case" (id),
  CHECK (ref_table IN ('observation', 'node_reading', 'node_event', 'lab_result'))
);

-- A person's decision on a case. In the demo the browser keeps new reviews locally.
CREATE TABLE review (
  id text PRIMARY KEY,
  case_id text NOT NULL,
  reviewed_at timestamptz NOT NULL,
  reviewer text NOT NULL,
  decision text NOT NULL,
  comment text,
  FOREIGN KEY (case_id) REFERENCES "case" (id),
  CHECK (decision IN ('confirm', 'dismiss', 'send_team'))
);

-- Something a member of the public saw at the lake. In the demo the browser keeps reports locally.
CREATE TABLE citizen_report (
  id text PRIMARY KEY,
  lake_id text NOT NULL,
  zone_id text,
  reported_at timestamptz NOT NULL,
  kind text NOT NULL,
  comment text,
  photo text,
  FOREIGN KEY (lake_id) REFERENCES lake (id),
  FOREIGN KEY (zone_id) REFERENCES zone (id),
  CHECK (kind IN ('green_water', 'scum', 'dead_fish', 'smell', 'other'))
);

-- A person who wants an alert when a zone turns red. In the demo it never leaves the browser.
CREATE TABLE subscription (
  id text PRIMARY KEY,
  lake_id text NOT NULL,
  zone_id text,
  channel text NOT NULL,
  contact text NOT NULL,
  created_at timestamptz NOT NULL,
  FOREIGN KEY (lake_id) REFERENCES lake (id),
  FOREIGN KEY (zone_id) REFERENCES zone (id),
  CHECK (channel IN ('sms', 'email'))
);

-- A laboratory result for a water sample.
CREATE TABLE lab_result (
  id text PRIMARY KEY,
  sampling_point_id text NOT NULL,
  case_id text,
  sampled_at timestamptz NOT NULL,
  parameter text NOT NULL,
  value double precision NOT NULL,
  unit text NOT NULL,
  lab text,
  method text,
  simulated boolean NOT NULL DEFAULT false,
  FOREIGN KEY (sampling_point_id) REFERENCES sampling_point (id),
  FOREIGN KEY (case_id) REFERENCES "case" (id)
);

-- A message sent to a person about a case. Always simulated in the demo.
CREATE TABLE alert (
  id text PRIMARY KEY,
  case_id text NOT NULL,
  channel text NOT NULL,
  recipient text NOT NULL,
  sent_at timestamptz NOT NULL,
  message text NOT NULL,
  status text NOT NULL,
  simulated boolean NOT NULL DEFAULT false,
  FOREIGN KEY (case_id) REFERENCES "case" (id),
  CHECK (channel IN ('sms', 'email')),
  CHECK (status IN ('simulated', 'sent', 'failed'))
);

-- Normal level of a parameter for a zone and time of year (plan step 10).
CREATE TABLE baseline (
  id text PRIMARY KEY,
  lake_id text NOT NULL,
  zone_id text,
  source text NOT NULL,
  parameter text NOT NULL,
  unit text NOT NULL,
  month smallint,
  time_window text NOT NULL,
  median double precision NOT NULL,
  mad double precision NOT NULL,
  p10 double precision,
  p90 double precision,
  n integer NOT NULL,
  FOREIGN KEY (lake_id) REFERENCES lake (id),
  FOREIGN KEY (zone_id) REFERENCES zone (id),
  CHECK (source IN ('sentinel2', 'copernicus_lwq', 'organiser', 'open_meteo', 'noaa_ghcn', 'buoy', 'lab'))
);

-- Daily status colour of each zone, for the map and its time slider (plan step 11).
CREATE TABLE zone_status (
  id text PRIMARY KEY,
  zone_id text NOT NULL,
  day date NOT NULL,
  level text NOT NULL,
  score double precision,
  satellite_score double precision,
  buoy_score double precision,
  satellite_day date,
  case_id text,
  FOREIGN KEY (zone_id) REFERENCES zone (id),
  CHECK (level IN ('green', 'yellow', 'red', 'unknown')),
  FOREIGN KEY (case_id) REFERENCES "case" (id)
);

-- Ranked sampling points for a case, with reasons (plan step 14).
CREATE TABLE sampling_priority (
  id text PRIMARY KEY,
  case_id text NOT NULL,
  sampling_point_id text NOT NULL,
  rank smallint NOT NULL,
  score double precision NOT NULL,
  reasons jsonb NOT NULL,
  i18n jsonb,
  FOREIGN KEY (case_id) REFERENCES "case" (id),
  FOREIGN KEY (sampling_point_id) REFERENCES sampling_point (id)
);

-- Headline numbers for the dashboard and the pitch (plan steps 15 and 15b).
CREATE TABLE kpi (
  id text PRIMARY KEY,
  value double precision NOT NULL,
  value_before double precision,
  unit text NOT NULL,
  simulated boolean NOT NULL,
  method text NOT NULL,
  i18n jsonb
);
