"""The LakeWatch data model: one definition for every table.

For the hackathon demo each table is a JSON file in data/tables/. After the
hackathon the same tables move to PostgreSQL + PostGIS. This module is the single
source for both: build_schemas.py turns it into JSON Schema files
(data/schema/), the PostgreSQL draft (docs/sql/schema.sql) and the data model
page (docs/data-model.md).

File format rules:
- A table with a geometry column is a GeoJSON FeatureCollection. Each feature
  is one row: feature.id is the primary key, feature.properties holds the other
  columns, feature.geometry is the geometry column.
- Any other table is {"table": name, "rows": [...]}, one object per row.
- Times are ISO 8601 in UTC with a trailing Z. Coordinates are WGS84 (EPSG:4326).
"""
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Column:
    name: str
    type: str  # text | int | float | bool | timestamp | date | json
    sql: str
    description: str
    nullable: bool = False
    enum: tuple[str, ...] | None = None
    references: str | None = None  # "table.column"


@dataclass(frozen=True)
class Table:
    name: str
    description: str
    columns: tuple[Column, ...]
    geometry: str | None = None  # GeoJSON geometry type, None if not spatial
    geometry_nullable: bool = False
    primary_key: str = "id"

    @property
    def spatial(self) -> bool:
        return self.geometry is not None

    @property
    def filename(self) -> str:
        return f"{self.name}.geojson" if self.spatial else f"{self.name}.json"


def C(name, type_, sql, description, **kw) -> Column:
    return Column(name, type_, sql, description, **kw)


ID = C("id", "text", "text PRIMARY KEY", "Primary key.")
SIMULATED = C("simulated", "bool", "boolean NOT NULL DEFAULT false",
              "True when the row was generated for the demo, not measured.")

SOURCES = ("sentinel2", "copernicus_lwq", "organiser", "open_meteo", "noaa_ghcn", "buoy", "lab")
LEVELS = ("green", "yellow", "red")

