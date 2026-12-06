// LakeNexus page frame — shared by the dashboard and every info page.
// Adds the official top bar (notice, language, text size, high contrast), the "Skip to main content" link,
// breadcrumbs on inner pages and the institutional footer. Visual rules live in lakewatch-tokens.css
// and the page stylesheets; this file only builds the shared structure.
(() => {
  if (document.documentElement.dataset.lwChrome) return;
  document.documentElement.dataset.lwChrome = "1";

  const LANGS = ["en", "ro", "el", "hr", "no", "cs"];
  const T = {
    notice: ["LakeNexus · lake water-quality early warning for public authorities · pilot service with demonstration data",
      "LakeNexus · avertizare timpurie privind calitatea apei lacurilor, pentru autorități publice · serviciu pilot cu date demonstrative",
      "LakeNexus · έγκαιρη προειδοποίηση για την ποιότητα νερού λιμνών για δημόσιες αρχές · πιλοτική υπηρεσία με δεδομένα επίδειξης",
      "LakeNexus · rano upozorenje o kakvoći vode jezera za javna tijela · pilot-usluga s demonstracijskim podacima",
      "LakeNexus · tidlig varsling av vannkvalitet i innsjøer for offentlige myndigheter · pilottjeneste med demonstrasjonsdata",
      "LakeNexus · včasné varování o kvalitě vody v jezerech pro veřejné orgány · pilotní služba s ukázkovými daty"],
    textSize: ["Text size", "Mărime text", "Μέγεθος κειμένου", "Veličina teksta", "Tekststørrelse", "Velikost textu"],
    contrast: ["High contrast", "Contrast ridicat", "Υψηλή αντίθεση", "Visoki kontrast", "Høy kontrast", "Vysoký kontrast"],
    skip: ["Skip to main content", "Salt la conținutul principal", "Μετάβαση στο κύριο περιεχόμενο", "Preskoči na glavni sadržaj", "Gå til hovedinnhold", "Přeskočit na hlavní obsah"],
    home: ["LakeNexus", "LakeNexus", "LakeNexus", "LakeNexus", "LakeNexus", "LakeNexus"],
    crumbs: ["Breadcrumb", "Navigare", "Διαδρομή", "Putanja", "Brødsmuler", "Drobečková navigace"],
    about: ["About LakeNexus", "Despre LakeNexus", "Σχετικά με το LakeNexus", "O LakeNexusu", "Om LakeNexus", "O LakeNexus"],
    aboutText: ["Early warning for lake water quality: satellite data, sensor buoys and field samples in one place, for the institutions that manage lakes.",
      "Avertizare timpurie pentru calitatea apei lacurilor: date satelitare, geamanduri cu senzori și probe de teren într-un singur loc, pentru instituțiile care gestionează lacurile.",
      "Έγκαιρη προειδοποίηση για την ποιότητα του νερού των λιμνών: δορυφορικά δεδομένα, σημαδούρες με αισθητήρες και δείγματα πεδίου σε ένα σημείο, για τους φορείς που διαχειρίζονται λίμνες.",
      "Rano upozorenje o kakvoći vode jezera: satelitski podaci, plutače sa senzorima i terenski uzorci na jednom mjestu, za institucije koje upravljaju jezerima.",
      "Tidlig varsling av vannkvalitet i innsjøer: satellittdata, sensorbøyer og feltprøver på ett sted, for institusjonene som forvalter innsjøer.",
      "Včasné varování o kvalitě vody v jezerech: družicová data, senzorové bóje a terénní vzorky na jednom místě, pro instituce, které jezera spravují."],
    contact: ["Contact", "Contact", "Επικοινωνία", "Kontakt", "Kontakt", "Kontakt"],
    operator: ["Operated by Recycllux · Bucharest, Romania", "Operat de Recycllux · București, România", "Λειτουργεί από τη Recycllux · Βουκουρέστι, Ρουμανία", "Upravlja Recycllux · Bukurešt, Rumunjska", "Drives av Recycllux · Bucuresti, Romania", "Provozuje Recycllux · Bukurešť, Rumunsko"],
    tbd: ["E-mail, telephone and working hours: to be added", "E-mail, telefon și program: urmează să fie completate", "E-mail, τηλέφωνο και ωράριο: θα προστεθούν", "E-pošta, telefon i radno vrijeme: bit će dodani", "E-post, telefon og åpningstider: kommer", "E-mail, telefon a úřední hodiny: budou doplněny"],
    pages: ["Information", "Informații", "Πληροφορίες", "Informacije", "Informasjon", "Informace"],
    legal: ["Legal", "Informații legale", "Νομικά", "Pravne informacije", "Juridisk", "Právní informace"],
    a11y: ["Accessibility statement", "Declarație de accesibilitate", "Δήλωση προσβασιμότητας", "Izjava o pristupačnosti", "Tilgjengelighetserklæring", "Prohlášení o přístupnosti"],
    dash: ["Dashboard", "Panou de control", "Πίνακας ελέγχου", "Nadzorna ploča", "Dashbord", "Přehled"],
    authority: ["Basin authority view", "Vederea autorității de bazin", "Προβολή αρχής λεκάνης", "Prikaz za tijelo sliva", "Visning for nedbørfeltmyndighet", "Pohled správy povodí"],
    wfd: ["Water Framework Directive", "Directiva-cadru privind apa", "Οδηγία-πλαίσιο για τα ύδατα", "Okvirna direktiva o vodama", "Vanndirektivet", "Rámcová směrnice o vodě"],
    cost: ["Costs per year", "Costuri pe an", "Κόστος ανά έτος", "Troškovi godišnje", "Kostnader per år", "Náklady za rok"],
    roadmap: ["Roadmap", "Plan de dezvoltare", "Οδικός χάρτης", "Plan razvoja", "Veikart", "Plán rozvoje"],
    newLake: ["Adding a lake", "Adăugarea unui lac", "Προσθήκη λίμνης", "Dodavanje jezera", "Legge til en innsjø", "Přidání jezera"],
    rights: ["Data: Copernicus Sentinel-2, ProCleanLakes field measurements; buoy data simulated.", "Date: Copernicus Sentinel-2, măsurători de teren ProCleanLakes; datele geamandurilor sunt simulate.", "Δεδομένα: Copernicus Sentinel-2, μετρήσεις πεδίου ProCleanLakes· τα δεδομένα σημαδούρων είναι προσομοιωμένα.", "Podaci: Copernicus Sentinel-2, terenska mjerenja ProCleanLakes; podaci plutača su simulirani.", "Data: Copernicus Sentinel-2, feltmålinger fra ProCleanLakes; bøyedata er simulert.", "Data: Copernicus Sentinel-2, terénní měření ProCleanLakes; data bójí jsou simulovaná."]
  };
  const lang = () => {
    const l = (window.LakeWatchLang ? window.LakeWatchLang() : (document.documentElement.lang || "en")).toLowerCase().slice(0, 2);
    return LANGS.includes(l) ? l : "en";
  };
  const tr = k => T[k][LANGS.indexOf(lang())] || T[k][0];
  const nodes = [];
  const el = (tag, attrs = {}, kids = []) => {
    const e = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => { if (k === "text") { nodes.push([e, v]); e.textContent = tr(v); } else e.setAttribute(k, v); });
    kids.forEach(k => k && e.append(k));
    return e;
  };
  const isDashboard = !!document.querySelector(".viewport-shell");
  const root = document.documentElement;

  // earlier versions offered text size and high contrast: clear any saved choice
  try { localStorage.removeItem("lw-size"); localStorage.removeItem("lw-hc"); } catch (e) { /* private mode */ }
  root.classList.remove("lw-hc"); root.style.fontSize = "";

  // ---------- skip link ----------
  let main = document.querySelector("main") || document.getElementById("main");
  if (main && !main.id) main.id = "main";
  if (!document.querySelector(".skip-link")) {
    const s = el("a", { class: "skip-link", href: "#main", text: "skip" });
    document.body.prepend(s);
  }

  // ---------- top bar ----------
  const bar = el("div", { class: "gov-topbar", role: "region", "aria-label": "Site options" });
  const inner = el("div", { class: "gov-container gov-topbar-in" });
  const notice = el("p", { class: "gov-notice", text: "notice" });
  const tools = el("div", { class: "gov-tools" });
  const langSlot = el("div", { class: "gov-lang" });
  tools.append(langSlot);
  inner.append(notice, tools);
  bar.append(inner);
  const skip = document.querySelector(".skip-link");
  (skip ? skip.after(bar) : document.body.prepend(bar));

  // move the existing language control into the top bar
  const moveLang = () => {
    const dash = document.getElementById("langDropdown");
    if (dash) { langSlot.append(dash); return true; }
    // the language select is the one offering EN / RO …, not the lake or month pickers
    const infoSel = [...document.querySelectorAll("#bar select")].find(s => [...s.options].some(o => /^(en|ro|el|hr|no|cs)$/i.test(o.value) || /^EN\b/.test(o.textContent.trim())));
    if (infoSel) {
      if (!infoSel.id) infoSel.id = "lw-lang";
      let lab = infoSel.closest("label");
      if (!lab) { let e = infoSel.previousElementSibling; while (e && e.tagName !== "LABEL") e = e.previousElementSibling; lab = e; }
      if (lab && !lab.contains(infoSel)) { lab.htmlFor = infoSel.id; langSlot.append(lab); }
      langSlot.append(lab && lab.contains(infoSel) ? lab : infoSel);
      return true;
    }
    return false;
  };
  if (!moveLang()) { const mo = new MutationObserver(() => { if (moveLang()) mo.disconnect(); }); mo.observe(document.body, { childList: true, subtree: true }); setTimeout(() => mo.disconnect(), 5000); }

  // ---------- inner pages: site header, navigation band and breadcrumbs ----------
  const page = document.body.dataset.page || (location.pathname.split("/").pop() || "").replace(".html", "");
  if (!isDashboard) {
    const header = el("header", { class: "gov-header" }, [
      el("div", { class: "gov-container gov-header-in" }, [
        (() => {
          const a = el("a", { class: "gov-brand", href: "index.html" });
          const logo = el("img", { src: "assets/lakenexus-logo.png", alt: "LakeNexus", width: "167", height: "40", class: "gov-logo" });
          const name = el("span", { class: "gov-brand-name" });
          name.append(el("b"), el("span"));
          name.firstChild.textContent = "PelaNode";
          name.lastChild.textContent = "";
          nodes.push([name.lastChild, "notice", s => s.split(" · ")[1] || ""]);
          name.lastChild.textContent = (tr("notice").split(" · ")[1] || "");
          a.append(logo, name);
          return a;
        })()
      ])
    ]);
    bar.after(header);
    const nav = document.getElementById("bar");
    if (nav) {
      nav.setAttribute("role", "navigation");
      nav.setAttribute("aria-label", "Main");
      nav.classList.add("gov-nav");
      header.after(nav);
      const here = (location.pathname.split("/").pop() || "index.html");
      nav.querySelectorAll("a[href]").forEach(a => { if (a.getAttribute("href") === here) a.setAttribute("aria-current", "page"); });
    }
    const h1 = document.querySelector("main h1, .page h1, h1");
    const target = (h1 && (h1.closest("main") || h1.parentElement)) || main;
    const drawCrumbs = () => {
      const h = document.querySelector("main h1, .page h1, h1");
      if (!h || !target) return false;
      let bc = document.querySelector(".gov-breadcrumb");
      if (!bc) {
        bc = el("nav", { class: "gov-breadcrumb" });
        nodes.push([bc, "crumbs", s => null]);
        target.prepend(bc);
      }
      bc.setAttribute("aria-label", tr("crumbs"));
      const ol = el("ol");
      const home = el("li", {}, [el("a", { href: "index.html" })]);
      home.firstChild.textContent = tr("home");
      const cur = el("li", { "aria-current": "page" });
      cur.textContent = h.textContent.trim();
      ol.append(home, cur);
      bc.replaceChildren(ol);
      return true;
    };
    if (!drawCrumbs()) { const mo = new MutationObserver(() => { if (drawCrumbs()) mo.disconnect(); }); mo.observe(document.body, { childList: true, subtree: true }); setTimeout(() => mo.disconnect(), 5000); }
    document.addEventListener("lakewatch:lang", () => setTimeout(drawCrumbs, 0));
    new MutationObserver(() => { const h = document.querySelector("main h1, .page h1, h1"); const c = document.querySelector(".gov-breadcrumb li[aria-current]"); if (h && c && c.textContent !== h.textContent.trim()) c.textContent = h.textContent.trim(); })
      .observe(document.body, { subtree: true, characterData: true, childList: true });
  }

  // ---------- footer ----------
  const link = (href, key) => { const a = el("a", { href, text: key }); return el("li", {}, [a]); };
  const footer = el("footer", { class: "gov-footer" }, [
    el("div", { class: "gov-container gov-footer-in" }, [
      el("div", { class: "gov-fcol" }, [el("h2", { text: "about" }), el("p", { text: "aboutText" })]),
      el("div", { class: "gov-fcol" }, [el("h2", { text: "contact" }), el("p", { text: "operator" }), el("p", { class: "gov-tbd", text: "tbd" })]),
      el("div", { class: "gov-fcol" }, [el("h2", { text: "pages" }), el("ul", {}, [link("index.html", "dash"), link("authority.html", "authority"), link("wfd.html", "wfd"), link("cost.html", "cost"), link("roadmap.html", "roadmap"), link("new-lake.html", "newLake")])]),
      el("div", { class: "gov-fcol" }, [el("h2", { text: "legal" }), el("ul", {}, [link("accessibility.html", "a11y")])])
    ]),
    el("div", { class: "gov-container gov-footer-base" }, [el("p", { text: "rights" })])
  ]);
  footer.setAttribute("role", "contentinfo");
  // the dashboard already has a <footer> (status strip) inside its layout; the site footer goes after the page
  document.body.append(footer);
  const script = document.querySelector('script[src$="lakewatch-chrome.js"]');
  if (script && script.parentElement === document.body) document.body.append(script);

  // ---------- language changes ----------
  const relabel = () => {
    nodes.forEach(([e, k, f]) => { if (f) { const v = f(tr(k)); if (v != null) e.textContent = v; } else e.textContent = tr(k); });
  };
  document.addEventListener("lakewatch:lang", relabel);
  // info pages switch language through their <select>: follow it
  document.addEventListener("change", e => { if (e.target && e.target.matches && e.target.matches(".gov-lang select")) setTimeout(() => { document.documentElement.lang = e.target.value.toLowerCase(); relabel(); }, 0); });
  relabel();
})();
