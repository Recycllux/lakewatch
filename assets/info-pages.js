// roadmap.html ("The road after the hackathon") and wfd.html ("LakeWatch and the Water Framework Directive").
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

  function render() {
    used = [];
    document.documentElement.lang = lang;
    document.title = "LakeWatch · " + t(page === "wfd" ? "wf_title" : "rm_title");
    const bar = document.getElementById("bar");
    const back = el("a", "", "← " + t("al_back")); back.href = "index.html";
    const other = el("a", "", page === "wfd" ? t("rm_link") : t("wf_link")); other.href = `${page === "wfd" ? "roadmap" : "wfd"}.html?lang=${lang}`;
    const cost = el("a", "", t("co_link")); cost.href = `cost.html?lang=${lang}`;
    const sel = el("select"); sel.setAttribute("aria-label", t("al_lang"));
    LANGS.forEach(l => { const o = el("option", "", l.toUpperCase()); o.value = l; o.selected = l === lang; sel.append(o); });
    sel.addEventListener("change", () => { lang = sel.value; try { localStorage.setItem("lakewatch-lang", lang.toUpperCase()); } catch (e) {} history.replaceState(null, "", "?lang=" + lang); render(); });
    const ll = el("label"); ll.append(t("al_lang") + " ", sel);
    bar.replaceChildren(back, other, cost, el("span", "sp"), ll);
    main.replaceChildren();
    if (page === "wfd") wfd(); else roadmap();
  }
  render();
})();