TABLES: tuple[Table, ...] = (
    Table("lake", "One monitored lake.", (
        ID,
        C("name", "text", "text NOT NULL", "Local name of the lake."),
        C("country", "text", "char(2) NOT NULL", "ISO 3166-1 alpha-2 country code."),
        C("region", "text", "text", "County or region.", nullable=True),
        C("area_km2", "float", "double precision", "Water surface area computed from the outline.", nullable=True),
        C("geometry_source", "text", "text NOT NULL", "Where the outline comes from."),
        C("geometry_license", "text", "text NOT NULL", "Licence of the outline."),
    ), geometry="Polygon"),

    Table("zone", "Part of a lake that gets its own baseline and status.", (
        ID,
        C("lake_id", "text", "text NOT NULL", "Lake the zone belongs to.", references="lake.id"),
        C("code", "text", "text NOT NULL", "Short code shown on screen, for example Z1."),
        C("name_en", "text", "text NOT NULL", "Zone name in English."),
        C("name_ro", "text", "text NOT NULL", "Zone name in Romanian."),
        C("description", "text", "text", "Why the zone is drawn this way.", nullable=True),
        C("area_km2", "float", "double precision", "Water surface area of the zone.", nullable=True),
    ), geometry="Polygon"),

    Table("sampling_point", "Fixed point where the field team takes water samples.", (
        ID,
        C("lake_id", "text", "text NOT NULL", "Lake.", references="lake.id"),
        C("zone_id", "text", "text NOT NULL", "Zone that contains the point.", references="zone.id"),
        C("code", "text", "text NOT NULL", "Short code, for example S1."),
        C("name_en", "text", "text NOT NULL", "Name in English."),
        C("name_ro", "text", "text NOT NULL", "Name in Romanian."),
        C("note", "text", "text", "Why sampling here matters.", nullable=True),
    ), geometry="Point"),

    Table("node", "A PelaNode buoy.", (
        ID,
        C("lake_id", "text", "text NOT NULL", "Lake.", references="lake.id"),
        C("zone_id", "text", "text NOT NULL", "Zone where the buoy is moored.", references="zone.id"),
        C("kind", "text", "text NOT NULL", "Device type.", enum=("buoy",)),
        C("status", "text", "text NOT NULL", "Operating state.", enum=("moored", "verifying", "offline", "maintenance")),
        C("installed_at", "timestamp", "timestamptz", "When the buoy was deployed.", nullable=True),
        SIMULATED,
    ), geometry="Point"),

    Table("observation", "One value of one parameter from any outside source (satellite, organisers, weather, lab).", (
        ID,
        C("lake_id", "text", "text NOT NULL", "Lake.", references="lake.id"),
        C("zone_id", "text", "text", "Zone the value is aggregated over; null for lake-wide values such as weather.", nullable=True, references="zone.id"),
        C("source", "text", "text NOT NULL", "Data source.", enum=SOURCES),
        C("source_ref", "text", "text", "Identifier at the source, for example the Sentinel-2 product name.", nullable=True),
        C("parameter", "text", "text NOT NULL", "Parameter code, for example ndci, chl_a, turbidity, air_temp, precipitation, wind_speed."),
        C("value", "float", "double precision NOT NULL", "Value in the unit below."),
        C("unit", "text", "text NOT NULL", "Unit, for example ug/L, NTU, degC, mm, m/s, or 1 for an index."),
        C("observed_at", "timestamp", "timestamptz NOT NULL", "Time of measurement or satellite pass."),
        C("quality", "text", "text NOT NULL", "Quality flag.", enum=("ok", "cloudy", "suspect", "rejected")),
        C("cloud_pct", "float", "double precision", "Cloud cover over the zone, satellite rows only.", nullable=True),
        C("license", "text", "text NOT NULL", "Licence of the source data, shown in the CSV export."),
        SIMULATED,
    ), geometry="Point", geometry_nullable=True),

    Table("node_reading", "Sensor readings from a buoy, one row per 15-minute interval.", (
        ID,
        C("node_id", "text", "text NOT NULL", "Buoy.", references="node.id"),
        C("observed_at", "timestamp", "timestamptz NOT NULL", "Time of the reading."),
        C("water_temp_c", "float", "double precision", "Water temperature, degC.", nullable=True),
        C("dissolved_oxygen_mg_l", "float", "double precision", "Dissolved oxygen, mg/L.", nullable=True),
        C("ph", "float", "double precision", "pH.", nullable=True),
        C("conductivity_us_cm", "float", "double precision", "Conductivity, uS/cm.", nullable=True),
        C("turbidity_ntu", "float", "double precision", "Turbidity, NTU.", nullable=True),
        C("chlorophyll_ug_l", "float", "double precision", "Chlorophyll-a from the optional fluorometer pod, ug/L.", nullable=True),
        SIMULATED,
    )),

    Table("node_event", "Something a buoy noticed, such as a camera classification.", (
        ID,
        C("node_id", "text", "text NOT NULL", "Buoy.", references="node.id"),
        C("observed_at", "timestamp", "timestamptz NOT NULL", "Time of the event."),
        C("kind", "text", "text NOT NULL", "Event type.", enum=("camera", "sensor_alarm", "battery", "position")),
        C("camera", "text", "text", "Which camera, for camera events.", nullable=True, enum=("surface", "underwater")),
        C("label", "text", "text NOT NULL", "Class or message, for example surface_scum or clear_water."),
        C("confidence", "float", "double precision", "Model confidence between 0 and 1.", nullable=True),
        C("image_url", "text", "text", "Path to the photo, relative to the site root.", nullable=True),
        SIMULATED,
    )),

    Table("case", "An anomaly the system opened for a person to check.", (
        ID,
        C("lake_id", "text", "text NOT NULL", "Lake.", references="lake.id"),
        C("zone_id", "text", "text NOT NULL", "Zone.", references="zone.id"),
        C("opened_at", "timestamp", "timestamptz NOT NULL", "When the case was opened."),
        C("level", "text", "text NOT NULL", "Status colour when opened.", enum=LEVELS),
        C("score", "float", "double precision NOT NULL", "Combined anomaly score (green < 2, yellow 2 to 3.5, red > 3.5)."),
        C("status", "text", "text NOT NULL", "Workflow state.", enum=("open", "confirmed", "dismissed", "closed")),
        C("title", "text", "text NOT NULL", "Short headline."),
        C("recommended_action", "text", "text", "The next step, in plain words.", nullable=True),
        C("model_output", "json", "jsonb", "What the scoring produced, kept unchanged after review.", nullable=True),
        C("i18n", "json", "jsonb", "Title and recommended action in each interface language: {lang: {title, action}}.", nullable=True),
        C("closed_at", "timestamp", "timestamptz", "When the case was closed.", nullable=True),
        SIMULATED,
    )),

    Table("case_evidence", "A piece of data attached to a case.", (
        ID,
        C("case_id", "text", "text NOT NULL", "Case.", references="case.id"),
        C("ref_table", "text", "text NOT NULL", "Table the evidence row lives in.", enum=("observation", "node_reading", "node_event", "lab_result")),
        C("ref_id", "text", "text NOT NULL", "Primary key of that row."),
        C("note", "text", "text", "Why this row matters for the case.", nullable=True),
    )),

    Table("review", "A person's decision on a case. In the demo the browser keeps new reviews locally.", (
        ID,
        C("case_id", "text", "text NOT NULL", "Case.", references="case.id"),
        C("reviewed_at", "timestamp", "timestamptz NOT NULL", "Time of the decision."),
        C("reviewer", "text", "text NOT NULL", "Role or name of the person."),
        C("decision", "text", "text NOT NULL", "Decision.", enum=("confirm", "dismiss", "send_team")),
        C("comment", "text", "text", "Free text.", nullable=True),
    )),

    Table("citizen_report", "Something a member of the public saw at the lake. In the demo the browser keeps reports locally.", (
        ID,
        C("lake_id", "text", "text NOT NULL", "Lake.", references="lake.id"),
        C("zone_id", "text", "text", "Zone, if the person chose one.", nullable=True, references="zone.id"),
        C("reported_at", "timestamp", "timestamptz NOT NULL", "Time of the report."),
        C("kind", "text", "text NOT NULL", "What the person saw.", enum=("green_water", "scum", "dead_fish", "smell", "other")),
        C("comment", "text", "text", "Free text.", nullable=True),
        C("photo", "text", "text", "Photo: a JPEG data URL (at most 640 px) in the demo, a storage path later.", nullable=True),
    )),

    Table("subscription", "A person who wants an alert when a zone turns red. In the demo it never leaves the browser.", (
        ID,
        C("lake_id", "text", "text NOT NULL", "Lake.", references="lake.id"),
        C("zone_id", "text", "text", "Zone, or empty for the whole lake.", nullable=True, references="zone.id"),
        C("channel", "text", "text NOT NULL", "Channel.", enum=("sms", "email")),
        C("contact", "text", "text NOT NULL", "Phone number or e-mail address. Personal data: never published."),
        C("created_at", "timestamp", "timestamptz NOT NULL", "Time of sign-up."),
    )),

    Table("lab_result", "A laboratory result for a water sample.", (
        ID,
        C("sampling_point_id", "text", "text NOT NULL", "Where the sample was taken.", references="sampling_point.id"),
        C("case_id", "text", "text", "Case the sample was taken for, if any.", nullable=True, references="case.id"),
        C("sampled_at", "timestamp", "timestamptz NOT NULL", "When the sample was taken."),
        C("parameter", "text", "text NOT NULL", "Parameter code, for example chl_a, total_p, nitrate."),
        C("value", "float", "double precision NOT NULL", "Value."),
        C("unit", "text", "text NOT NULL", "Unit."),
        C("lab", "text", "text", "Laboratory name.", nullable=True),
        C("method", "text", "text", "Analysis method.", nullable=True),
        SIMULATED,
    )),

    Table("alert", "A message sent to a person about a case. Always simulated in the demo.", (
        ID,
        C("case_id", "text", "text NOT NULL", "Case.", references="case.id"),
        C("channel", "text", "text NOT NULL", "Channel.", enum=("sms", "email")),
        C("recipient", "text", "text NOT NULL", "Role of the recipient, never a real phone number or address in the demo."),
        C("sent_at", "timestamp", "timestamptz NOT NULL", "Time the alert was sent."),
        C("message", "text", "text NOT NULL", "Message text."),
        C("status", "text", "text NOT NULL", "Delivery state.", enum=("simulated", "sent", "failed")),
        SIMULATED,
    )),
)

