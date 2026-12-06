# PelaNode LakeWatch: plan de implementare și stadiu

Actualizat: duminică, 6 decembrie 2026, 01:30 (ora României), după PR 26
Site live: https://recycllux.github.io/lakewatch/
Repository: https://github.com/recycllux/lakewatch
Documentație tehnică detaliată: `docs/FUNCTIONALITATI.md`

Legendă: ✅ gata (pe `main`) · ⏳ în așteptare (depinde de altcineva) · ⬜ de făcut

---

## 1. Planul inițial de implementare

### A. Fundație ✅
| # | Pas | Stadiu | PR |
|---|---|---|---|
| 1 | Structura proiectului în repository-ul lakewatch | ✅ | PR 1 |
| 2 | Scripturi Python și aplicație statică, pornire cu o comandă (`start.bat`) | ✅ | PR 1 |
| 3 | Conturul real al Brateșului (OSM), 5 zone (aproximative) și 3 puncte de prelevare | ✅ | PR 1 |
| 4 | Fișiere JSON cu aceeași structură ca viitoarele tabele PostgreSQL | ✅ | PR 1 |

### B. Date ✅ (fără 7b)
| # | Pas | Stadiu | PR |
|---|---|---|---|
| 5 | Sentinel-2 pe 12 luni (176 de zile cu imagini, 86 utilizabile; înflorirea reală din 22 aug 2026) | ✅ | PR 2 |
| 6 | Produsul Copernicus nu ajută pentru Brateș; rămânem pe procesarea proprie | ✅ | PR 2 |
| 7 | Importul datelor organizatorilor: 150 de valori publicate | ✅ | PR 3 |
| 7b | Datele confidențiale (39 de probe, 2020–2023, fosfor și azot): doar Manager și Cercetător, nepublicate | ✅ acordul lui Alexandru, 6 dec. | PR 28 |
| 8 | Vremea măsurată la Galați | ✅ | PR 2 |
| 9 | Simulatorul de geamanduri, cu scenariul A-17 | ✅ | PR 2 |

### C. Analiză ✅
| # | Pas | Stadiu | PR |
|---|---|---|---|
| 10 | Nivelul normal pe zonă și sezon | ✅ | PR 4 |
| 11 | Scorul verde, galben sau roșu | ✅ | PR 4 |
| 12 | Cazul deschis automat, cu dovezi (6 limbi) | ✅ | PR 4 |
| 13 | Pasul următor recomandat (6 limbi) | ✅ | PR 4 |
| 14 | Ordinea punctelor de prelevare | ✅ | PR 4 |
| 15 | „Satelitul învață de la geamandură” (eroare 8,3 → 0,8 µg/L; simulat) | ✅ | PR 4 |
| 15b | Cifra de impact (7 episoade față de 2, cu 16 zile mai devreme, 7 probe în loc de 36) | ✅ | PR 4 |

### D. Legătura cu interfața ✅
| # | Pas | Stadiu | PR |
|---|---|---|---|
| 16 | Dashboard-ul citește datele din JSON; A-17 mutat pe 22 august | ✅ | PR 5 |

### E. Interfață ✅
| # | Pas | Stadiu | PR |
|---|---|---|---|
| 17 | Harta managerului, cu slider de timp | ✅ | PR 6 |
| 18 | Fișa de caz: Confirmă, Infirmă, Trimite echipa | ✅ | PR 6 |
| 19 | Vederea publică | ✅ | PR 8 |
| 19b | Abonare la alerte și raportare cu poză | ✅ | PR 8 |
| 20 | Vederea pentru cercetători, cu export CSV | ✅ | PR 8 |
| 21 | Alerta SMS / e-mail, simulată | ✅ | PR 9 |
| 22 | Raportul lunar PDF, pe lac, în 6 limbi | ✅ | PR 9 |
| 23 | Insigna „DATE SIMULATE” pe fiecare ecran | ✅ | PR 6 |
| 23b | Al doilea lac (Zaghen) și pagina „Ce îi trebuie unui lac nou” | ✅ | PR 9 |

### F. Livrare ✅ (fără copierea pe laptop)
| # | Pas | Stadiu |
|---|---|---|
| 24 | Scriptul demo A-17, 2:40 (prognoza, ciclul cazului, public, impact, costuri, „adaugă un lac”, „întreabă lacul”): `docs/DEMO_SCRIPT.md` | ✅ |
| 25 | Testele finale cap-coadă, fără internet: 12 pagini × 6 limbi × file:// și http://, plus povestea A-17 (`pipeline/tests/e2e_offline.js`); refăcute după PR 26 | ✅ |
| 26 | Publicarea pe GitHub Pages ✅ + pachetul offline (zip, `pipeline/make_offline_package.py`, refăcut din `main` după PR 26) ✅; copierea pe laptopul de demo ⬜ (Alin) | parțial |
| 27 | Video de rezervă, EN și RO, înregistrat offline (`pipeline/record_demo.js`); reînregistrat cu interfața de după PR 26 | ✅ |
| 28 | Ghidul de pornire pentru echipă: `docs/GHID_PORNIRE.md` | ✅ |
| 28b | Slide-uri (10, EN): echipă, problemă, impact, costuri, scalare, drum, parteneri și finanțare (ținte), real vs simulat; capturi noi și „orice ecran, 6 lacuri” după PR 26 | ✅ |

