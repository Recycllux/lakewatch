"""Cost assumptions for the impact counter (step: "with and without LakeWatch").

These are our assumptions, not prices from the lake manager: replace them with real ones.
Only the costs that change between the two ways of working are counted; LakeWatch's own cost
(buoys, cloud, maintenance) is not subtracted here.
"""
COSTS_EUR = {
    "field_visit": 250,   # one boat trip with two people, half a day, transport
    "lab_sample": 90,     # chlorophyll-a and nutrients (N, P) for one water sample
}
NOTE = ("Assumed prices, to be replaced with the lake manager's: field visit (boat, two people, half a day) "
        "EUR 250, lab analysis per sample (chlorophyll-a, N, P) EUR 90. LakeWatch's own cost is not subtracted.")
