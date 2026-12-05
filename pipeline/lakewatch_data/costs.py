"""Prices for the impact counter and the cost page (cost.html): the one file to edit.

Every price has either a source (a public page) or is marked as an assumption. Assumptions are ours, not the
lake manager's or PelaNode's: replace them with real quotes. The page lets a visitor change any value in the
browser; this file holds the defaults it starts from.

Three ways of watching a lake, per lake per year:
  classic    a routine boat visit every month, with lab samples at fixed points
  satellite  LakeWatch with Sentinel-2 only: one targeted visit per episode it finds
  buoys      the same, plus PelaNode buoys (hull, probe, camera) on the lake
Costs shared by all lakes (cloud, keeping the platform running) are split over the number of lakes.
"""

# --- sources -------------------------------------------------------------------------------------------------
SRC_PAGES = "https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits"
SRC_SENTINEL = "https://www.esa.int/Applications/Observing_the_Earth/Copernicus/Free_access_to_Copernicus_Sentinel_satellite_data"
SRC_AWS_COGS = "https://registry.opendata.aws/sentinel-2-l2a-cogs/"
SRC_CLOUD_SQL = "https://www.bytebase.com/dbcost/cloudsql/instance/db-f1-micro/"
SRC_CLOUD_SQL_GCP = "https://cloud.google.com/sql/pricing"
SRC_CLOUD_RUN = "https://cloud.google.com/run/pricing"
SRC_SALARY = "https://www.bursa.ro/ins-castigul-salarial-mediu-brut-in-luna-mai-a-atins-9483-lei-24585956"

# id, group, value, unit, source (None = assumption), note (English; the page shows the translated label)
# groups: classic, shared (split over all lakes), lake (each lake, LakeWatch), buoy (each buoy)
PRICES = [
    # classic monitoring
    {"id": "field_visit", "group": "classic", "value": 250, "unit": "eur_visit", "source": None,
     "note": "One boat trip with two people, half a day, transport. Also used for LakeWatch's targeted visits."},
    {"id": "lab_sample", "group": "classic", "value": 90, "unit": "eur_sample", "source": None,
     "note": "Lab analysis of one water sample: chlorophyll-a and nutrients (N, P)."},
    {"id": "routine_visits", "group": "classic", "value": 12, "unit": "per_year", "source": "model",
     "note": "One routine visit a month, as in the impact counter (pipeline/analyse.py, ROUTINE_DAY)."},
    {"id": "routine_points", "group": "classic", "value": 3, "unit": "samples_visit", "source": "model",
     "note": "Sampling points per routine visit at Lake Brateș (pipeline/analyse.py, ROUTINE_POINTS)."},
    # shared by every lake LakeWatch watches
    {"id": "pages", "group": "shared", "value": 0, "unit": "eur_month", "source": SRC_PAGES,
     "note": "Today: the site is static, on GitHub Pages, free for a public repository (1 GB site, 100 GB a month)."},
    {"id": "sentinel", "group": "shared", "value": 0, "unit": "eur_month", "source": SRC_SENTINEL,
     "note": "Sentinel-2 images are free and open; we read them from the AWS open-data copy, also free."},
    {"id": "cloud_db", "group": "shared", "value": 8, "unit": "eur_month", "source": SRC_CLOUD_SQL, "cloud": True,
     "note": "Later on Google Cloud: Cloud SQL PostgreSQL db-f1-micro in Frankfurt, about USD 9 a month (≈ EUR 8)."},
    {"id": "cloud_disk", "group": "shared", "value": 2, "unit": "eur_month", "source": None, "cloud": True,
     "note": "10 GB of database disk and backups; Google bills storage separately (see Cloud SQL pricing)."},
    {"id": "cloud_run", "group": "shared", "value": 0, "unit": "eur_month", "source": SRC_CLOUD_RUN, "cloud": True,
     "note": "Cloud Run for the nightly pipeline and alerts: within the free tier (2 million requests a month)."},
    {"id": "staff_rate", "group": "shared", "value": 12, "unit": "eur_hour", "source": SRC_SALARY,
     "note": "Average gross wage in Romania, May 2026 (INS): 9,483 lei a month ≈ 56 lei an hour, plus 2.25% employer tax, at about 5.1 lei per euro."},
    {"id": "platform_hours", "group": "shared", "value": 4, "unit": "hours_month", "source": None,
     "note": "Keeping the platform running: updates, checking that the satellite passes arrived."},
    # each lake under LakeWatch
    {"id": "episodes", "group": "lake", "value": 7, "unit": "per_year", "source": "model",
     "note": "Episodes a year that need a targeted visit and one lab sample: Lake Brateș, 2026, from the impact counter."},
    {"id": "review_hours", "group": "lake", "value": 2, "unit": "hours_month", "source": None,
     "note": "Reading alerts and the monthly report for one lake."},
    {"id": "lw_routine_visits", "group": "lake", "value": 0, "unit": "per_year", "source": None,
     "note": "Routine visits you still keep with LakeWatch, for example the legally required ones. 0, as in the impact counter."},
    # buoys (only in the third column)
    {"id": "buoys", "group": "buoy", "value": 3, "unit": "per_lake", "source": "model",
     "note": "Buoys per lake: Lake Brateș has three (PN-01..03, simulated in this demo)."},
    {"id": "buoy_hull", "group": "buoy", "value": 1500, "unit": "eur_buoy", "source": None,
     "note": "Hull, mooring, solar panel, battery, logger and modem."},
    {"id": "probe", "group": "buoy", "value": 2500, "unit": "eur_buoy", "source": None,
     "note": "Chlorophyll-a fluorescence, dissolved oxygen and temperature probes."},
    {"id": "camera", "group": "buoy", "value": 300, "unit": "eur_buoy", "source": None,
     "note": "Camera that photographs the water surface."},
    {"id": "life_years", "group": "buoy", "value": 5, "unit": "years", "source": None,
     "note": "Years the hardware lasts; its price is spread over them."},
    {"id": "upkeep_pct", "group": "buoy", "value": 15, "unit": "pct_year", "source": None,
     "note": "Spare parts, cleaning and probe calibration each year, as a share of the hardware price."},
    {"id": "sim_data", "group": "buoy", "value": 5, "unit": "eur_month", "source": None,
     "note": "Mobile data for one buoy (a reading every 15 minutes and a few photos)."},
    {"id": "service_visits", "group": "buoy", "value": 4, "unit": "per_year", "source": None,
     "note": "Boat trips a year to clean and check a lake's buoys, at the field-visit price."},
]

