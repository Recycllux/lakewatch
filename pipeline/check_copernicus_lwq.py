"""Plan step 6: is Lake Brateș in the Copernicus Lake Water Quality 100 m product?

Asks the public Copernicus Data Space catalogue (no login needed for searching)
for LWQ 100 m products whose footprint contains the lake centre, and prints the
most recent ones. If the list is empty, the lake is not covered.
Decision and background: docs/decisions/copernicus-lwq.md

Run:  python pipeline/check_copernicus_lwq.py
"""
from __future__ import annotations

import json
import urllib.parse
import urllib.request

CATALOGUE = "https://catalogue.dataspace.copernicus.eu/odata/v1/Products"
POINT = "POINT(28.07 45.48)"  # Lake Brateș centre


def query(name_part: str) -> list[dict]:
    flt = (f"contains(Name,'{name_part}') and "
           f"OData.CSC.Intersects(area=geography'SRID=4326;{POINT}')")
    url = CATALOGUE + "?" + urllib.parse.urlencode(
        {"$filter": flt, "$orderby": "ContentDate/Start desc", "$top": "10"}, safe="(),;'/")
    with urllib.request.urlopen(url, timeout=60) as r:
        return json.loads(r.read()).get("value", [])


def main() -> None:
    for part in ("LWQ100", "LWQ300"):
        try:
            found = query(part)
        except Exception as e:  # network or API change
            print(f"{part}: query failed ({e})")
            continue
        print(f"{part}: {len(found)} recent products cover Lake Brateș")
        for p in found[:5]:
            print("  ", p["Name"], p["ContentDate"]["Start"][:10])


if __name__ == "__main__":
    main()
