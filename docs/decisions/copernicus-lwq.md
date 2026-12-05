# Copernicus Lake Water Quality for Lake Brateș (plan step 6)

Date: 5 Dec 2026

## Question

Can we use the ready-made Copernicus Land Monitoring Service (CLMS) Lake Water Quality product
for Brateș instead of, or next to, our own Sentinel-2 processing?

## What the product is

- **LWQ 100 m, version 2** (Sentinel-2 MSI), 10-day composites, September 2024 to now, near real time
  (published within 4 days after each 10-day period).
- Layers: mean chlorophyll-a (mg/m³), trophic state index (0-100), turbidity (NTU), suspended matter,
  probability of floating cyanobacteria, reflectances, and observation counts.
- Free for any use. Download through the Copernicus Data Space Ecosystem (S3/OData, needs a free
  account) or Sentinel Hub (collection `c320caa8-4d97-40e1-90c6-e34dd5e42b8b`, needs an account).
- Coverage is chosen **by Sentinel-2 tile, not by lake**: 225 tiles in Europe and Africa, "with emphasis
  on lake areas which are also available in the 300 m service". There is no published lake list.
  Brateș is in tile 35TNL; whether that tile is one of the 225 is not stated in the documentation.
- The 300 m product (Sentinel-3, 4,267 lakes) is too coarse for a 20 km² lake split into five zones.

Sources: [product page](https://land.copernicus.eu/en/products/water-bodies/lake-water-quality-v2-0-100m),
[Product User Manual v2.0](https://land.copernicus.eu/en/technical-library/product-user-manual-lake-water-quality-100m-version-2.0/@@download/file),
[Data Space documentation](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/clms/bio-geophysical-parameters/water-bodies/lake-water-quality/lwq-nrt_global_100m_10daily_v2.html).

## Decision

**We use our own Sentinel-2 processing (`pipeline/ingest_sentinel2.py`) as the satellite source.**

- It works today without an account and gives one value per zone **per pass** (every 2-3 days),
  while LWQ gives 10-day composites, too slow for an early-warning story.
- At 100 m, the smallest zone (Z4, 1.9 km²) has under 200 pixels; at our 20 m it has about 4,600.
- Coverage of Brateș by LWQ 100 m is unconfirmed, and the manual says chlorophyll is set to empty for
  several optical water types, which a shallow turbid lake like Brateș may fall into.

LWQ stays useful as an **independent cross-check** after the hackathon (its trophic state index and
cyanobacteria probability). To confirm coverage, run `python pipeline/check_copernicus_lwq.py` on a
computer with internet access: it asks the public Data Space catalogue (no login) for LWQ products
over the lake centre. If it finds products, the `copernicus_lwq` source value is already in the data
model, so an importer can be added without schema changes.