P = {p["id"]: p["value"] for p in PRICES}

# the impact counter uses these two
COSTS_EUR = {"field_visit": P["field_visit"], "lab_sample": P["lab_sample"]}
NOTE = ("Assumed prices, to be replaced with the lake manager's: field visit (boat, two people, half a day) "
        "EUR 250, lab analysis per sample (chlorophyll-a, N, P) EUR 90. LakeWatch's own cost is not subtracted.")


def per_lake_year(p: dict, n_lakes: int = 1, cloud: bool = True) -> dict:
    """Cost per lake per year of each way of watching, with shared costs split over n_lakes, in euro.
    Returns the lines of the breakdown and the three totals. The page (assets/cost.js) does the same sum."""
    n = max(1, int(n_lakes))
    classic = {
        "routine_visits": p["routine_visits"] * p["field_visit"],
        "routine_samples": p["routine_visits"] * p["routine_points"] * p["lab_sample"],
    }
    month = p["pages"] + p["sentinel"] + ((p["cloud_db"] + p["cloud_disk"] + p["cloud_run"]) if cloud else 0)
    sat = {
        "routine_visits": p["lw_routine_visits"] * (p["field_visit"] + p["routine_points"] * p["lab_sample"]),
        "targeted": p["episodes"] * (p["field_visit"] + p["lab_sample"]),
        "cloud": 12 * month / n,
        "staff": 12 * (p["platform_hours"] / n + p["review_hours"]) * p["staff_rate"],
    }
    hw = p["buoy_hull"] + p["probe"] + p["camera"]
    buoys = dict(sat, **{
        "hardware": p["buoys"] * hw / max(1, p["life_years"]),
        "upkeep": p["buoys"] * hw * p["upkeep_pct"] / 100,
        "sim": p["buoys"] * 12 * p["sim_data"],
        "service": p["service_visits"] * p["field_visit"],
    })
    out = {"classic": classic, "satellite": sat, "buoys": buoys}
    return {"lines": out, "total": {k: sum(v.values()) for k, v in out.items()}}


def bundle() -> dict:
    """What cost.html needs: the prices with their sources, and the default result for one lake and for 10."""
    return {"prices": PRICES, "one": per_lake_year(P, 1), "ten": per_lake_year(P, 10)}
