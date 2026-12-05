# Lista Sorinei

## De făcut

- [ ] **Prețurile reale PelaNode în pagina de costuri** (cerut de Alin, 5 dec 2026)
  - Fișierul: `pipeline/lakewatch_data/costs.py` din repo-ul Recycllux/lakewatch; pagina e `cost.html`.
  - De înlocuit (acum sunt presupuneri):
    - `buoy_hull`, corpul geamandurii cu ancorare, panou solar, baterie, logger și modem: acum 1.500 € pe geamandură;
    - `probe`, sondele pentru clorofilă-a, oxigen și temperatură: acum 2.500 €;
    - `camera`: acum 300 €;
    - `life_years`, durata de viață: acum 5 ani;
    - `upkeep_pct`, întreținere și calibrare: acum 15% pe an;
    - `sim_data`, date mobile: acum 5 € pe lună pe geamandură;
    - `service_visits`, ieșiri cu barca pentru service: acum 4 pe an.
  - Pentru fiecare preț real, pune în `source` un link sau o notă (de exemplu „ofertă furnizor, 2026”) și actualizează textul din `note`.
  - Apoi rulează `python pipeline/build_bundle.py` și `python -m pytest -q pipeline/tests`. Testul cere ca nota în engleză din `costs.py` să fie identică cu `co_n_<id>` din `ui_text.py`, deci actualizează și traducerile.
