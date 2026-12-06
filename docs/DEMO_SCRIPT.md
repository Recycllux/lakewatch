# Scriptul demo A-17: 2 minute și 40 de secunde

Pasul 24 din plan. Un singur om conduce demo-ul pe laptop; altul vorbește (sau același om). Textul de spus e dat în **engleză** (limba juriului ProCleanLakes) și în **română**. Ecranul poate rula în oricare din cele 6 limbi.

Video-ul de rezervă (pasul 27) urmează exact acest script: `lakenexus-demo-A17-en.mp4` și `lakenexus-demo-A17-ro.mp4`, făcute cu `node pipeline/record_demo.js`.

## Reguli

- **Spunem ce e simulat în primele 20 de secunde.** Insigna DATE SIMULATE rămâne pe ecran. Satelitul și vremea sunt reale; geamandurile, camera, alertele și laboratorul sunt simulate.
- **Arătăm bucla, nu toate butoanele:** semnal → caz → pas următor → probă → laborator → caz închis → public → impact și cost → orice lac.
- **Fără afirmații pe care nu le putem susține.** Spunem „posibilă înflorire, încredere, dovezi”, nu „poluare dovedită”. Prețurile geamandurilor sunt ipoteze. Partenerii sunt ținte.
- **Un singur tab de browser, pe ecran complet** (F11), la 1920×1080.

## Înainte de demo (2 minute)

