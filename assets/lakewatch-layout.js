// LakeWatch layout layer (Manager view) — data-driven, so new lakes and nodes appear without editing the page.
//
// 1. Lake registry: every lake in LAKES_DATA (index.html) plus every lake in the data bundle (D.lakes,
//    written by pipeline/build_bundle.py). A lake added to the bundle shows up everywhere below.
// 2. Lake selector in the header: searchable, sorted by status, scales to any number of lakes.
// 3. Overview tab: the open case (if the selected lake has one) or the lake's status, with a map of its
//    zones, nodes and sampling points.
// 4. Sensors tab: list of the selected lake's monitoring nodes; any node can be opened.
// 5. Network grid on the Forecast tab: one card per lake, generated, searchable, sorted by status.
// Existing elements are moved, not copied, so their data bindings, translations and buttons keep working.
(() => {
  const D = window.LAKEWATCH_DATA;
  const tab = document.getElementById("tab-alert");
  if (!D || !tab || tab.dataset.lwx || typeof LAKES_DATA === "undefined") return;

  // ---------- labels in the six dashboard languages ----------
  const L10N = {
    navOverview: { en: "Overview", ro: "Prezentare", el: "Επισκόπηση", hr: "Pregled", no: "Oversikt", cs: "Přehled" },
    navMap: { en: "Map & zones", ro: "Hartă și zone", el: "Χάρτης & ζώνες", hr: "Karta i zone", no: "Kart og soner", cs: "Mapa a zóny" },
    navSensors: { en: "Sensor nodes", ro: "Noduri senzori", el: "Κόμβοι αισθητήρων", hr: "Senzorski čvorovi", no: "Sensornoder", cs: "Senzorové uzly" },
    navNetwork: { en: "Forecast & network", ro: "Prognoză și rețea", el: "Πρόγνωση & δίκτυο", hr: "Prognoza i mreža", no: "Prognose og nettverk", cs: "Předpověď a síť" },
    lakeLbl: { en: "Lake", ro: "Lac", el: "Λίμνη", hr: "Jezero", no: "Innsjø", cs: "Jezero" },
    search: { en: "Search lakes…", ro: "Caută lacuri…", el: "Αναζήτηση λιμνών…", hr: "Traži jezera…", no: "Søk innsjøer…", cs: "Hledat jezera…" },
    lakesN: { en: "lakes monitored", ro: "lacuri monitorizate", el: "λίμνες υπό παρακολούθηση", hr: "praćenih jezera", no: "innsjøer overvåkes", cs: "sledovaných jezer" },
    zRed: { en: "Zones in alert", ro: "Zone în alertă", el: "Ζώνες σε συναγερμό", hr: "Zone u uzbuni", no: "Soner med varsel", cs: "Zóny ve výstraze" },
    zAmber: { en: "Zones on watch", ro: "Zone în atenție", el: "Ζώνες υπό παρακολούθηση", hr: "Zone u praćenju", no: "Soner som følges", cs: "Zóny ve sledování" },
    allNormal: { en: "All zones normal", ro: "Toate zonele normale", el: "Όλες οι ζώνες κανονικές", hr: "Sve zone normalne", no: "Alle soner normale", cs: "Všechny zóny v normě" },
    noData: { en: "No zone data yet", ro: "Încă fără date pe zone", el: "Δεν υπάρχουν ακόμη δεδομένα ζωνών", hr: "Još nema podataka o zonama", no: "Ingen sonedata ennå", cs: "Zatím bez dat zón" },
    noCase: { en: "No open case", ro: "Niciun caz deschis", el: "Καμία ανοιχτή υπόθεση", hr: "Nema otvorenog slučaja", no: "Ingen åpen sak", cs: "Žádný otevřený případ" },
    otherCase: { en: "Open case elsewhere", ro: "Caz deschis în altă parte", el: "Ανοιχτή υπόθεση αλλού", hr: "Otvoren slučaj drugdje", no: "Åpen sak et annet sted", cs: "Otevřený případ jinde" },
    lastPass: { en: "Latest satellite pass", ro: "Ultima trecere satelit", el: "Τελευταία διέλευση δορυφόρου", hr: "Zadnji prelet satelita", no: "Siste satellittpassering", cs: "Poslední přelet družice" },
    where: { en: "Where", ro: "Unde", el: "Πού", hr: "Gdje", no: "Hvor", cs: "Kde" },
    whereT: { en: "Affected zones and sampling points", ro: "Zone afectate și puncte de prelevare", el: "Ζώνες που επηρεάζονται και σημεία δειγματοληψίας", hr: "Zahvaćene zone i točke uzorkovanja", no: "Berørte soner og prøvepunkter", cs: "Zasažené zóny a odběrová místa" },
    whereG: { en: "Zones, nodes and sampling points", ro: "Zone, noduri și puncte de prelevare", el: "Ζώνες, κόμβοι και σημεία δειγματοληψίας", hr: "Zone, čvorovi i točke uzorkovanja", no: "Soner, noder og prøvepunkter", cs: "Zóny, uzly a odběrová místa" },
    zonesH: { en: "Zone status", ro: "Starea zonelor", el: "Κατάσταση ζωνών", hr: "Stanje zona", no: "Sonestatus", cs: "Stav zón" },
    zonesT: { en: "Every zone, worst first", ro: "Toate zonele, cele mai grave primele", el: "Όλες οι ζώνες, οι χειρότερες πρώτες", hr: "Sve zone, najgore prve", no: "Alle soner, verst først", cs: "Všechny zóny, nejhorší první" },
    trend: { en: "What changed", ro: "Ce s-a schimbat", el: "Τι άλλαξε", hr: "Što se promijenilo", no: "Hva endret seg", cs: "Co se změnilo" },
    trendT: { en: "Chlorophyll-a in the alert zone", ro: "Clorofila-a în zona de alertă", el: "Χλωροφύλλη-α στη ζώνη συναγερμού", hr: "Klorofil-a u zoni uzbune", no: "Klorofyll-a i varselsonen", cs: "Chlorofyl-a v zóně výstrahy" },
    now: { en: "now", ro: "acum", el: "τώρα", hr: "sada", no: "nå", cs: "nyní" },
    usual: { en: "usual range", ro: "interval obișnuit", el: "συνήθες εύρος", hr: "uobičajeni raspon", no: "vanlig nivå", cs: "obvyklý rozsah" },
    forecast: { en: "7-day forecast", ro: "prognoză 7 zile", el: "πρόγνωση 7 ημερών", hr: "prognoza 7 dana", no: "7-dagers prognose", cs: "předpověď na 7 dní" },
    openMap: { en: "Open full map", ro: "Deschide harta completă", el: "Άνοιγμα πλήρους χάρτη", hr: "Otvori cijelu kartu", no: "Åpne hele kartet", cs: "Otevřít celou mapu" },
    openChart: { en: "Open forecast", ro: "Deschide prognoza", el: "Άνοιγμα πρόγνωσης", hr: "Otvori prognozu", no: "Åpne prognose", cs: "Otevřít předpověď" },
    lgRed: { en: "Alert", ro: "Alertă", el: "Συναγερμός", hr: "Uzbuna", no: "Varsel", cs: "Výstraha" },
    lgAmber: { en: "Watch", ro: "Atenție", el: "Παρακολούθηση", hr: "Praćenje", no: "Følg med", cs: "Sledovat" },
    lgGreen: { en: "Normal", ro: "Normal", el: "Κανονικό", hr: "Normalno", no: "Normal", cs: "Normální" },
    lgSample: { en: "Sampling point, by priority", ro: "Punct de prelevare, după prioritate", el: "Σημείο δειγματοληψίας, κατά προτεραιότητα", hr: "Točka uzorkovanja, po prioritetu", no: "Prøvepunkt, etter prioritet", cs: "Odběrové místo podle priority" },
    lgBuoy: { en: "Sensor node", ro: "Nod senzor", el: "Κόμβος αισθητήρα", hr: "Senzorski čvor", no: "Sensornode", cs: "Senzorový uzel" },
    lgPress: { en: "Pressure (runoff)", ro: "Presiune (scurgere)", el: "Πίεση (απορροή)", hr: "Pritisak (otjecanje)", no: "Påvirkning (avrenning)", cs: "Tlak (splach)" },
    evidence: { en: "Evidence", ro: "Dovezi", el: "Στοιχεία", hr: "Dokazi", no: "Bevis", cs: "Důkazy" },
    publicH: { en: "Public message", ro: "Mesaj public", el: "Δημόσιο μήνυμα", hr: "Javna poruka", no: "Offentlig melding", cs: "Veřejná zpráva" },
    lMap: { en: "Map", ro: "Hartă", el: "Χάρτης", hr: "Karta", no: "Kart", cs: "Mapa" },
    lSat: { en: "Satellite", ro: "Satelit", el: "Δορυφόρος", hr: "Satelit", no: "Satellitt", cs: "Satelit" },
    nodesH: { en: "Monitoring nodes", ro: "Noduri de monitorizare", el: "Κόμβοι παρακολούθησης", hr: "Čvorovi praćenja", no: "Overvåkingsnoder", cs: "Monitorovací uzly" },
    noNodes: { en: "No sensor nodes on this lake yet. It is watched by satellite only.", ro: "Încă nu există noduri pe acest lac. Este urmărit doar prin satelit.", el: "Δεν υπάρχουν ακόμη κόμβοι σε αυτή τη λίμνη. Παρακολουθείται μόνο δορυφορικά.", hr: "Na ovom jezeru još nema čvorova. Prati se samo satelitom.", no: "Ingen sensornoder på denne innsjøen ennå. Den følges kun med satellitt.", cs: "Na tomto jezeře zatím nejsou uzly. Sleduje se jen družicí." },
    liveFeed: { en: "live feed", ro: "flux live", el: "ζωντανή ροή", hr: "uživo", no: "direkte", cs: "živě" },
    nodeLatest: { en: "Latest readings", ro: "Ultimele citiri", el: "Τελευταίες μετρήσεις", hr: "Zadnja očitanja", no: "Siste målinger", cs: "Poslední měření" },
    nodeNote: { en: "Summary values from the node's last report. The detailed view with camera and trends is available for nodes that stream live data.", ro: "Valori din ultimul raport al nodului. Vederea detaliată cu cameră și tendințe este disponibilă pentru nodurile cu date live.", el: "Τιμές από την τελευταία αναφορά του κόμβου. Η αναλυτική προβολή με κάμερα και τάσεις είναι διαθέσιμη για κόμβους με ζωντανά δεδομένα.", hr: "Vrijednosti iz zadnjeg izvješća čvora. Detaljan prikaz s kamerom i trendovima dostupan je za čvorove koji šalju podatke uživo.", no: "Verdier fra nodens siste rapport. Detaljvisning med kamera og trender finnes for noder som sender direkte.", cs: "Hodnoty z poslední zprávy uzlu. Podrobný pohled s kamerou a trendy je k dispozici u uzlů s živými daty." },
    netH: { en: "Network overview", ro: "Prezentare rețea", el: "Επισκόπηση δικτύου", hr: "Pregled mreže", no: "Nettverksoversikt", cs: "Přehled sítě" },
    netT: { en: "All monitored lakes", ro: "Toate lacurile monitorizate", el: "Όλες οι λίμνες υπό παρακολούθηση", hr: "Sva praćena jezera", no: "Alle overvåkede innsjøer", cs: "Všechna sledovaná jezera" },
    nodes: { en: "Nodes", ro: "Noduri", el: "Κόμβοι", hr: "Čvorovi", no: "Noder", cs: "Uzly" },
    zones: { en: "Zones", ro: "Zone", el: "Ζώνες", hr: "Zone", no: "Soner", cs: "Zóny" },
    none: { en: "No lake matches", ro: "Niciun lac găsit", el: "Καμία λίμνη", hr: "Nema jezera", no: "Ingen treff", cs: "Žádné jezero" }
  };
  const lang = () => (window.LakeWatchLang ? window.LakeWatchLang() : "EN").toLowerCase();
  const t = k => (L10N[k] && (L10N[k][lang()] || L10N[k].en)) || k;
  const i18nNodes = [];
  const lbl = (tag, key, cls) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.setAttribute("translate", "no");
    e.textContent = t(key);
    i18nNodes.push([e, key]);
    return e;
  };
  const el = (tag, cls, kids = []) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    kids.forEach(k => k && e.append(k));
    return e;
  };
  const txt = (tag, cls, s) => { const e = el(tag, cls); e.textContent = s; e.setAttribute("translate", "no"); return e; };
  const NS = "http://www.w3.org/2000/svg";
  const S = (tag, attrs = {}, text) => {
    const e = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
    if (text != null) e.textContent = text;
    return e;
  };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const goTab = id => { const b = document.querySelector(`[data-tab="${id}"]`); if (b) b.click(); };
  const rerender = []; // functions to run again when the language changes

  const COL = {
    red: { fill: "#C8322B", stroke: "#B3261E", text: "#B3261E" },
    amber: { fill: "#E0A800", stroke: "#A87300", text: "#7A4D00" },
    green: { fill: "#2E8B57", stroke: "#1E6B3A", text: "#1E6B3A" },
    unknown: { fill: "#7B8794", stroke: "#4A5562", text: "#4A5562" }
  };
  const RANK = { red: 3, amber: 2, green: 1, unknown: 0 };
  const SYM = { red: "▲", amber: "■", green: "●", unknown: "○" };

  // ---------- 1. lake registry ----------
  const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/^(lacul|lake|lago|jezero|lac)\s+/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const LISTS = ["legend", "plumes", "zones", "buoys", "wp1", "icra", "samples", "pressures"];
  Object.entries(D.lakes || {}).forEach(([id, lk]) => {
    if (!lk || !lk.map) return;
    const existing = Object.keys(LAKES_DATA).find(k => norm(k) === norm(id));
    if (existing) return; // already merged by index.html
    const key = String(lk.name || id).replace(/^(Lacul|Lake|Lago|Jezero)\s+/i, "");
    const m = Object.assign({}, lk.map);
    LISTS.forEach(a => { m[a] = m[a] || []; });
    if (!m.center && lk.center_lonlat) m.center = [lk.center_lonlat[1], lk.center_lonlat[0]];
    m.zoom = m.zoom || 13;
    m.eyebrow = m.eyebrow || key.toUpperCase();
    m.displayName = lk.name || key;
    m.passMeta = m.passMeta || "";
    LAKES_DATA[key] = m;
  });
  const titled = s => s.toLowerCase().replace(/(^|[\s,(-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  const pillOf = k => [...document.querySelectorAll(".lake-pill")].find(p => p.dataset.lake === k);
  const caseLakeId = D.case && D.case.zone_id ? D.case.zone_id.split("-")[0] : null;
  const LAKES = Object.keys(LAKES_DATA).map(key => {
    const d = LAKES_DATA[key];
    LISTS.forEach(a => { d[a] = d[a] || []; });
    const pill = pillOf(key);
    const eb = d.eyebrow || "";
    const zones = d.zones || [];
    const worst = zones.reduce((w, z) => (RANK[z.level] || 0) > RANK[w] ? z.level : w, "unknown");
    return {
      key, d, id: norm(key), worst, zones,
      country: pill ? pill.dataset.country : titled((eb.split("·").pop() || "").trim()),
      region: pill ? pill.dataset.region : (d.displayName || key),
      nodes: d.buoys || [],
      hasCase: !!caseLakeId && norm(key) === caseLakeId,
      n: lv => zones.filter(z => z.level === lv).length
    };
  });
  const order = (a, b) => (b.hasCase - a.hasCase) || (RANK[b.worst] - RANK[a.worst]) || a.key.localeCompare(b.key);
  const caseLake = LAKES.find(l => l.hasCase);
  const statusText = lk => lk.n("red") ? `${t("zRed")}: ${lk.n("red")}` : lk.n("amber") ? `${t("zAmber")}: ${lk.n("amber")}` : lk.zones.length ? t("allNormal") : t("noData");
  let current = LAKES.find(l => typeof currentLakeKey !== "undefined" && l.key === currentLakeKey) || LAKES.slice().sort(order)[0];
  const listeners = [];
  const onLake = key => {
    const lk = LAKES.find(l => l.key === key);
    if (!lk) return;
    current = lk;
    listeners.forEach(f => f(lk));
  };
  const selectLake = key => {
    const pill = pillOf(key);
    if (pill) { pill.click(); return; } // existing handlers move the full map; our pill listener updates the rest
    document.querySelectorAll(".lake-pill").forEach(p => { p.classList.remove("active"); p.removeAttribute("aria-current"); });
    try { if (typeof renderLakeOnMap === "function") renderLakeOnMap(key, true); } catch (e) { /* map not ready yet */ }
    onLake(key);
  };
  document.querySelectorAll(".lake-pill").forEach(p => p.addEventListener("click", () => onLake(p.dataset.lake)));
  const dot = lv => { const i = el("i", `lwx-dot lv-${lv}`); i.setAttribute("aria-hidden", "true"); return i; };

  // ---------- 2. lake selector (header) ----------
  const pillNav = document.querySelector('header nav[aria-label="Lakes selector"]');
  if (pillNav) {
    const sel = el("div", "lwx-lakesel");
    const btn = el("button", "lwx-ls-btn");
    btn.type = "button"; btn.setAttribute("aria-haspopup", "listbox"); btn.setAttribute("aria-expanded", "false");
    const panel = el("div", "lwx-ls-panel");
    panel.hidden = true;
    const q = el("input", "lwx-ls-q"); q.type = "search";
    const list = el("ul", "lwx-ls-list"); list.setAttribute("role", "listbox");
    const foot = el("div", "lwx-ls-foot");
    panel.append(q, list, foot);
    sel.append(btn, panel);
    pillNav.before(sel);
    const drawBtn = () => {
      btn.replaceChildren(lbl("span", "lakeLbl", "lwx-ls-k"), dot(current.worst), txt("b", "", current.key), txt("span", "lwx-ls-c", current.country), txt("span", "lwx-ls-car", "▾"));
    };
    const drawList = () => {
      const f = norm(q.value || "");
      list.replaceChildren();
      const rows = LAKES.slice().sort(order).filter(l => !f || l.id.includes(f) || norm(l.country).includes(f) || norm(l.region || "").includes(f));
      rows.forEach(l => {
        const li = el("li"); li.setAttribute("role", "option"); li.setAttribute("aria-selected", String(l === current));
        const b = el("button", l === current ? "on" : ""); b.type = "button";
        b.append(dot(l.worst), txt("b", "", l.key), txt("span", "lwx-ls-c", l.country), txt("span", `lwx-ls-s lv-${l.worst}`, (l.hasCase && D.case ? D.case.id + " · " : "") + statusText(l)));
        b.addEventListener("click", () => { close(); selectLake(l.key); });
        li.append(b); list.append(li);
      });
      if (!rows.length) list.append(el("li", "lwx-ls-none", [lbl("span", "none")]));
      foot.textContent = `${LAKES.length} ${t("lakesN")}`;
      q.placeholder = t("search");
    };
    const open = () => { panel.hidden = false; btn.setAttribute("aria-expanded", "true"); q.value = ""; drawList(); q.focus(); };
    const close = () => { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); };
    btn.addEventListener("click", e => { e.stopPropagation(); panel.hidden ? open() : close(); });
    panel.addEventListener("click", e => e.stopPropagation());
    document.addEventListener("click", close);
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { close(); btn.focus(); } });
    q.addEventListener("input", drawList);
    q.addEventListener("keydown", e => { if (e.key === "Enter") { const b = list.querySelector("button"); if (b) b.click(); } });
    drawBtn();
    listeners.push(drawBtn);
    rerender.push(drawBtn);
    document.documentElement.classList.add("lwx-sel");
  }

  // ---------- 3. sidebar labels: generic names ----------
  [["tab-alert", "navOverview"], ["tab-map", "navMap"], ["tab-buoy", "navSensors"], ["tab-forecast", "navNetwork"]].forEach(([id, key]) => {
    const b = document.querySelector(`.nav-tab[data-tab="${id}"]`);
    const s = b && [...b.children].find(c => c.tagName === "SPAN" && !c.classList.contains("tab-num") && !c.dataset.lw);
    if (s) s.replaceWith(lbl("span", key));
  });

  // ---------- 4. Overview tab ----------
  const [hero, side] = [tab.children[0], tab.children[1]];
  const pick = sel => tab.querySelector(sel);
  const title = pick('[data-lw="caseTitle"]');
  const actionEl = pick('[data-lw="caseAction"]');
  const prio = pick("#lwPriorities");
  if (!title || !actionEl || !prio) return; // unexpected markup: leave the tab as it is
  const metaRow = hero.querySelector(".space-y-5 > .flex.flex-wrap");
  const titleBlk = title.parentElement;
  const actionBox = actionEl.closest(".rounded-2xl");
  const review = pick(".lw-review");
  const life = pick("#lwLife");
  const plainBox = pick('[data-lw="casePlain"]') && pick('[data-lw="casePlain"]').closest(".rounded-2xl");
  const evHead = pick('[data-lw="evidenceHead"]');
  const evGrid = evHead && evHead.nextElementSibling;
  const prioHead = prio.previousElementSibling;
  const pubText = pick('[data-lw="publicText"]');
  const pubCard = pubText && pubText.closest(".rounded-2xl");

  // 4a. case banner (only for the lake with the open case)
  const caseBanner = el("section", `lwx-banner lvl-${(D.case && D.case.level) || "red"}`);
  const bMain = el("div", "lwx-banner-main", [metaRow, titleBlk]);
  if (plainBox) { plainBox.classList.add("lwx-plain"); bMain.append(plainBox); }
  actionBox.classList.add("lwx-action");
  const decide = el("div", "lwx-decide");
  if (review) decide.append(review);
  caseBanner.append(bMain, el("div", "lwx-banner-bar", [actionBox, decide]));

  // 4b. status banner (any lake without an open case)
  const lakeBanner = el("section", "lwx-banner");
  const drawLakeBanner = lk => {
    lakeBanner.className = `lwx-banner lvl-${lk.worst}`;
    const meta = el("div", "lwx-meta", [txt("span", `lwx-st lv-${lk.worst}`, `${SYM[lk.worst]} ${statusText(lk)}`), lbl("span", "noCase", "lwx-muted")]);
    const h = txt("h1", "lwx-h1", lk.region || lk.key);
    const main = el("div", "lwx-banner-main", [meta, h]);
    if (lk.d.passMeta) main.append(el("p", "lwx-sub", [lbl("b", "lastPass"), txt("span", "", ": " + lk.d.passMeta)]));
    const kids = [main];
    if (caseLake && caseLake !== lk) {
      const go = el("button", "lwx-other");
      go.type = "button";
      go.append(lbl("span", "otherCase", "k"), txt("b", "", `${D.case.id} · ${caseLake.key}`), txt("span", "", " →"));
      go.addEventListener("click", () => selectLake(caseLake.key));
      kids.push(el("div", "lwx-banner-bar", [go]));
    }
    lakeBanner.replaceChildren(...kids);
  };

  // 4c. map card
  const rankOf = {};
  (D.priorities || []).forEach(p => { const m = /S\d+/.exec(p.title); if (m) rankOf[m[0]] = p.rank; });
  const cardHead = (eyKey, titleKey, actKey, onAct) => {
    const h = el("div", "lwx-head");
    const tl = lbl("h2", titleKey, "lwx-h2");
    h.append(el("div", "", [lbl("div", eyKey, "eyebrow"), tl]));
    if (actKey) { const b = lbl("button", actKey, "lwx-link"); b.type = "button"; b.addEventListener("click", onAct); h.append(b); }
    return { h, tl };
  };
  const whereCard = el("section", "lwx-card lwx-where");
  const wh = cardHead("where", "whereT", "openMap", () => goTab("tab-map"));
  const mapBox = el("div", "lwx-mapbox");
  const legend = el("div", "lwx-legend");
  const prioCard = el("div", "lwx-prio");
  if (prioHead) prioCard.append(prioHead);
  prioCard.append(prio);
  prio.classList.add("lwx-prio-list");
  whereCard.append(wh.h, mapBox, legend, prioCard);

  const drawLegend = lk => {
    legend.replaceChildren();
    const item = (sw, key) => legend.append(el("span", "lwx-lg", [sw, lbl("span", key)]));
    const sq = c => { const s = el("i", "lwx-sw"); s.style.background = c; return s; };
    const lv = new Set(lk.zones.map(z => z.level));
    if (lv.has("red")) item(sq("rgba(200,50,43,.5)"), "lgRed");
    if (lv.has("amber")) item(sq("rgba(224,168,0,.55)"), "lgAmber");
    if (lv.has("green")) item(sq("rgba(46,139,87,.45)"), "lgGreen");
    if (lk.d.samples.length) { const n = el("i", "lwx-sw num"); n.textContent = "1"; item(n, "lgSample"); }
    if (lk.nodes.length) item(el("i", "lwx-sw buoy"), "lgBuoy");
    if (lk.d.pressures.length) item(el("i", "lwx-sw press"), "lgPress");
  };

  const inPoly = (pt, poly) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [yi, xi] = poly[i], [yj, xj] = poly[j];
      if (((yi > pt[0]) !== (yj > pt[0])) && (pt[1] < (xj - xi) * (pt[0] - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  };
  const zoneName = z => String(z.text || "").replace(/^[^\p{L}\p{N}]+/u, "").split(" · ")[0];
  const dist = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180)) * 111320;
  let mini = null, ov = null, miniBounds = null;
  const PAD = { paddingTopLeft: [20, 20], paddingBottomRight: [150, 20] };
  const drawMap = lk => {
    if (typeof L === "undefined") return;
    if (!mini) {
      mapBox.classList.add("lwx-leaflet");
      mini = L.map(mapBox, { scrollWheelZoom: false, zoomSnap: 0.25 });
      const esri = n => L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${n}/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 18, attribution: "Tiles &copy; Esri" });
      const base = L.layerGroup([esri("Canvas/World_Light_Gray_Base"), esri("Canvas/World_Light_Gray_Reference")]), sat = esri("World_Imagery");
      base.addTo(mini);
      L.control.layers({ [t("lMap")]: base, [t("lSat")]: sat }, null, { position: "bottomleft", collapsed: false }).addTo(mini);
      ov = L.layerGroup().addTo(mini);
    }
    ov.clearLayers();
    const d = lk.d, zones = d.zones || [], pts = [];
    const icon = html => L.divIcon({ className: "lwx-ic", html, iconSize: null });
    (d.zoneShapes || []).forEach(z => {
      const zl = zones.find(zn => inPoly(zn.coords, z.latlngs));
      const lv = (zl && zl.level) || "unknown", c = COL[lv] || COL.unknown;
      L.polygon(z.latlngs, { color: c.stroke, weight: lv === "red" ? 2 : 1.5, fillColor: c.fill, fillOpacity: lv === "red" ? 0.45 : 0.35 }).addTo(ov);
      pts.push(...z.latlngs);
    });
    (d.plumes || []).forEach(p => {
      const near = zones.slice().sort((a, b) => dist(a.coords, p.coords) - dist(b.coords, p.coords))[0];
      const lv = (near && dist(near.coords, p.coords) < (p.radius || 500) * 1.5 && near.level) || "unknown", c = COL[lv];
      L.circle(p.coords, { radius: p.radius || 500, color: c.stroke, weight: 1.5, fillColor: c.fill, fillOpacity: 0.35 }).addTo(ov);
      const r = (p.radius || 500) / 111320;
      pts.push([p.coords[0] - r, p.coords[1] - r / Math.cos(p.coords[0] * Math.PI / 180)], [p.coords[0] + r, p.coords[1] + r / Math.cos(p.coords[0] * Math.PI / 180)]);
    });
    if (lk.hasCase && zones[0]) {
      const cz = (d.zoneShapes || []).find(z => inPoly(zones[0].coords, z.latlngs));
      if (cz) L.polygon(cz.latlngs, { color: COL.red.stroke, weight: 4, dashArray: "10 6", fill: false, interactive: false }).addTo(ov);
    }
    (d.pressures || []).forEach(p => {
      L.polyline([p.from, p.to], { color: COL.red.stroke, weight: 3, dashArray: "7 5" }).addTo(ov);
      L.marker(p.from, { icon: icon(`<span class="lwx-ml-press">${esc(p.title)}</span>`), interactive: false }).addTo(ov);
      pts.push(p.from);
    });
    zones.forEach(z => {
      const c = COL[z.level] || COL.unknown;
      L.marker(z.coords, { icon: icon(`<span class="lwx-ml-zone" style="color:${c.text}">${SYM[z.level] || ""} ${esc(zoneName(z))}</span>`), interactive: false }).addTo(ov);
      pts.push(z.coords);
    });
    (d.buoys || []).forEach(b => {
      L.marker(b.coords, { icon: icon(`<span class="lwx-ml-buoy"></span><span class="lwx-ml-bid">${esc(b.id)}</span>`), title: `${b.id} · ${b.status || ""}` })
        .on("click", () => { pickNode(b.id); goTab("tab-buoy"); }).addTo(ov);
      pts.push(b.coords);
    });
    (d.samples || []).forEach((sp, i) => {
      const r = (lk.hasCase && rankOf[sp.id]) || i + 1;
      const first = lk.hasCase && r === 1;
      L.marker(sp.coords, { icon: icon(`<span class="lwx-ml-pin${first ? " first" : ""}"><b>${r}</b><em>${esc(sp.id)}</em></span>`), zIndexOffset: 1000, title: sp.note || sp.id }).addTo(ov);
      pts.push(sp.coords);
    });
    miniBounds = pts.length ? L.latLngBounds(pts) : null;
    refit(true);
  };
  const refit = now => {
    const go = () => {
      if (!mini || !mapBox.offsetWidth) return;
      mini.invalidateSize();
      if (miniBounds) mini.fitBounds(miniBounds, mapBox.offsetWidth < 560 ? { paddingTopLeft: [12, 12], paddingBottomRight: [Math.round(mapBox.offsetWidth * 0.12), 12] } : PAD); else if (current.d.center) mini.setView(current.d.center, current.d.zoom || 13);
    };
    now ? go() : setTimeout(go, 60);
  };
  document.querySelectorAll('[data-tab="tab-alert"], .role-chip').forEach(b => b.addEventListener("click", () => refit()));
  window.addEventListener("resize", () => refit());

  // 4d. right column for the case lake: trend + evidence
  const trendSvg = () => {
    const C = D.chart;
    if (!C || !C.measured || !C.measured.length) return null;
    const W = 560, H = 230, X0 = 40, X1 = 545, Y0 = 16, Y1 = 196;
    const t0 = Date.parse(C.start), t1 = Date.parse(C.end);
    const day = s => (s.length === 10 ? s + "T12:00:00Z" : s);
    const vals = C.measured.map(p => p.v).concat((C.forecast || []).map(p => p.hi), (C.band || []).map(b => b.hi));
    const top = Math.ceil(Math.max(...vals) / 20) * 20;
    const x = s => X0 + (X1 - X0) * (Date.parse(day(s)) - t0) / (t1 - t0);
    const y = v => Y1 - (Y1 - Y0) * v / top;
    const f = n => n.toFixed(1);
    const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, class: "lwx-trend-svg", role: "img", "aria-label": t("trendT") });
    for (let i = 0; i <= 2; i++) {
      const v = top * i / 2, yy = y(v);
      svg.append(S("line", { x1: X0, x2: X1, y1: f(yy), y2: f(yy), stroke: "#DDE2E7", "stroke-width": 1 }));
      svg.append(S("text", { x: X0 - 8, y: f(yy + 4), "text-anchor": "end", class: "lwx-t-ax" }, String(Math.round(v))));
    }
    if (C.band && C.band.length) {
      const up = C.band.map(b => `${f(x(b.t))},${f(y(b.hi))}`), dn = C.band.slice().reverse().map(b => `${f(x(b.t))},${f(y(b.lo))}`);
      svg.append(S("polygon", { points: up.concat(dn).join(" "), fill: "rgba(46,139,87,0.18)" }));
    }
    const xn = x(C.as_of);
    svg.append(S("line", { x1: f(xn), x2: f(xn), y1: Y0, y2: Y1, stroke: "#7B8794", "stroke-width": 1, "stroke-dasharray": "3 3" }));
    if (C.forecast && C.forecast.length) {
      const fc = C.forecast;
      svg.append(S("polygon", { points: fc.map(p => `${f(x(p.t))},${f(y(p.hi))}`).concat(fc.slice().reverse().map(p => `${f(x(p.t))},${f(y(p.lo))}`)).join(" "), fill: "rgba(11,87,164,0.14)" }));
      svg.append(S("polyline", { points: fc.map(p => `${f(x(p.t))},${f(y(p.v))}`).join(" "), fill: "none", stroke: "#0B57A4", "stroke-width": 2.5, "stroke-dasharray": "6 4" }));
    }
    svg.append(S("polyline", { points: C.measured.map(p => `${f(x(p.t))},${f(y(p.v))}`).join(" "), fill: "none", stroke: "#1C232B", "stroke-width": 2.5, "stroke-linejoin": "round" }));
    const last = C.measured[C.measured.length - 1];
    svg.append(S("circle", { cx: f(x(last.t)), cy: f(y(last.v)), r: 7, fill: "#C8322B", stroke: "#FFFFFF", "stroke-width": 2 }));
    svg.append(S("text", { x: f(x(last.t) - 10), y: f(y(last.v) + 4), "text-anchor": "end", class: "lwx-t-val" }, `${last.v}`));
    Object.entries(C.labels || {}).forEach(([ts, label]) => {
      svg.append(S("text", { x: f(Math.min(Math.max(x(ts), X0 + 18), X1 - 18)), y: H - 8, "text-anchor": "middle", class: ts === C.as_of ? "lwx-t-ax now" : "lwx-t-ax" }, label));
    });
    return svg;
  };
  const trendCard = el("section", "lwx-card lwx-trend");
  trendCard.append(cardHead("trend", "trendT", "openChart", () => goTab("tab-forecast")).h);
  const tsvg = trendSvg();
  if (tsvg) {
    const C = D.chart, last = C.measured[C.measured.length - 1];
    const b = (C.band || []).find(x => x.t === C.as_of.slice(0, 10)) || (C.band || [])[C.band.length - 1];
    const kpis = el("div", "lwx-kpis");
    const kpi = (val, unit, key, cls) => { const k = el("div", "lwx-kpi " + (cls || "")); const v = el("div", "v"); v.textContent = val; v.append(txt("span", "u", unit)); k.append(v, lbl("div", key, "k")); kpis.append(k); };
    kpi(String(last.v), " µg/L", "now", "bad");
    if (b) kpi(`${Math.round(b.lo)}–${Math.round(b.hi)}`, " µg/L", "usual");
    const fc = (C.forecast || [])[C.forecast.length - 1];
    if (fc) kpi(String(fc.v), " µg/L", "forecast", "warn");
    trendCard.append(kpis, el("div", "lwx-trendbox", [tsvg]));
  }
  const evCard = el("section", "lwx-card lwx-ev");
  if (evHead) evCard.append(evHead);
  if (evGrid) { evGrid.classList.add("lwx-ev-list"); evCard.append(evGrid); }

  // 4e. right column for any other lake: zone status table
  const zoneCard = el("section", "lwx-card lwx-zones");
  const drawZones = lk => {
    const rows = lk.zones.slice().sort((a, b) => RANK[b.level] - RANK[a.level]);
    const tbl = el("table", "lwx-table");
    rows.forEach(z => {
      const name = zoneName(z);
      const tr = el("tr", "", [
        el("td", "lwx-td-lv", [txt("span", `lwx-st lv-${z.level}`, SYM[z.level] || "○")]),
        el("td", "", [txt("b", "", name), txt("div", "lwx-muted", z.detail || "")])
      ]);
      tbl.append(tr);
    });
    zoneCard.replaceChildren(cardHead("zonesH", "zonesT").h, rows.length ? tbl : lbl("p", "noData", "lwx-muted"));
  };

  // 4f. lower row (case only)
  const lifeCard = el("section", "lwx-card lwx-life");
  if (life) lifeCard.append(life);
  const pubWrap = el("section", "lwx-card lwx-pub");
  if (pubCard) pubWrap.append(lbl("div", "publicH", "eyebrow"), pubCard);

  // 4g. assemble once, show what fits the selected lake
  const rightCase = el("div", "lwx-col", [trendCard, evCard]);
  const rightLake = el("div", "lwx-col", [zoneCard]);
  const lower = el("div", "lwx-row lwx-row-3", [lifeCard, pubWrap]);
  const root = el("div", "lwx");
  root.append(caseBanner, lakeBanner, el("div", "lwx-row lwx-row-2", [whereCard, rightCase, rightLake]), lower);
  hero.classList.add("lwx-old"); side.classList.add("lwx-old");
  tab.append(root);
  tab.dataset.lwx = "1";
  document.documentElement.classList.add("lwx-on");

  const caseTabBadge = document.querySelector('.nav-tab [data-lw="tabCase"]');
  const drawOverview = lk => {
    const c = lk.hasCase;
    caseBanner.hidden = !c; rightCase.hidden = !c; prioCard.hidden = !c; lower.hidden = !c;
    lakeBanner.hidden = c; rightLake.hidden = c;
    wh.tl.textContent = t(c ? "whereT" : "whereG");
    i18nNodes.forEach(p => { if (p[0] === wh.tl) p[1] = c ? "whereT" : "whereG"; });
    if (!c) { drawLakeBanner(lk); drawZones(lk); }
    if (caseTabBadge) caseTabBadge.hidden = !c && !caseLake;
    drawLegend(lk);
    drawMap(lk);
    tab.scrollTop = 0;
  };
  listeners.push(drawOverview);
  rerender.push(() => drawOverview(current));

  // ---------- 5. Sensors tab: every node of the selected lake ----------
  const buoyTab = document.getElementById("tab-buoy");
  let pickNode = () => {};
  if (buoyTab && buoyTab.children.length >= 2) {
    const livePanels = [...buoyTab.children];
    const bar = el("section", "lwx-card lwx-nodebar");
    const detail = el("section", "lwx-card lwx-node-detail");
    buoyTab.prepend(bar);
    buoyTab.append(detail);
    buoyTab.classList.add("lwx-sensors");
    const liveId = (() => { const m = /PN-\d+/.exec((buoyTab.textContent || "")); return m ? m[0] : null; })();
    let nodeId = null;
    const metrics = s => String(s || "").split(" · ").map(part => {
      const m = /^(.*?)\s+(-?[\d.,]+)\s*(.*)$/.exec(part.trim());
      return m ? { k: m[1], v: m[2], u: m[3] } : { k: part, v: "", u: "" };
    });
    const drawDetail = (lk, b) => {
      const head = el("div", "lwx-head", [el("div", "", [txt("div", "eyebrow", `${lk.key} · ${b.status || ""}`), txt("h2", "lwx-h2", b.id)])]);
      const tiles = el("div", "lwx-tiles");
      metrics(b.metrics).forEach(m => tiles.append(el("div", "lwx-tile", [txt("div", "k", m.k), el("div", "v", [document.createTextNode(m.v), txt("span", "u", m.u ? " " + m.u : "")])])));
      detail.replaceChildren(head, lbl("div", "nodeLatest", "eyebrow"), tiles, lbl("p", "nodeNote", "lwx-muted lwx-note"));
    };
    const draw = lk => {
      const nodes = lk.nodes;
      if (!nodes.find(b => b.id === nodeId)) nodeId = (nodes.find(b => b.id === liveId) || nodes.find(b => b.highlight) || nodes[0] || {}).id || null;
      const list = el("div", "lwx-nodes");
      nodes.forEach(b => {
        const btn = el("button", "lwx-node" + (b.id === nodeId ? " on" : ""));
        btn.type = "button";
        btn.append(txt("b", "", b.id), txt("span", "lwx-muted", b.status || ""));
        if (b.id === liveId) btn.append(lbl("span", "liveFeed", "lwx-live"));
        btn.addEventListener("click", () => { nodeId = b.id; draw(current); });
        list.append(btn);
      });
      bar.replaceChildren(el("div", "lwx-nodebar-h", [lbl("span", "nodesH", "eyebrow"), txt("span", "lwx-muted", `${lk.key} · ${t("nodes")}: ${nodes.length}`)]),
        nodes.length ? list : lbl("p", "noNodes", "lwx-muted"));
      const node = nodes.find(b => b.id === nodeId);
      const showLive = node && node.id === liveId;
      livePanels.forEach(p => { p.hidden = !showLive; });
      detail.hidden = showLive || !node;
      if (node && !showLive) drawDetail(lk, node);
    };
    pickNode = id => { nodeId = id; draw(current); };
    listeners.push(draw);
    rerender.push(() => draw(current));
  }

  // ---------- 6. Network grid (Forecast tab) ----------
  const oldCard = [...document.querySelectorAll("#tab-forecast .text-2xl.font-bold")].map(n => n.closest(".rounded-2xl")).find(Boolean);
  const grid = oldCard && oldCard.parentElement;
  if (grid) {
    const netCard = grid.closest(".dark-card");
    const h2 = netCard && [...netCard.querySelectorAll("h2")].find(h => /ProCleanLakes|6/.test(h.textContent));
    const ey = h2 && h2.previousElementSibling;
    const count = txt("span", "lwx-count", "");
    if (h2) { h2.replaceChildren(lbl("span", "netT"), count); }
    if (ey && ey.classList.contains("eyebrow")) ey.replaceWith(lbl("div", "netH", "eyebrow"));
    const q = el("input", "lwx-net-q"); q.type = "search";
    grid.className = "lwx-net";
    grid.before(q);
    const draw = () => {
      const f = norm(q.value || "");
      q.placeholder = t("search");
      q.hidden = LAKES.length <= 6;
      count.textContent = ` · ${LAKES.length}`;
      grid.replaceChildren();
      LAKES.slice().sort(order).filter(l => !f || l.id.includes(f) || norm(l.country).includes(f)).forEach(l => {
        const card = el("button", "lwx-lakecard" + (l === current ? " on" : ""));
        card.type = "button";
        const strip = el("div", "lwx-strip");
        l.zones.forEach(z => { const s = el("i"); s.style.background = (COL[z.level] || COL.unknown).fill; strip.append(s); });
        card.append(
          el("div", "lwx-lc-h", [txt("b", "", l.key), txt("span", "lwx-ls-c", l.country)]),
          txt("div", `lwx-st lv-${l.worst}`, `${SYM[l.worst]} ${(l.hasCase && D.case ? D.case.id + " · " : "")}${statusText(l)}`),
          txt("div", "lwx-muted lwx-lc-m", `${t("zones")}: ${l.zones.length} · ${t("nodes")}: ${l.nodes.length}`),
          strip);
        card.addEventListener("click", () => { selectLake(l.key); goTab("tab-map"); });
        grid.append(card);
      });
    };
    q.addEventListener("input", draw);
    listeners.push(draw);
    rerender.push(draw);
    draw();
  }

  // the full map (Map & zones tab) cannot fit a lake while its tab is hidden: fit it when the tab opens
  const fitFullMap = () => [120, 450].forEach(ms => setTimeout(() => {
    try {
      if (typeof leafletMap === "undefined" || !leafletMap || !leafletMap.getContainer().offsetWidth) return;
      leafletMap.invalidateSize();
      if (typeof fitLake === "function") fitLake(LAKES_DATA[current.key], false);
    } catch (e) { /* keep the map as it is */ }
  }, ms));
  document.querySelectorAll('[data-tab="tab-map"]').forEach(b => b.addEventListener("click", fitFullMap));

  // ---------- start ----------
  onLake(current.key);
  refit();
  document.addEventListener("lakewatch:lang", () => {
    for (let i = i18nNodes.length - 1; i >= 0; i--) if (!i18nNodes[i][0].isConnected) i18nNodes.splice(i, 1);
    i18nNodes.forEach(([e, k]) => { e.textContent = t(k); });
    rerender.forEach(f => f());
  });
})();
