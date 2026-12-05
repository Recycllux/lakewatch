// Presentation mode (present.html): the A-17 story for a projector, one message per screen.
// Every number comes from data/bundle.js (and data/onboarded/snagov.js), so the slides match the app.
(function () {
  "use strict";
  const D = window.LAKEWATCH_DATA || {};
  const U = D.ui || {};
  const slideEl = document.getElementById("slide");
  if (!slideEl || !U.pr_next) return;
  const LANGS = ["en", "ro", "el", "hr", "no", "cs"];
  const LOC = { en: "en-GB", ro: "ro-RO", el: "el-GR", hr: "hr-HR", no: "nb-NO", cs: "cs-CZ" };
  const q = new URLSearchParams(location.search);
  let saved = null;
  try { saved = (localStorage.getItem("lakewatch-lang") || "").toLowerCase(); } catch (e) {}
  let lang = (q.get("lang") || saved || "en").toLowerCase();
  if (!LANGS.includes(lang)) lang = "en";
  const pick = v => (v && typeof v === "object" ? (v[lang] != null ? v[lang] : v.en) : v == null ? "" : String(v));
  const t = (key, vals = {}) => ((U[key] || {})[lang] || (U[key] || {}).en || key).replace(/\{(\w+)\}/g, (_, k) => pick(vals[k]));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const n1 = x => Number(x).toLocaleString(LOC[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const n2 = x => Number(x).toLocaleString(LOC[lang], { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const int = x => Math.round(x).toLocaleString(LOC[lang]);
  const eur = x => Math.round(x).toLocaleString(LOC[lang], { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const mon = m => (U.months && U.months[lang] && U.months[lang][m - 1]) || String(m);
  const dateOf = (iso, year = true) => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return `${d} ${mon(m)}${year ? " " + y : ""}`; };
  const LAKE_TIME = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Bucharest", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const timeOf = iso => { const p = Object.fromEntries(LAKE_TIME.formatToParts(new Date(iso)).map(x => [x.type, x.value])); return `${+p.day} ${mon(+p.month)} ${p.hour}:${p.minute}`; };

  // ---------- facts, from the bundle ----------
  const IM = D.impact || {}, LC = D.lifecycle || {}, C = D.costs || {}, TL = D.timeline || {};
  const zoneCode = (D.case && D.case.zone_id || "brates-z1").split("-").pop().toUpperCase();
  const asOfDay = (D.as_of_local || "").slice(0, 10);
  const ti = TL.days ? TL.days.indexOf(asOfDay) : -1;
  const chlNow = ti >= 0 ? TL.chl[ti][TL.zones.indexOf(zoneCode)] : null;
  const fc = (D.forecast && D.forecast.today) || null;
  const fz = fc && fc.zones[D.case.zone_id];
  let highUntil = null, rainIdx = -1;
  if (fz) {
    fz.days.forEach((d, i) => { if (d.level === "high") highUntil = fc.days[i]; });
    fc.rain.forEach((r, i) => { if (rainIdx < 0 || r > fc.rain[rainIdx]) rainIdx = i; });
  }
  const confWith = lab => Math.round(((LC.parts || []).reduce((a, b) => a + b, 0) + lab) / ((LC.parts || []).length + 1) * 100 - 1e-9) / 100;
  const SN = (window.LW_ONBOARDED || {}).snagov;

  // ---------- slides ----------
  const SLIDES = [
    () => ({ eye: t("pr_1_eye"), h: t("pr_1_h"), sub: t("pr_1_sub") }),
    () => ({ eye: t("pr_2_eye"), h: t("pr_2_h", { caught: int(IM.year.caught_by_routine), n: int(IM.year.episodes) }),
             sub: t("pr_2_sub", { from: dateOf(IM.first_day), to: dateOf(IM.last_day), missed: int(IM.year.episodes - IM.year.caught_by_routine) }), show: "index.html" }),
    () => ({ eye: t("pr_3_eye", { date: timeOf(LC.alerts[0].sent_at).toLocaleUpperCase(LOC[lang]), id: D.case.id }), h: t("pr_3_h", { zone: pick(U["zone_" + zoneCode]) }),
             big: chlNow != null ? t("pr_3_big", { chl: n1(chlNow), x: n1(chlNow / LC.usual_chl) }) : null,
             sub: t("pr_3_sub", { n: int(D.case.evidence_kinds.length), conf: n2(D.case.confidence) }), sim: D.case.simulated, show: "index.html" }),
    () => ({ eye: t("pr_4_eye"), h: t("pr_4_h", { point: LC.point }), sub: t("pr_4_sub", { point: LC.point }), show: "index.html" }),
    () => fz ? ({ eye: t("pr_5_eye"), h: t("pr_5_h", { date: dateOf(highUntil || fc.days[0], false) }),
                  sub: t("pr_5_sub", { rain: n1(fc.rain[rainIdx]), rain_day: dateOf(fc.days[rainIdx], false) }), show: "index.html" }) : null,
    () => ({ eye: t("pr_6_eye"), steps: ["lc_s1", "lc_s2", "lc_s3", "lc_s4", "lc_s5"].map((k, i) => t(k, { point: LC.point })),
             sub: t("pr_6_sub", { usual: n1(LC.usual_chl), from: n2(LC.confidence), to: n2(confWith(1)) }), sim: true, show: "index.html#lwLife" }),
    () => ({ eye: t("pr_7_eye"), h: t("pr_7_h"), sub: t("pr_7_sub"), show: "index.html" }),
    () => ({ eye: t("pr_8_eye"), nums: [[int(IM.to_date.episodes), t("pr_8_a")], ["+" + int(IM.to_date.days_earlier), t("pr_8_b")], [eur(IM.to_date.saved), t("pr_8_c"), true]],
             sub: t("pr_8_sub", { date: dateOf(IM.first_day) }), show: "index.html" }),
    () => C.one ? ({ eye: t("pr_9_eye"), nums: [[eur(C.one.total.classic), t("pr_9_a")], [eur(C.one.total.satellite), t("pr_9_b"), true], [eur(C.one.total.buoys), t("pr_9_c")]],
                     sub: t("pr_9_sub", { s10: eur(C.ten.total.satellite) }), show: `cost.html?lang=${lang}` }) : null,
    () => SN ? ({ eye: t("pr_10_eye"), h: t("pr_10_h", { clear: int(SN.summary.clear_passes) }),
                  sub: t("pr_10_sub", { median: n1(SN.summary.median_chl), max: n1(SN.summary.max_chl), date: dateOf(SN.summary.max_day) }), show: `add-lake.html?demo=1&lang=${lang}` }) : null,
    () => {
      if (!window.LakeWatchAsk) return null;
      const qq = t("as_q1");
      const a = window.LakeWatchAsk.answer(qq, lang, D);
      return { eye: t("pr_11_eye"), h: `“${qq.replace(/[?;]$/, "")}?”`.replace("??", "?"), quote: (a.paras || []).slice(0, 2).join(" "), sub: t("pr_11_sub"), show: "index.html" };
    },
    () => ({ eye: t("pr_12_eye"), h: t("pr_12_h"), sub: t("pr_12_sub"), show: `roadmap.html?lang=${lang}`, showKey: "rm_link" }),
  ];

  let i = Math.max(0, Math.min(SLIDES.length - 1, (parseInt(q.get("s"), 10) || 1) - 1));
  const live = () => SLIDES.map(f => { try { return f(); } catch (e) { return null; } });

  function render() {
    document.documentElement.lang = lang;
    document.title = t("pr_title");
    const all = live().filter(Boolean);
    i = Math.min(i, all.length - 1);
    const S = all[i];
    // top bar
    const bar = document.getElementById("bar");
    const exit = el("a", "", "← " + t("pr_exit")); exit.href = "index.html";
    const sel = el("select"); sel.setAttribute("aria-label", "Language");
    LANGS.forEach(l => { const o = el("option", "", l.toUpperCase()); o.value = l; o.selected = l === lang; sel.append(o); });
    sel.addEventListener("change", () => { lang = sel.value; try { localStorage.setItem("lakewatch-lang", lang.toUpperCase()); } catch (e) {} render(); sel.blur(); });
    bar.replaceChildren(exit, el("span", "sp"), el("span", "keys", t("pr_keys")), sel);
    // the slide
    const parts = [el("div", "eye", S.eye)];
    if (S.h) parts.push(el("h1", "", S.h));
    if (S.big) parts.push(el("div", "big", S.big));
    if (S.quote) parts.push(el("div", "sub quote", S.quote));
    if (S.steps) {
      const st = el("div", "steps");
      S.steps.forEach((x, k) => { if (k) st.append(el("i", "", "→")); st.append(el("span", "", x)); });
      parts.push(st);
    }
    if (S.nums) {
      const g = el("div", "nums");
      S.nums.forEach(([b, s, hl]) => { const d = el("div", hl ? "hl" : ""); d.append(el("b", "", b), el("span", "", s)); g.append(d); });
      parts.push(g);
    }
    if (S.sub) parts.push(el("div", "sub", S.sub));
    if (S.sim) parts.push(el("span", "sim", t("pr_sim").toLocaleUpperCase(LOC[lang])));
    if (S.show) { const a = el("a", "show", t(S.showKey || "pr_show") + " →"); a.href = S.show; a.target = "_blank"; a.rel = "noopener"; parts.push(a); }
    slideEl.replaceChildren(...parts);
    slideEl.dataset.slide = String(i + 1);
    // footer
    const foot = document.getElementById("foot");
    const back = el("button", "nav back", "← " + t("pr_back")); back.type = "button"; back.disabled = i === 0; back.addEventListener("click", () => go(-1));
    const next = el("button", "nav next", t("pr_next") + " →"); next.type = "button"; next.disabled = i === all.length - 1; next.addEventListener("click", () => go(1));
    const dots = el("div", "dots");
    all.forEach((_, k) => { const b = el("button", k === i ? "on" : ""); b.type = "button"; b.setAttribute("aria-label", String(k + 1)); b.addEventListener("click", () => { i = k; render(); }); dots.append(b); });
    const full = el("button", "nav back"); full.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:6px"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>'; full.append(t("pr_full")); full.type = "button"; full.addEventListener("click", toggleFull);
    foot.replaceChildren(back, full, dots, el("span", "count", `${i + 1} / ${all.length}`), next);
    const url = new URLSearchParams({ lang, s: String(i + 1) });
    history.replaceState(null, "", "?" + url);
  }
  function go(d) { const n = live().filter(Boolean).length; i = Math.max(0, Math.min(n - 1, i + d)); render(); }
  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen && document.exitFullscreen();
    else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
  }
  document.addEventListener("keydown", e => {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(-1); }
    else if (e.key === "Home") { i = 0; render(); }
    else if (e.key === "End") { i = 999; render(); }
    else if (e.key === "f" || e.key === "F") toggleFull();
  });
  window.LakeWatchPresent = { go, count: () => live().filter(Boolean).length };
  render();
})();