### G. După hackathon ⬜
| # | Pas | Stadiu |
|---|---|---|
| 29 | Datele trec din JSON în PostgreSQL + PostGIS (schema SQL e pregătită) | ⬜ |
| 30 | API și mutarea în GCP (Cloud SQL, Cloud Run) | ⬜ |

---

## 2. Îmbunătățiri suplimentare (pentru punctaj)

### Setul 1 ✅
| # | Îmbunătățire | Criteriu | Stadiu | PR |
|---|---|---|---|---|
| 1 | Prognoza riscului de înflorire pe 5 zile (experimentală) | Inovație, Impact | ✅ | PR 10 |
| 2 | Contorul de impact (6 episoade, 101 zile, 21 probe, 2.640 €) | Impact | ✅ | PR 10 |
| 3 | Comparația „cu și fără LakeWatch” | Impact | ✅ | PR 10 |
| 4 | Harta surselor de poluare (poziții aproximative) | Impact, Utilizatori | ✅ | PR 11 |
| 5 | Rapoartele cetățenilor, verificate din satelit | Utilizatori, Inovație | ✅ | PR 11 |
| 6 | Costul pe lac pe an (clasic 6.240 €, satelit 3.364 €, cu geamanduri 9.059 €) | Continuitate, Scalabilitate | ✅ | PR 13 |
| 7 | „Adaugă un lac în 5 minute” | Scalabilitate | ✅ | PR 12 |
| 8 | Asistentul „Întreabă lacul” (offline, fără cheie API) | Inovație | ✅ | PR 14 |

### Setul 2 ✅
| # | Îmbunătățire | Criteriu | Stadiu | PR |
|---|---|---|---|---|
| 1 | Pagina „După hackathon” | Continuitate | ✅ | PR 15 |
| 2 | Vederea pentru autoritatea de bazin (Apele Române) | Continuitate | ✅ | PR 15 |
| 3 | Ciclul complet al cazului (alertă → probă → laborator → închis) | Utilizatori | ✅ | PR 15 |
| 4 | Modul de prezentare pentru proiector | Utilizatori, demo | ✅ | PR 15 |
| 5 | Legătura cu Directiva Cadru Apă | Impact | ✅ | PR 15 |

### Setul 3: ecrane, accesibilitate, căutare ✅
| # | Îmbunătățire | Criteriu | Stadiu | PR |
|---|---|---|---|---|
| 1 | Responsiv pe toate paginile, de la telefon de 360 px la proiector de 1920 px | Utilizatori | ✅ | PR 19 |
| 2 | Derulare ușoară pe telefon (harta nu mai prinde degetul), navigare compactă | Utilizatori | ✅ | PR 20 |
| 3 | Auditul ui-ux-pro-max: contrast, ținte de 44 px, etichete, pictograme SVG, „Sari la conținut”, potrivire pe proiector (13 din 13 rezolvate) | Utilizatori, Fezabilitate | ✅ | PR 21 |
| 4 | SEO și AEO: titluri și descrieri, `hreflang` pe 6 limbi, JSON-LD, `sitemap.xml`, text citibil de motoare, `404.html` | Scalabilitate, Sustenabilitate | ✅ | PR 22 |
| 5 | Rolurile Manager / Cercetător / Public fixe în dreapta, fără salt la schimbare | Utilizatori | ✅ | PR 23, 24 |
| 6 | Vederea publică pentru fiecare din cele 6 lacuri, cu harta zonelor mare, legendă și explicație; filtrele Cercetătorului aliniate | Utilizatori, Scalabilitate | ✅ | PR 25 |
| 7 | Vederea publică fără scroll în card pe laptop și proiector | Utilizatori | ✅ | PR 26 |

### Alte lucrări făcute
- Verificarea automată de pe GitHub scoasă (pica din cauza facturării); testele rulează local (PR 7).
- Documentația tehnică completă: `docs/FUNCTIONALITATI.md` (PR 16).
- Validarea UI/UX cu ui-ux-pro-max: ✅ toate cele 13 observații rezolvate (PR 21).
- Documentele, slide-urile, capturile, video-urile de rezervă și zip-ul offline refăcute după PR 26.

---

## 3. Ce mai trebuie, pe scurt

**Echipa**
- Nimic de construit pentru demo. Rămân repetițiile: de 3 ori cu cronometrul, o dată fără internet.

**De la Alin**
- Ședința cu Alexandru, luni dimineață.
- Adresa de e-mail a lui Alexandru, ca să plece e-mailul pregătit.
- Problema de facturare GitHub.
- Copierea zip-ului offline și a video-urilor pe laptopul de demo și pe un stick.
- Trimiterea `https://recycllux.github.io/lakewatch/sitemap.xml` în Google Search Console.
- Opțional: linkuri sociale și un contact pentru datele structurate (Organization).

**De la Alexandru / organizatori**
- Coordonatele punctelor „Costi village” și „lake dam” și ale surselor de poluare.
- Clorofilă măsurată în Brateș, pentru calibrarea satelitului.
- Confirmarea bazinelor pentru Zaghen și Snagov.

**De la Sorina** (vezi `lakewatch-todo/lista-sorina.md`)
- Prețurile reale PelaNode: geamandură, sondă, cameră, întreținere.

**Estimare punctaj** (estimare internă, nu a juriului, detalii în `ESTIMARE_PUNCTAJ.md`): 84 din 100 acum (+1 pentru datele confidențiale), interval 80–87; 87–89 cu o scrisoare sau un citat de la un utilizator real, o comparație satelit–teren și un consilier științific numit.