1. Deschide `index.html` (din folderul offline sau https://recycllux.github.io/lakewatch/).
2. Alege limba din meniul din dreapta sus.
3. Dacă demo-ul a mai fost rulat pe acest calculator: în tabul 1, sub traseul cazului, apasă **Start the demo again / Reia demonstrația**. Pe linia deciziei, dacă apare o decizie salvată, apasă **Undo**.
4. Verifică: lacul **Brateș** e ales în bara de sus, tabul 1 e activ, rolul e **Manager** (în dreapta), încrederea arată **0.87**, butoanele **Confirm / Dismiss / Send team** sunt vizibile.
5. Deschide în al doilea tab `cost.html` și `add-lake.html?demo=1`, ca rezervă (nu e obligatoriu).

## Scriptul, scenă cu scenă

| # | Timp | Pe ecran (ce faci) | Ce spui (EN) | Ce spui (RO) |
|---|---|---|---|---|
| 1 | 0:00–0:13 | Tabul 1, cazul A-17. Arată insigna **SIMULATED DATA** și eticheta din dreapta sus „Real satellite · simulated buoys”. | „LakeNexus, Lake Brateș, Galați. 22 August 2026, 13:00. The satellite and weather data are real; the buoys are simulated and marked.” | „LakeNexus, Lacul Brateș, Galați. 22 august 2026, ora 13. Satelitul și vremea sunt reale; geamandurile sunt simulate și marcate.” |
| 2 | 0:13–0:29 | Arată **Confidence 0.87**, apoi **Next action**. | „Case A-17 opened itself: chlorophyll in the north-east bay is far above its August normal. One clear next step: a water sample at S1 within 48 hours, and the order to sample in.” | „Cazul A-17 s-a deschis singur: clorofila din golful de nord-est e mult peste normalul lunii august. Un singur pas următor clar: o probă la S1 în 48 de ore, și ordinea punctelor.” |
| 3 | 0:29–0:42 | Tabul **2 Lake Map**. Apasă **Play** câteva secunde, apoi **Go to A-17**. | „Twelve months of real satellite passes, zone by zone. Red where algae grow faster than usual.” | „Douăsprezece luni de treceri reale ale satelitului, zonă cu zonă. Roșu unde algele cresc mai repede decât de obicei.” |
| 4 | 0:42–0:52 | Tabul **3 Buoy PN-02**. | „The buoy saw it 29 hours before the satellite: oxygen low at night, chlorophyll rising.” | „Geamandura a văzut-o cu 29 de ore înaintea satelitului: oxigen scăzut noaptea, clorofilă în creștere.” |
| 5 | 0:52–1:03 | Tabul **4**, butonul **Bloom risk, next 5 days**. | „Bloom risk for the next five days: an open rule on satellite trend, heat and rain. Replayed from 19 August, it already had the north-east bay at high risk.” | „Riscul pe 5 zile: o regulă deschisă din trendul satelitului, căldură și ploaie. Reluată din 19 august, arăta deja golful de nord-est la risc ridicat.” |
| 6 | 1:03–1:24 | Tabul 1: **Send team** → **Sample taken at S1** → scrie **41.2** la laborator → **Save result** → **Close: bloom confirmed**. | „The manager sends the team. The lab finds 41.2, above the usual 18.2: the alert is confirmed, confidence goes to 0.99. The case closes, and every step is in the case file.” | „Managerul trimite echipa. Laboratorul găsește 41,2, peste valoarea obișnuită de 18,2: alerta e confirmată, încrederea urcă la 0,99. Cazul se închide, iar fiecare pas rămâne în dosar.” |
| 7 | 1:24–1:35 | Rolul **Public** (sus dreapta): arată harta zonelor și legenda. Opțional, clic pe **Zaghen** în bara lacurilor, apoi înapoi pe **Brateș** și pe **Manager**. | „Citizens see if the lake is safe today, zone by zone, for any of the six lakes and on their phone. They subscribe to alerts and report what they see, with a photo.” | „Cetățenii văd dacă lacul e sigur azi, zonă cu zonă, pentru oricare din cele șase lacuri și pe telefon. Se abonează la alerte și raportează ce văd, cu poză.” |
| 8 | 1:35–1:46 | Clic pe contorul din subsol („6 episodes found…”). Închide cu Esc. | „Over twelve months: seven bloom episodes found, against two with monthly visits, and seven lab samples instead of thirty-six.” | „În 12 luni: șapte episoade găsite, față de două cu vizitele lunare, și șapte probe de laborator în loc de 36.” |
| 9 | 1:46–1:57 | `cost.html` (din dialog: **What it costs per year**). | „Per lake per year: classic monitoring 6,240 euros, LakeNexus by satellite 3,364. Every price shows its source or says it is our assumption.” | „Pe lac pe an: monitorizarea clasică 6.240 €, LakeNexus din satelit 3.364 €. Fiecare preț are sursa sau spune că e ipoteza noastră.” |
| 10 | 1:57–2:12 | `add-lake.html?demo=1` (rularea înregistrată pentru Snagov). | „Any lake in five minutes: draw its shore and the browser reads a year of free Sentinel-2. Here, Lake Snagov: 38 clear passes.” | „Orice lac în cinci minute: desenezi malul și browserul citește un an de Sentinel-2 gratuit. Aici, Lacul Snagov: 38 de treceri senine.” |
| 11 | 2:12–2:27 | Înapoi la `index.html`, **Ask the lake**, scrie „How was the lake in August?”. | „Ask the lake, in any of six languages. No AI service and no internet: the answer comes from the data, with its sources.” | „Întreabă lacul, în oricare din cele șase limbi. Fără serviciu AI și fără internet: răspunsul vine din date, cu sursele.” |
| 12 | 2:27–2:40 | `present.html`, ultimul ecran (**Questions?**), sau rămâi pe tabloul de bord. | „PelaNode LakeNexus: problems caught in days, not months, and the next step is clear. Thank you.” | „PelaNode LakeNexus: problemele prinse în zile, nu în luni, cu pasul următor clar. Mulțumim.” |

Rezervă de timp: 20 de secunde până la 3:00. Dacă rămâi în urmă, sari scenele 4 și 10.

## Întrebări probabile ale juriului (răspunsuri scurte)

- **„Cât de precisă e clorofila din satelit?”** Formula nu e calibrată pentru Brateș, așa că urmărim schimbarea față de normalul fiecărei zone. Calibrarea vine din probe de laborator și din geamanduri. Pe date simulate, eroarea scade de la 8,3 la 0,8 µg/L.
- **„Ce e real?”** Sentinel-2 pe 12 luni (86 de zile utilizabile), vremea de la Galați, 150 de valori publicate din baza ProCleanLakes și conturul OSM. Simulate: geamandurile, camera, alertele și laboratorul.
- **„Funcționează pe alt lac?”** Da: Zaghen (Tulcea) și Snagov sunt făcute doar din satelit. Pagina „Add a lake” o face pentru orice lac, în browser.
- **„Cât costă?”** 3.364 € pe lac pe an doar din satelit, 2.738 € la 10 lacuri. Cu 3 geamanduri, 9.059 €; prețurile geamandurilor sunt ipoteze până la oferta finală.
- **„Ce urmează?”** Pilot pe Brateș cu 3 geamanduri (19.379 € în primul an), apoi 6 lacuri; parteneri țintă Apele Române ABA Prut-Bârlad, ICRA, WP1, Primăria Galați. Pagina `roadmap.html`.
- **„Merge pe telefon?”** Da: fiecare pagină e verificată de la 360 px la 1920 px, în 6 limbi. Vederea publică are ținte de atingere de 44 px și harta nu blochează derularea.
- **„Înlocuiește monitorizarea oficială?”** Nu. Spune unde și când să se preleveze; clasificarea DCA rămâne la laboratoarele acreditate (`wfd.html`).

## Planul de rezervă

| Problemă | Ce faci |
|---|---|
| Nu merge internetul | Nimic: tot demo-ul merge offline. Harta arată o grilă în loc de satelit; spune „the base map needs internet, every layer is live”. |
| Site-ul public nu se deschide | Folderul offline: dublu-clic pe `index.html`. |
| Laptopul nu merge | Pornește video-ul de rezervă (`lakenexus-demo-A17-en.mp4`) de pe stick sau de pe alt laptop. |
| Ai apăsat greșit la decizie | **Undo** lângă decizie, sau **Start the demo again** sub traseul cazului. |
| Proiectorul are altă rezoluție | Paginile se adaptează singure (laptop, proiector, telefon). La un proiector scund, vederea publică se derulează ca pagină întreagă. Dacă tot vrei mai mult pe ecran: `Ctrl` + `-`. |

## Repetiții

- De 3 ori cap-coadă cu cronometrul, din care o dată fără internet.
- O dată în limba română și o dată în engleză.
- Cu o zi înainte: `node pipeline/tests/e2e_offline.js <folderul offline>` pe laptopul de demo, dacă are Node și Playwright; altfel, o trecere manuală prin cele 12 scene.