ANALYSIS_TABLES: tuple[Table, ...] = (
    Table("baseline", "Normal level of a parameter for a zone and time of year (plan step 10).", (
        ID,
        C("lake_id", "text", "text NOT NULL", "Lake.", references="lake.id"),
        C("zone_id", "text", "text", "Zone; null for a lake-wide baseline.", nullable=True, references="zone.id"),
        C("source", "text", "text NOT NULL", "Data the baseline is computed from.", enum=SOURCES),
        C("parameter", "text", "text NOT NULL", "Parameter code."),
        C("unit", "text", "text NOT NULL", "Unit."),
        C("month", "int", "smallint", "Calendar month the baseline is centred on; null for a season.", nullable=True),
        C("time_window", "text", "text NOT NULL", "Which observations went in, for example +-45 days around mid-month."),
        C("median", "float", "double precision NOT NULL", "Median."),
        C("mad", "float", "double precision NOT NULL", "Median absolute deviation."),
        C("p10", "float", "double precision", "10th percentile.", nullable=True),
        C("p90", "float", "double precision", "90th percentile.", nullable=True),
        C("n", "int", "integer NOT NULL", "Number of observations."),
    )),

    Table("zone_status", "Daily status colour of each zone, for the map and its time slider (plan step 11).", (
        ID,
        C("zone_id", "text", "text NOT NULL", "Zone.", references="zone.id"),
        C("day", "date", "date NOT NULL", "Day (UTC)."),
        C("level", "text", "text NOT NULL", "Status; unknown when no clear satellite pass in the last 5 days and no buoy.", enum=LEVELS + ("unknown",)),
        C("score", "float", "double precision", "Combined anomaly score.", nullable=True),
        C("satellite_score", "float", "double precision", "Robust z-score of satellite chlorophyll against the baseline.", nullable=True),
        C("buoy_score", "float", "double precision", "Robust z-score from the buoy (chlorophyll up or oxygen down).", nullable=True),
        C("satellite_day", "date", "date", "Day of the satellite pass the score uses.", nullable=True),
        C("case_id", "text", "text", "Case open in this zone that day.", nullable=True, references="case.id"),
    )),

    Table("sampling_priority", "Ranked sampling points for a case, with reasons (plan step 14).", (
        ID,
        C("case_id", "text", "text NOT NULL", "Case.", references="case.id"),
        C("sampling_point_id", "text", "text NOT NULL", "Sampling point.", references="sampling_point.id"),
        C("rank", "int", "smallint NOT NULL", "1 = sample here first."),
        C("score", "float", "double precision NOT NULL", "Priority score between 0 and 1."),
        C("reasons", "json", "jsonb NOT NULL", "Reason codes with values, for example [{code: near_inflow}]."),
        C("i18n", "json", "jsonb", "Reasons as text in each interface language.", nullable=True),
    )),

    Table("kpi", "Headline numbers for the dashboard and the pitch (plan steps 15 and 15b).", (
        ID,
        C("value", "float", "double precision NOT NULL", "The number."),
        C("value_before", "float", "double precision", "Comparison value (before, or the conventional approach).", nullable=True),
        C("unit", "text", "text NOT NULL", "Unit."),
        C("simulated", "bool", "boolean NOT NULL", "True when the number depends on simulated data."),
        C("method", "text", "text NOT NULL", "How the number is computed, in one or two sentences."),
        C("i18n", "json", "jsonb", "Label in each interface language.", nullable=True),
    )),
)

TABLES = TABLES + ANALYSIS_TABLES
TABLE_BY_NAME = {t.name: t for t in TABLES}
