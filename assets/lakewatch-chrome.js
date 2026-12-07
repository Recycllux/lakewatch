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
    tagline: ["Early anomaly detection", "Detectare timpurie a anomaliilor", "Έγκαιρη ανίχνευση ανωμαλιών", "Rano otkrivanje anomalija", "Tidlig avviksdeteksjon", "Včasná detekce anomálií"],
    langPick: ["Select language", "Alege limba", "Επιλογή γλώσσας", "Odaberi jezik", "Velg språk", "Vyberte jazyk"],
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

  // ---------- language menu with flags (same control as the dashboard's) ----------
  const FLAGS = {
    en: '<rect width="30" height="20" fill="#012169"/><path d="M0,0 L30,20 M30,0 L0,20" stroke="#ffffff" stroke-width="3.2"/><path d="M15,0 V20 M0,10 H30" stroke="#ffffff" stroke-width="5.5"/><path d="M15,0 V20 M0,10 H30" stroke="#c8102e" stroke-width="3.2"/>',
    ro: '<rect width="10" height="20" x="0" fill="#002b7f"/><rect width="10" height="20" x="10" fill="#fcd116"/><rect width="10" height="20" x="20" fill="#ce1126"/>',
    el: '<rect width="30" height="20" fill="#0d5eaf"/><path d="M0,4 H30 M0,8 H30 M0,12 H30 M0,16 H30" stroke="#ffffff" stroke-width="2"/><rect width="11" height="11" fill="#0d5eaf"/><path d="M5.5,0 V11 M0,5.5 H11" stroke="#ffffff" stroke-width="2.2"/>',
    hr: '<rect width="30" height="6.7" y="0" fill="#ff0000"/><rect width="30" height="6.7" y="6.7" fill="#ffffff"/><rect width="30" height="6.6" y="13.4" fill="#171796"/><rect x="12" y="6" width="6" height="7" rx="1" fill="#ff0000" stroke="#ffffff" stroke-width="0.8"/>',
    no: '<rect width="30" height="20" fill="#ba0c2f"/><path d="M10,0 V20 M0,10 H30" stroke="#ffffff" stroke-width="4.5"/><path d="M10,0 V20 M0,10 H30" stroke="#00205b" stroke-width="2.5"/>',
    cs: '<rect width="30" height="10" y="0" fill="#ffffff"/><rect width="30" height="10" y="10" fill="#d7141a"/><polygon points="0,0 15,10 0,20" fill="#11457e"/>'
  };
  const NAMES = { en: "English", ro: "Română", el: "Ελληνικά", hr: "Hrvatski", no: "Norsk", cs: "Čeština" };
  const flag = c => `<svg class="gov-flag" viewBox="0 0 30 20" aria-hidden="true">${FLAGS[c]}</svg>`;
  function langMenu(sel) {
    const codeOf = o => (o.value || o.textContent).trim().slice(0, 2).toLowerCase();
    const wrap = el("div", { class: "gov-langdd" });
    const btn = el("button", { type: "button", class: "gov-lang-btn", "aria-haspopup": "listbox", "aria-expanded": "false" });
    const menu = el("div", { class: "gov-lang-menu", role: "listbox", hidden: "" });
    const opts = [...sel.options].filter(o => FLAGS[codeOf(o)]);
    const paint = () => {
      const c = codeOf(sel.options[sel.selectedIndex] || opts[0]);
      btn.innerHTML = `${flag(c)}<span>${c.toUpperCase()}</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`;
      btn.setAttribute("aria-label", tr("langPick") + ": " + NAMES[c]);
      menu.setAttribute("aria-label", tr("langPick"));
      menu.querySelectorAll(".gov-lang-opt").forEach(b => b.setAttribute("aria-selected", String(b.dataset.lang === c)));
    };
    const close = () => { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); };
    opts.forEach(o => {
      const c = codeOf(o);
      const b = el("button", { type: "button", class: "gov-lang-opt", role: "option", "data-lang": c, lang: c });
      b.innerHTML = `${flag(c)}<span>${c.toUpperCase()} · ${NAMES[c]}</span>`;
      b.addEventListener("click", () => {
        close();
        if (sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event("change", { bubbles: true })); }
        paint(); btn.focus();
      });
      menu.append(b);
    });
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const open = menu.hidden;
      menu.hidden = !open; btn.setAttribute("aria-expanded", String(open));
      if (open) (menu.querySelector('[aria-selected="true"]') || menu.firstChild).focus();
    });
    menu.addEventListener("keydown", e => {
      const items = [...menu.children], i = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      if (e.key === "Escape") { close(); btn.focus(); }
    });
    document.addEventListener("click", e => { if (!wrap.contains(e.target)) close(); });
    sel.addEventListener("change", () => setTimeout(paint, 0));
    document.addEventListener("lakewatch:lang", () => setTimeout(paint, 0));
    wrap.append(btn, menu);
    paint();
    return wrap;
  }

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
      // the page keeps its own <select> (its scripts listen to it), hidden; the visible control is the dashboard's flag menu
      const keep = el("div", { class: "gov-lang-src", hidden: "" });
      if (lab && !lab.contains(infoSel)) keep.append(lab);
      keep.append(lab && lab.contains(infoSel) ? lab : infoSel);
      langSlot.append(keep, langMenu(infoSel));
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
          const logo = el("img", { src: "assets/lakenexus-logo.png", alt: "LakeNexus", width: "144", height: "34", class: "gov-logo", translate: "no" });
          a.append(logo, el("span", { class: "gov-tagline", text: "tagline" }));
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
