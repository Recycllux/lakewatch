// roadmap.html ("The road after the hackathon"), wfd.html ("LakeWatch and the Water Framework Directive") and
// authority.html ("Basin authority view": every lake by Apele Române basin authority, cases per institution, example owners).
// Structure, dates and sources come from pipeline/lakewatch_data/roadmap.py through data/bundle.js (D.roadmap);
// money from the cost page's prices (D.costs); texts are rm_* / wf_* in ui_text.py.
(function () {
  "use strict";
  const D = window.LAKEWATCH_DATA || {};
  const U = D.ui || {};
  const R = D.roadmap;
  const main = document.getElementById("main");
  const page = document.body.dataset.page;
  if (!main || !R) return;
  const LANGS = ["en", "ro", "el", "hr", "no", "cs"];
  const LOC = { en: "en-GB", ro: "ro-RO", el: "el-GR", hr: "hr-HR", no: "nb-NO", cs: "cs-CZ" };
  const q = new URLSearchParams(location.search);
  let saved = null;
  try { saved = (localStorage.getItem("lakewatch-lang") || "").toLowerCase(); } catch (e) {}
  let lang = (q.get("lang") || saved || "en").toLowerCase();
  if (!LANGS.includes(lang)) lang = "en";
  const pick = v => (v && typeof v === "object" ? v[lang] : v == null ? "" : String(v));
  const t = (key, vals = {}) => ((U[key] || {})[lang] || (U[key] || {}).en || key).replace(/\{(\w+)\}/g, (_, k) => pick(vals[k]));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const eur = x => Math.round(x).toLocaleString(LOC[lang], { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const int = x => Math.round(x).toLocaleString(LOC[lang]);

  // numbered sources: every [n] in the page points at the list at the bottom
  let used = [];
  const cite = id => {
    if (!id || !R.sources[id]) return null;
    if (!used.includes(id)) used.push(id);
    const n = used.indexOf(id) + 1;
    const s = R.sources[id];
    const a = el(s.url ? "a" : "span", "tag s", `${t("rm_source")} ${n}`);
    if (s.url) { a.href = s.url; a.target = "_blank"; a.rel = "noopener"; a.title = s.label; }
    else { a.className = "tag m"; a.title = s.label; }
    return a;
  };
  const sourceList = () => {
    const box = el("div");
    box.append(el("h2", "", t("rm_sources")));
    const ol = el("ol", "src");
    used.forEach(id => {
      const s = R.sources[id];
      const li = el("li");
      if (s.url) { const a = el("a", "", s.label); a.href = s.url; a.target = "_blank"; a.rel = "noopener"; li.append(a); }
      else li.append(id === "annex" ? "PelaNode LakeWatch: " + t("rm_src_annex") : id === "concept" ? "PelaNode: " + t("rm_src_concept") : s.label);
      ol.append(li);
    });
    box.append(ol);
    return box;
  };

  // clear Sentinel-2 passes over Brateș, counted as "Ask the lake" counts them
  const clearPasses = () => {
    const tl = D.timeline;
    if (!tl) return 0;
    return tl.days.filter((d, i) => tl.pass[i] === d && tl.levels[i].split("").some(c => c !== "u")).length;
  };

  function roadmap() {
    const P = R.pilot;
    main.append(el("div", "eye", t("rm_eye")), el("h1", "", t("rm_title")), el("p", "lead", t("rm_lead")));
    // phases
    main.append(el("h2", "", t("rm_phases")));
    const cards = el("div", "cards");
    R.phases.forEach(([id, src]) => {
      const c = el("div", "card");
      const h = el("h3", "", t(`rm_${id}_t`));
      c.append(h, el("p", "", t(`rm_${id}_d`)));
      const s = cite(src); if (s) { const p = el("p"); p.append(s); c.append(p); }
      cards.append(c);
    });
    main.append(cards);
    // timeline
    main.append(el("h2", "", t("rm_timeline")));
    const tl = el("ul", "tl");
    R.timeline.forEach(([when, id, src], k) => {
      const li = el("li", k === 0 ? "done" : "");
      li.append(el("b", "", t("rm_when_" + when)), document.createTextNode(" " + t("rm_" + id)));
      if (k > 0) li.append(el("span", "tag t", t("rm_target")));
      const s = cite(src); if (s) li.append(s);
      tl.append(li);
    });
    main.append(tl);
    // cloud
    main.append(el("h2", "", t("rm_cloud")));
    const cb = el("div", "box");
    const p1 = el("p", "", t("rm_cloud_now", { pages: eur(P.pages_month) }));
    const p2 = el("p", "", t("rm_cloud_next", { month: eur(P.cloud_month), year: eur(P.cloud_year) }));
    const cl = el("a", "", t("co_link") + " →"); cl.href = `cost.html?lang=${lang}`;
    cb.append(p1, p2, el("p", "note", t("rm_cloud_why")));
    main.append(cb);
    // money
    main.append(el("h2", "", t("rm_money")));
    const money = el("div", "money");
    const m1 = el("div", "box"); m1.append(el("b", "n", eur(P.first_year)), el("p", "", t("rm_m1", { first: eur(P.first_year), hw: eur(P.hardware), run: eur(P.run) })));
    const m2 = el("div", "box"); m2.append(el("b", "n", eur(P.six_total)), el("p", "", t("rm_m2", { six: eur(P.six_total), per: eur(P.six_per_lake) })));
    money.append(m1, m2);
    main.append(money);
    const mn = el("p", "note"); mn.append(t("rm_m3") + " ", cl); main.append(mn);
    // partners
    main.append(el("h2", "", t("rm_partners")));
    const ul = el("ul", "list");
    R.partners.forEach(([id, src]) => { const li = el("li", "", t("rm_" + id)); li.append(el("span", "tag t", t("rm_target"))); const s = cite(src); if (s) li.append(s); ul.append(li); });
    main.append(ul);
    // funding
    main.append(el("h2", "", t("rm_funding")));
    const fl = el("ul", "list");
    R.funding.forEach(([id, src]) => { const li = el("li", "", t("rm_" + id)); const s = cite(src); if (s) li.append(s); fl.append(li); });
    main.append(fl, el("p", "note", t("rm_note")), sourceList());
  }

  function wfd() {
    const passes = clearPasses();
    main.append(el("div", "eye", t("wf_eye")), el("h1", "", t("wf_title")), el("p", "lead", t("wf_lead")));
    const w = el("div", "tblw"); w.style.marginTop = "18px";
    const tb = el("table");
    const hr = el("tr"); ["wf_c_el", "wf_c_ro", "wf_c_lw", "wf_c_fit"].forEach(k => hr.append(el("th", "", t(k)))); tb.append(hr);
    R.wfd_rows.forEach(([id, fit, srcs]) => {
      const tr = el("tr"); tr.dataset.row = id;
      const a = el("td", "", t(`wf_${id}_el`));
      const b = el("td", "", t(`wf_${id}_ro`)); srcs.forEach(s => { const c = cite(s); if (c) b.append(" ", c); });
      const c = el("td", "", t(`wf_${id}_lw`, { passes: int(passes) }));
      const f = el("td", "fit"); f.append(el("span", fit, t("wf_fit_" + fit)));
      tr.append(a, b, c, f); tb.append(tr);
    });
    w.append(tb); main.append(w);
    const sec = (title, text, src) => {
      main.append(el("h2", "", t(title)));
      const b = el("div", "box"); const p = el("p", "", text); (src || []).forEach(s => { const c = cite(s); if (c) p.append(" ", c); }); b.append(p); main.append(b);
    };
    sec("wf_freq_t", t("wf_freq", { phyto: int(R.wfd_min_freq.phytoplankton), phys: int(R.wfd_min_freq.physico_chemical), passes: int(passes) }), ["wfd"]);
    sec("wf_bath_t", t("wf_bath"), ["bathing"]);
    sec("wf_report_t", t("wf_report"), ["ro_class", "wfd_eurlex"]);
    main.append(sourceList());
  }

  // basin authority view: every lake, grouped by Apele Române basin authority; cases per institution (example owners)
  let basin = "";
  const LEVEL = { g: "GREEN", y: "AMBER", r: "RED", green: "GREEN", yellow: "AMBER", red: "RED" };
  const lastPass = tl => {
    if (!tl) return null;
    let out = null;
    tl.days.forEach((d, i) => { const l = tl.levels[i]; if (tl.pass[i] === d && l.split("").some(c => c !== "u")) out = { day: d, level: l.includes("r") ? "r" : l.includes("y") ? "y" : "g" }; });
    return out;
  };
  const dateOf = iso => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return `${d} ${U.months[lang][m - 1]} ${y}`; };
  const median = xs => { if (!xs.length) return null; const a = [...xs].sort((p, q) => p - q); const k = a.length >> 1; return a.length % 2 ? a[k] : (a[k - 1] + a[k]) / 2; };
  const days1 = x => (Math.round(x * 10) / 10).toLocaleString(LOC[lang], { maximumFractionDigits: 1 });
  function authority() {
    const A = R.authority;
    const SN = (window.LW_ONBOARDED || {}).snagov;
    let life = {};
    try { life = JSON.parse(localStorage.getItem("lakewatch-lifecycle") || "{}"); } catch (e) {}
    const trig = {}; ((D.impact || {}).episodes || []).forEach(e => { trig[e.id] = e.trigger; });
    const cases = (D.cases || []).map(c => {
      const lake = c.zone_id.split("-")[0];
      const L = (life[c.id] || {}).close;
      const closed = c.closed_at || (L && L.at) || null;
      const outcome = c.closed_at ? null : L ? L.outcome : null;
      const d = closed ? (Date.parse(closed) - Date.parse(c.opened_at)) / 864e5 : null;
      return { id: c.id, lake, zone: c.zone_id.split("-")[1].toUpperCase(), level: c.level, opened: c.opened_at, closed, outcome, days: d,
               by: trig[c.id] === "buoy" ? "buoy" : "sat", owner: A.owner[c.level] || "manager" };
    });
    const lakes = A.lakes.map(L => {
      let passes = null, last = null;
      if (L.id === "brates") { passes = clearPasses(); last = lastPass(D.timeline); }
      else if (L.id === "zaghen" && D.lakes && D.lakes.zaghen) { const z = D.lakes.zaghen; last = lastPass(z.timeline); passes = z.clear_days; }
      else if (L.id === "snagov" && SN) { passes = SN.summary.clear_passes; last = { day: SN.summary.last_day, level: SN.summary.last_level }; }
      return Object.assign({}, L, { passes, last, cases: cases.filter(c => c.lake === L.id) });
    });
    const shown = lakes.filter(L => !basin || L.aba === basin);
    const sc = shown.flatMap(L => L.cases);

    main.append(el("div", "eye", t("au_eye")), el("h1", "", t("au_title")), el("p", "lead", t("au_lead")));
    // basin filter, one row above everything it filters
    const fl = el("label", "filt"); const sel = el("select"); sel.id = "auBasin";
    const o0 = el("option", "", t("au_all")); o0.value = ""; sel.append(o0);
    [...new Set(lakes.map(L => L.aba))].forEach(b => { const o = el("option", "", b); o.value = b; o.selected = b === basin; sel.append(o); });
    sel.addEventListener("change", () => { basin = sel.value; render(); });
    fl.append(t("au_basin") + " ", sel); main.append(fl);
    // headline numbers
    const kp = el("div", "kpis");
    const med = median(sc.filter(c => c.days != null).map(c => c.days));
    [["au_k_lakes", int(shown.length)], ["au_k_open", int(sc.filter(c => !c.closed).length)],
     ["au_k_closed", int(sc.filter(c => c.closed).length)], ["au_k_median", med == null ? "—" : days1(med)]].forEach(([k, v]) => {
      const b = el("div", "box"); b.dataset.k = k; b.append(el("b", "n", v), el("span", "", t(k))); kp.append(b);
    });
    main.append(kp);
    // lakes
    main.append(el("h2", "", t("au_lakes")));
    const w = el("div", "tblw"); const tb = el("table"); tb.id = "auLakes";
    const hr = el("tr"); ["au_c_lake", "au_c_aba", "au_c_setup", "au_c_passes", "au_c_last", "au_c_cases"].forEach(k => hr.append(el("th", "", t(k)))); tb.append(hr);
    shown.forEach(L => {
      const tr = el("tr"); tr.dataset.lake = L.id;
      const a = el("td", "", L.name); a.append(el("div", "sub", L.county));
      const b = el("td", "", L.aba); const s = cite(L.source); if (s) b.append(s);
      if (L.office) b.append(el("div", "sub", L.office));
      if (!L.confirmed) b.append(el("span", "tag t", t("au_confirm")));
      const lv = L.last ? el("span", "lv " + (LEVEL[L.last.level] || "").toLowerCase(), t(LEVEL[L.last.level] || "")) : null;
      const c = el("td", "", L.last ? dateOf(L.last.day) + " " : "—"); if (lv) c.append(lv);
      const op = L.cases.filter(x => !x.closed).length, cl = L.cases.length - op;
      tr.append(a, b, el("td", "", t("au_setup_" + L.setup)), el("td", "num", L.passes == null ? "—" : int(L.passes)), c,
                el("td", "num", L.cases.length ? `${int(op)} / ${int(cl)}` : t("au_none")));
      tb.append(tr);
    });
    w.append(tb); main.append(w, el("p", "note", t("au_basins_note")));
    // cases
    main.append(el("h2", "", t("au_cases")));
    if (!sc.length) main.append(el("p", "note", t("au_no_rows")));
    else {
      const w2 = el("div", "tblw"); const t2 = el("table"); t2.id = "auCases";
      const h2 = el("tr"); ["au_c_id", "au_c_lake", "au_c_opened", "au_c_by", "au_c_owner", "au_c_closed", "au_c_days"].forEach(k => h2.append(el("th", "", t(k)))); t2.append(h2);
      const byId = Object.fromEntries(lakes.map(L => [L.id, L]));
      [...sc].reverse().forEach(c => {
        const L = byId[c.lake];
        const tr = el("tr"); tr.dataset.case = c.id;
        const a = el("td", "", c.id + " "); a.append(el("span", "lv " + LEVEL[c.level].toLowerCase(), t(LEVEL[c.level])));
        const z = el("td", "", L.name); z.append(el("div", "sub", c.zone + " · " + pick(U["zone_" + c.zone])));
        const own = c.owner === "office" ? (L.office || t("au_confirm")) : t("au_i_manager").split(" (")[0];
        const cl = el("td", "", c.closed ? dateOf(c.closed) : t("au_still_open"));
        if (c.outcome) cl.append(el("div", "sub", t(c.outcome === "bloom" ? "au_bloom" : "au_false")));
        tr.append(a, z, el("td", "", dateOf(c.opened)), el("td", "", t(c.by === "buoy" ? "au_by_buoy" : "au_by_sat")), el("td", "", own), cl,
                  el("td", "num", c.days == null ? "—" : days1(c.days)));
        t2.append(tr);
      });
      w2.append(t2); main.append(w2);
      if (sc.some(c => c.id === (D.lifecycle || {}).case_id)) main.append(el("p", "note", t("au_a17")));
    }
    // per institution
    main.append(el("h2", "", t("au_inst")));
    const w3 = el("div", "tblw"); const t3 = el("table"); t3.id = "auInst";
    const h3 = el("tr"); ["au_c_inst", "au_c_iopened", "au_c_iowned", "au_c_iclosed", "au_c_iopen", "au_c_imed"].forEach(k => h3.append(el("th", "", t(k)))); t3.append(h3);
    const row = (name, opened, list, sub) => {
      const tr = el("tr"); const a = el("td", "", name); if (sub) a.append(el("div", "sub", sub));
      const m = list ? median(list.filter(c => c.days != null).map(c => c.days)) : null;
      tr.append(a, el("td", "num", opened == null ? "—" : int(opened)), el("td", "num", list ? int(list.length) : "—"),
                el("td", "num", list ? int(list.filter(c => c.closed).length) : "—"), el("td", "num", list ? int(list.filter(c => !c.closed).length) : "—"),
                el("td", "num", m == null ? "—" : days1(m)));
      t3.append(tr); return tr;
    };
    row(t("au_i_lw"), sc.length, null).dataset.inst = "lakewatch";
    shown.filter(L => L.cases.length).forEach(L => {
      if (L.office) row(t("au_i_office", { office: L.office }), 0, L.cases.filter(c => c.owner === "office"), L.name).dataset.inst = "office-" + L.id;
      row(t("au_i_manager"), 0, L.cases.filter(c => c.owner === "manager"), L.name).dataset.inst = "manager-" + L.id;
    });
    w3.append(t3); main.append(w3);
    const reds = sc.filter(c => c.level === "red").length;
    main.append(el("p", "", `${t("au_i_dsp")}: ${t("au_c_iinf").toLowerCase()} · ${int(reds)}`));
    main.append(el("p", "note ex", t("au_ex_note")), sourceList());
  }

  function render() {
    used = [];
    document.documentElement.lang = lang;
    document.title = "LakeWatch · " + t(page === "wfd" ? "wf_title" : page === "authority" ? "au_title" : "rm_title");
    const bar = document.getElementById("bar");
    const back = el("a", "", "← " + t("al_back")); back.href = "index.html";
    const link = (key, file) => { const a = el("a", "", t(key)); a.href = `${file}.html?lang=${lang}`; return a; };
    const others = [["rm_link", "roadmap"], ["wf_link", "wfd"], ["au_link", "authority"], ["co_link", "cost"]].filter(([, f]) => f !== page).map(([k, f]) => link(k, f));
    const sel = el("select"); sel.setAttribute("aria-label", t("al_lang"));
    LANGS.forEach(l => { const o = el("option", "", l.toUpperCase()); o.value = l; o.selected = l === lang; sel.append(o); });
    sel.addEventListener("change", () => { lang = sel.value; try { localStorage.setItem("lakewatch-lang", lang.toUpperCase()); } catch (e) {} history.replaceState(null, "", "?lang=" + lang); render(); });
    const ll = el("label"); ll.append(t("al_lang") + " ", sel);
    bar.replaceChildren(back, ...others, el("span", "sp"), ll);
    main.replaceChildren();
    if (page === "wfd") wfd(); else if (page === "authority") authority(); else roadmap();
  }
  render();
})();
