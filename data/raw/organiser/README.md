# Organiser data

Put each data file from the organisers here, with a mapping file next to it:

```
wp1_2026.csv
wp1_2026.mapping.json
```

Then run `python pipeline/import_organiser.py`. The mapping format is described at the top of
`pipeline/import_organiser.py`; a full working example is in `pipeline/examples/organiser/`.
To try a new mapping without writing anything: `python pipeline/import_organiser.py --check path/to/file.mapping.json`.
