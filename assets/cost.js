// What watching a lake costs per year (cost.html).
// Prices and sources come from pipeline/lakewatch_data/costs.py through data/bundle.js (D.costs);
// perLakeYear() below is the same sum as costs.per_lake_year() in Python.
(function () {
  "use strict";
  const D = window.LAKEWATCH_DATA || {};
  const U = D.ui || {};
  const C = D.costs;
  const main = document.getElementById("main");
  if (!main || !C) return;
  const LANGS = ["en", "ro", "el", "hr", "no", "cs"];
  const LOC = { en: "en-GB", ro: "ro-RO", el: "el-GR", hr: "hr-HR", no: "nb-NO", cs: "cs-CZ" };
  const COL = { classic: "#ea580c", satellite: "#0ea5e9", buoys: "#ca8a04" };
  const KINDS = ["classic", "satellite", "buoys"];
  const HEAD = { classic: "co_col_classic", satellite: "co_col_sat", buoys: "co_col_buoys" };
  const SUB = { classic: "co_sub_classic", satellite: "co_sub_sat", buoys: "co_sub_buoys" };
  const STORE = "lakewatch-costs";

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
  const dateOf = iso => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return `${d} ${(U.months || {})[lang]?.[m - 1] || m} ${y}`; };
  const num = node => { node.setAttribute("translate", "no"); return node; };

  // state: prices (defaults + this browser's changes), lakes, cloud
  const DEF = Object.fromEntries(C.prices.map(p => [p.id, p.value]));
  let changes = {};
  try { changes = JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch (e) {}
  Object.keys(changes).forEach(k => { if (!(k in DEF) || !Number.isFinite(changes[k])) delete changes[k]; });
  const st = { n: Math.max(1, Math.min(200, parseInt(q.get("lakes"), 10) || 1)), cloud: q.get("cloud") !== "0" };
  const P = () => Object.assign({}, DEF, changes);
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(changes)); } catch (e) {} };

  function perLakeYear(p, nLakes, cloud) {
    const n = Math.max(1, Math.floor(nLakes));
    const classic = {
      routine_visits: p.routine_visits * p.field_visit,
      routine_samples: p.routine_visits * p.routine_points * p.lab_sample,
    };
    const month = p.pages + p.sentinel + (cloud ? p.cloud_db + p.cloud_disk + p.cloud_run : 0);
    const satellite = {
      routine_visits: p.lw_routine_visits * (p.field_visit + p.routine_points * p.lab_sample),
      targeted: p.episodes * (p.field_visit + p.lab_sample),
      cloud: 12 * month / n,
      staff: 12 * (p.platform_hours / n + p.review_hours) * p.staff_rate,
    };
    const hw = p.buoy_hull + p.probe + p.camera;
    const buoys = Object.assign({}, satellite, {
      hardware: p.buoys * hw / Math.max(1, p.life_years),
      upkeep: p.buoys * hw * p.upkeep_pct / 100,
      sim: p.buoys * 12 * p.sim_data,
      service: p.service_visits * p.field_visit,
    });
    const lines = { classic, satellite, buoys };
    const total = {};
    KINDS.forEach(k => { total[k] = Object.values(lines[k]).reduce((a, b) => a + b, 0); });
    return { lines, total };
  }
  window.LakeWatchCost = { perLakeYear };

  // ---------------- results (re-drawn on every change) ----------------
  const res = el("div");
  const tip = document.getElementById("tip");

  function cards(r) {
    const wrap = el("div", "cards");
    KINDS.forEach(k => {
      const c = el("div", "card"); c.style.setProperty("--c", COL[k]);
      c.dataset.kind = k;
      c.append(el("h3", "", t(HEAD[k])), el("div", "sub", t(SUB[k])), num(el("div", "big", eur(r.total[k]))), el("div", "per", t("co_per_lake_year")));
      if (k !== "classic") {
        const d = r.total[k] - r.total.classic;
        const v = { eur: eur(Math.abs(d)) };
        c.append(el("div", "diff " + (d <= 0 ? "good" : "bad"), t(d <= 0 ? "co_less" : "co_more", v)));
      } else c.append(el("div", "diff", " "));
      wrap.append(c);
    });
    return wrap;
  }

  function breakdown(r) {
    const box = el("div", "box");
    const tb = el("table", "bd");
    tb.append(el("caption", "", t("co_break", { n: int(st.n) })));
    const hr = el("tr"); hr.append(el("th"));
    KINDS.forEach(k => { const th = el("th"); const i = el("i"); i.style.background = COL[k]; th.append(i, el("span", "", t(HEAD[k]))); hr.append(th); });
    tb.append(hr);
    const LINES = [["routine_visits", "co_l_routine_visits"], ["routine_samples", "co_l_routine_samples"], ["targeted", "co_l_targeted"],
                   ["cloud", "co_l_cloud"], ["staff", "co_l_staff"], ["hardware", "co_l_hardware"], ["upkeep", "co_l_upkeep"],
                   ["sim", "co_l_sim"], ["service", "co_l_service"]];
    LINES.forEach(([id, key]) => {
      const tr = el("tr"); tr.dataset.line = id; tr.append(el("td", "", t(key)));
      KINDS.forEach(k => {
        const v = r.lines[k][id];
        tr.append(num(el("td", v ? "" : "z", v == null ? "–" : eur(v))));
      });
      tb.append(tr);
    });
    const tot = el("tr", "tot"); tot.append(el("td", "", t("co_total")));
    KINDS.forEach(k => tot.append(num(el("td", "", eur(r.total[k])))));
    const totn = el("tr", "totn"); totn.append(el("td", "", t("co_total_n", { n: int(st.n) })));
    KINDS.forEach(k => totn.append(num(el("td", "", eur(r.total[k] * st.n)))));
    tb.append(tot, totn);
    // what you get, from the impact counter's year at Lake Brateș
    const IY = C.impact_year;
    const sec = el("tr", "sec"); const sc = el("td", "", t("co_get", { from: dateOf(C.first_day), to: dateOf(C.last_day) })); sc.colSpan = 4; sec.append(sc);
    tb.append(sec);
    const row = (key, vals) => { const tr = el("tr"); tr.append(el("td", "", t(key))); vals.forEach(v => tr.append(num(el("td", "", v)))); tb.append(tr); return tr; };
    row("co_g_found", [`${IY.caught_by_routine} / ${IY.episodes}`, `${IY.episodes} / ${IY.episodes}`, `${IY.episodes} / ${IY.episodes}`]);
    row("co_g_days", ["–", "+" + int(IY.days_earlier), "+" + int(IY.days_earlier)]);
    row("co_g_per", [IY.caught_by_routine ? eur(r.total.classic / IY.caught_by_routine) : "–",
                     IY.episodes ? eur(r.total.satellite / IY.episodes) : "–", IY.episodes ? eur(r.total.buoys / IY.episodes) : "–"]);
    const seen = el("tr"); seen.append(el("td", "", t("co_g_seen")));
    ["co_v_month", "co_v_pass", "co_v_15"].forEach(k => seen.append(el("td", "", t(k))));
    tb.append(seen);
    box.append(tb);
    return box;
  }

  function chart(p) {
    const box = el("div", "box");
    const cap = el("div"); cap.append(el("b", "", t("co_chart"))); box.append(cap);
    const NS = "http://www.w3.org/2000/svg";
    const S = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v)); if (text != null) e.textContent = text; return e; };
    const maxN = Math.max(20, Math.ceil(st.n / 10) * 10);
    const pts = {};
    KINDS.forEach(k => { pts[k] = []; });
    for (let n = 1; n <= maxN; n++) { const r = perLakeYear(p, n, st.cloud); KINDS.forEach(k => pts[k].push([n, r.total[k] * n])); }
    const W = 640, H = 360, L = 64, R = 172, T = 16, B = 40;
    const ymaxRaw = Math.max(...KINDS.map(k => pts[k][maxN - 1][1]), 1);
    const mag = Math.pow(10, Math.floor(Math.log10(ymaxRaw)));
    const stepY = [1, 2, 2.5, 5, 10].map(s => s * mag / 2).find(s => ymaxRaw / s <= 6) || mag;
    const ymax = Math.ceil(ymaxRaw / stepY) * stepY;
    const x = n => L + (n - 1) / (maxN - 1) * (W - L - R);
    const y = v => H - B - v / ymax * (H - T - B);
    const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart", role: "img", "aria-label": t("co_chart") });
    const fmtK = v => v >= 1000 ? (v / 1000).toLocaleString(LOC[lang], { maximumFractionDigits: 1 }) + "k" : String(v);
    for (let v = 0; v <= ymax + 1e-9; v += stepY) {
      svg.append(S("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: v ? "rgba(255,255,255,.07)" : "rgba(255,255,255,.25)" }));
      svg.append(S("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end", fill: "#7B8794", "font-size": 12, translate: "no" }, "€" + fmtK(v)));
    }
    const xstep = maxN <= 20 ? 5 : 10;
    for (let n = 1; n <= maxN; n++) {
      if (n !== 1 && n % xstep) continue;
      svg.append(S("text", { x: x(n), y: H - B + 18, "text-anchor": "middle", fill: "#7B8794", "font-size": 12, translate: "no" }, String(n)));
    }
    svg.append(S("text", { x: (L + W - R) / 2, y: H - 4, "text-anchor": "middle", fill: "#7B8794", "font-size": 12 }, t("co_chart_x")));
    svg.append(S("text", { x: 12, y: (T + H - B) / 2, "text-anchor": "middle", fill: "#7B8794", "font-size": 12, transform: `rotate(-90 12 ${(T + H - B) / 2})` }, t("co_chart_y")));
    // selected number of lakes
    svg.append(S("line", { x1: x(st.n), x2: x(st.n), y1: T, y2: H - B, stroke: "rgba(250,204,21,.5)", "stroke-dasharray": "4 4" }));
    // lines, direct labels at the end (nudged apart)
    const ends = KINDS.map(k => ({ k, y: y(pts[k][maxN - 1][1]) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;
    KINDS.forEach(k => {
      svg.append(S("path", { d: pts[k].map(([n, v], i) => `${i ? "L" : "M"}${x(n).toFixed(1)},${y(v).toFixed(1)}`).join(""),
                             fill: "none", stroke: COL[k], "stroke-width": 2, "stroke-linejoin": "round", "data-kind": k }));
      const v = pts[k][st.n - 1][1];
      svg.append(S("circle", { cx: x(st.n), cy: y(v), r: 4.5, fill: COL[k], stroke: "#FFFFFF", "stroke-width": 2 }));
    });
    ends.forEach(e => svg.append(S("text", { x: W - R + 8, y: e.y + 4, fill: "#B9C2CC", "font-size": 12 }, t(HEAD[e.k]))));
    // hover: crosshair + tooltip; click picks the number of lakes
    const cross = S("line", { y1: T, y2: H - B, stroke: "rgba(255,255,255,.35)", visibility: "hidden" });
    const hit = S("rect", { x: L, y: T, width: W - L - R, height: H - T - B, fill: "transparent", style: "cursor:crosshair" });
    svg.append(cross, hit);
    const nAt = ev => {
      const b = svg.getBoundingClientRect();
      const px = (ev.clientX - b.left) / b.width * W;
      return Math.max(1, Math.min(maxN, Math.round(1 + (px - L) / (W - L - R) * (maxN - 1))));
    };
    hit.addEventListener("mousemove", ev => {
      const n = nAt(ev);
      cross.setAttribute("x1", x(n)); cross.setAttribute("x2", x(n)); cross.setAttribute("visibility", "visible");
      tip.replaceChildren(el("b", "", t("co_n_lakes", { n: int(n) })));
      KINDS.slice().sort((a, b) => pts[b][n - 1][1] - pts[a][n - 1][1]).forEach(k => {
        const d = el("div"); const s = el("span"); const i = el("i"); i.style.background = COL[k];
        s.append(i, el("span", "", t(HEAD[k]))); d.append(s, num(el("b", "", eur(pts[k][n - 1][1])))); tip.append(d);
      });
      tip.style.display = "block";
      const tx = Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8);
      tip.style.left = tx + "px"; tip.style.top = (ev.clientY + 14) + "px";
    });
    hit.addEventListener("mouseleave", () => { cross.setAttribute("visibility", "hidden"); tip.style.display = "none"; });
    hit.addEventListener("click", ev => { st.n = nAt(ev); tip.style.display = "none"; syncN(); draw(); });
    box.append(svg);
    const lg = el("div", "lg");
    KINDS.forEach(k => { const s = el("span"); const i = el("i"); i.style.background = COL[k]; s.append(i, el("span", "", t(HEAD[k]))); lg.append(s); });
    box.append(lg, el("p", "note", t("co_shared_note")));
    return box;
  }

  function draw() {
    const p = P();
    const r = perLakeYear(p, st.n, st.cloud);
    const two = el("div", "two");
    two.append(breakdown(r), chart(p));
    two.style.marginTop = "16px";
    res.replaceChildren(cards(r), el("p", "honest", t("co_honest")), two);
    const ch = document.getElementById("chg");
    if (ch) {
      const k = Object.keys(changes).length;
      ch.textContent = k ? t("co_changed", { n: int(k) }) : "";
      document.getElementById("reset").disabled = !k;
    }
    const url = new URLSearchParams(); url.set("lang", lang);
    if (st.n !== 1) url.set("lakes", st.n);
    if (!st.cloud) url.set("cloud", "0");
    history.replaceState(null, "", "?" + url);
  }

  let syncN = () => {};

  // ---------------- prices table ----------------
  function prices() {
    const box = el("div", "box");
    const help = el("p", "note");
    const parts = t("co_prices_help", { file: "\u0000" }).split("\u0000");
    help.append(parts[0], el("code", "", "pipeline/lakewatch_data/costs.py"), parts[1] || "");
    const row = el("div"); row.style.cssText = "display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:6px";
    const reset = el("button", "btn", t("co_reset")); reset.id = "reset"; reset.type = "button";
    const chg = el("span", "note"); chg.id = "chg";
    reset.addEventListener("click", () => { changes = {}; save(); box.replaceWith(prices()); draw(); });
    row.append(reset, chg);
    box.append(help, row);
    const tb = el("table", "prices");
    ["classic", "shared", "lake", "buoy"].forEach(g => {
      const sec = el("tr", "sec"); const sc = el("td", "", t("co_grp_" + g)); sc.colSpan = 3; sec.append(sc); tb.append(sec);
      C.prices.filter(p => p.group === g).forEach(p => {
        const tr = el("tr"); tr.dataset.price = p.id;
        const a = el("td"); a.append(el("span", "lbl", t("co_p_" + p.id)));
        if (p.source && p.source !== "model") {
          const s = el("a", "tag s", t("co_src")); s.href = p.source; s.target = "_blank"; s.rel = "noopener"; s.title = p.source; a.append(s);
        } else if (p.source === "model") a.append(el("span", "tag m", t("co_model")));
        else a.append(el("span", "tag a", t("co_assumed")));
        if (p.cloud) a.append(el("span", "tag c", t("co_cloud_tag")));
        const v = el("td", "v");
        const inp = el("input"); inp.type = "number"; inp.min = "0"; inp.step = "any"; inp.value = String(p.id in changes ? changes[p.id] : p.value);
        inp.setAttribute("aria-label", t("co_p_" + p.id)); inp.dataset.id = p.id;
        if (p.id in changes) inp.classList.add("chg");
        inp.addEventListener("input", () => {
          const x = parseFloat(inp.value.replace(",", "."));
          if (!Number.isFinite(x) || x < 0) return;
          if (x === DEF[p.id]) delete changes[p.id]; else changes[p.id] = x;
          inp.classList.toggle("chg", p.id in changes);
          save(); draw();
        });
        v.append(inp, el("span", "u", t("co_u_" + p.unit)));
        tr.append(a, v, el("td", "nt", t("co_n_" + p.id)));
        tb.append(tr);
      });
    });
    box.append(tb);
    return box;
  }

  function render() {
    document.documentElement.lang = lang;
    document.title = "LakeNexus · " + t("co_title");
    const bar = document.getElementById("bar");
    bar.replaceChildren();
    const back = el("a", "", "← " + t("al_back")); back.href = "index.html";
    const add = el("a", "", t("al_title")); add.href = `add-lake.html?lang=${lang}`;
    const needs = el("a", "", t("al_needs")); needs.href = `new-lake.html?lang=${lang}`;
    const sel = el("select");
    LANGS.forEach(l => { const o = el("option", "", l.toUpperCase()); o.value = l; o.selected = l === lang; sel.append(o); });
    sel.addEventListener("change", () => { lang = sel.value; try { localStorage.setItem("lakewatch-lang", lang.toUpperCase()); } catch (e) {} render(); });
    const ll = el("label"); ll.append(t("al_lang") + " ", sel);
    const road = el("a", "", t("rm_link")); road.href = `roadmap.html?lang=${lang}`;
    bar.append(back, needs, add, road, el("span", "sp"), ll);

    main.replaceChildren(el("div", "eye", t("co_eye")), el("h1", "", t("co_title")), el("p", "lead", t("co_lead")));
    const ctl = el("div", "ctl");
    const ln = el("label"); ln.append(el("span", "", t("co_lakes")));
    const rng = el("input"); rng.type = "range"; rng.min = "1"; rng.max = "50"; rng.value = String(Math.min(50, st.n)); rng.setAttribute("aria-label", t("co_lakes"));
    const box = el("input"); box.type = "number"; box.min = "1"; box.max = "200"; box.value = String(st.n); box.id = "lakes"; box.setAttribute("aria-label", t("co_lakes"));
    syncN = () => { rng.value = String(Math.min(50, st.n)); box.value = String(st.n); };
    rng.addEventListener("input", () => { st.n = +rng.value; box.value = rng.value; draw(); });
    box.addEventListener("input", () => { const n = parseInt(box.value, 10); if (n >= 1 && n <= 200) { st.n = n; rng.value = String(Math.min(50, n)); draw(); } });
    ln.append(rng, box);
    const lc = el("label"); const cb = el("input"); cb.type = "checkbox"; cb.checked = st.cloud; cb.id = "cloud";
    cb.addEventListener("change", () => { st.cloud = cb.checked; draw(); });
    lc.append(cb, el("span", "", t("co_cloud")));
    ctl.append(ln, lc);
    main.append(ctl, res, el("h2", "", t("co_prices")), prices(), el("p", "note", t("co_offline_note")));
    draw();
  }
  render();
})();
