// "Ask the lake": questions in any of the six languages, answered from data/bundle.js only.
// No model and no network: the question is matched against lakes, zones, months, days, case ids and a few
// topics (cases, risk, buoys, savings, costs, swimming), and every answer lists the data it used.
// The engine (LakeWatchAsk.answer) is pure, so pipeline/tests/ask_cases.js runs it under Node.
(function (root) {
  "use strict";
  const LANGS = ["en", "ro", "el", "hr", "no", "cs"];
  const LOC = { en: "en-GB", ro: "ro-RO", el: "el-GR", hr: "hr-HR", no: "nb-NO", cs: "cs-CZ" };

  // ---------- text helpers ----------
  const norm = s => String(s || "").toLowerCase().replace(/ø/g, "o").replace(/æ/g, "ae").replace(/ł/g, "l")
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ς/g, "σ");
  const words = s => norm(s).split(/[^a-z0-9Ͱ-Ͽ]+/).filter(Boolean);

  // month stems: a word that starts with one of these (short ones must match whole)
  const MONTHS = [
    ["january", "ianuarie", "ιανουαρ", "sijec", "leden", "ledna", "lednu", "januar", "!jan", "!ian"],
    ["february", "februarie", "φεβρουαρ", "veljac", "!unor", "!unora", "!unoru", "februar", "!feb"],
    ["march", "martie", "μαρτιο", "μαρτη", "ozujak", "ozujk", "brezen", "brezn", "!mars", "!mar"],
    ["april", "aprilie", "απριλ", "travan", "travnj", "duben", "dubna", "dubnu", "!apr"],
    ["μαιο", "μαη", "svibanj", "svibnj", "kveten", "kvetn", "!may", "!mai"],
    ["june", "iunie", "ιουνι", "lipanj", "lipnj", "!cerven", "!cervna", "!cervnu", "!juni", "!jun", "!iun"],
    ["july", "iulie", "ιουλι", "srpanj", "srpnj", "cervenec", "cervenc", "!juli", "!jul", "!iul"],
    ["august", "αυγουστ", "kolovoz", "!srpen", "!srpna", "!srpnu", "!aug"],
    ["september", "septembrie", "σεπτεμβρ", "rujan", "rujn", "!zari", "!sep", "!sept"],
    ["october", "octombrie", "οκτωβρ", "oktober", "!rijen", "!rijna", "!rijnu", "!oct", "!okt"],
    ["november", "noiembrie", "νοεμβρ", "!studeni", "!studenog", "!studenom", "!nov"],
    ["december", "decembrie", "δεκεμβρ", "desember", "prosin", "!dec"],
  ];
  // "mai" is also Romanian for "more" and "may" an English verb: a month only next to a day, a year or "in/luna/i"
  const MAI_BEFORE = new Set(["in", "luna", "i", "din", "pe", "pana", "v", "u"]);

  const TOPICS = {
    cases: ["case", "cases", "caz", "cazul", "cazuri", "cazurile", "alert", "alerts", "alerta", "alerte", "alertele", "περιπτωσ", "ειδοποιησ",
            "slucaj", "upozoren", "sak", "saker", "saken", "varsel", "varsler", "pripad", "upozorn", "episod", "episode", "epizod", "επεισοδ"],
    forecast: ["forecast", "tomorrow", "next", "risk", "prognoz", "maine", "urmatoar", "risc", "προβλεψ", "αυριο", "επομεν", "κινδυν", "sutra",
               "sljedec", "rizik", "prognose", "morgen", "neste", "risiko", "predpoved", "zitra", "dalsi", "riziko", "upcoming", "coming", "viitor"],
    cost: ["cost", "costs", "costa", "costuri", "costul", "price", "prices", "pret", "preturi", "κοστ", "τιμ", "trosak", "troskov", "stoji",
           "cijen", "kost", "koster", "kostnad", "pris", "naklad", "stoji", "cena", "ceny", "eur", "euro", "money", "bani", "budget", "buget"],
    impact: ["saved", "save", "saving", "savings", "impact", "economis", "economi", "εξοικονομ", "επιδρασ", "usted", "utjecaj", "spart", "spare",
             "besparels", "effekt", "uspor", "usetr", "dopad"],
    buoys: ["buoy", "buoys", "geamandur", "oxigen", "oxygen", "σημαδουρ", "οξυγον", "plutac", "kisik", "boye", "boyer", "boyene", "oksygen",
            "boj", "boje", "boji", "kyslik", "sensor", "senzor", "sonda", "probe"],
    swim: ["swim", "swimming", "bathe", "bathing", "inot", "inota", "scald", "κολυμπ", "μπανι", "kupa", "kupati", "plivat", "bade", "bading",
           "svomme", "koupat", "koupani", "plavat", "safe", "sigur", "ασφαλ", "sigurn", "trygg", "bezpec"],
    now: ["now", "today", "currently", "current", "acum", "azi", "astazi", "τωρα", "σημερα", "sada", "danas", "trenutno", "idag",
          "ted", "dnes", "aktualne", "latest", "ultim", "posledni", "siste", "zadnj", "τελευται"],
    help: ["help", "ajutor", "βοηθεια", "pomoc", "hjelp", "napoveda"],
    year: ["year", "anul", "ετοσ", "χρονια", "godina", "godine", "aret", "rok", "roce", "whole", "intreg"],
  };
  const OTHER_LAKES = ["trichonis", "τριχων", "langvatnet", "vrana", "medard", "snagov", "razim", "razelm", "siutghiol", "tei", "herastrau", "bucura"];

  const has = (ws, list) => ws.some(w => list.some(k => k.length <= 3 ? w === k : w.startsWith(k)));

  // ---------- zones ----------
  const ZONE_ALIASES = {
    brates: {
      Z1: ["northeast", "nordest", "βορειοανατολ", "sjeverois", "nordost", "severovychod"],
      Z2: ["northwest", "nordvest", "βορειοδυτ", "sjeverozap", "severozapad"],
      Z3: ["centre", "center", "central", "centru", "centrul", "mijloc", "κεντρ", "sredist", "sredisnj", "midten", "stred"],
      Z4: ["southwest", "sudvest", "νοτιοδυτ", "jugozap", "sorvest", "jihozapad"],
      Z5: ["southeast", "sudest", "νοτιοανατολ", "jugois", "sorost", "jihovychod"],
    },
    zaghen: {
      Z1: ["west", "vest", "δυτικ", "zapad"],
      Z2: ["east", "!est", "estul", "estic", "ανατολ", "istoc", "!ost", "ostbass", "vychod"],
    },
  };

  function findZone(q, lake) {
    const ws = words(q);
    const pairs = ws.map((w, i) => w + (ws[i + 1] || ""));
    const code = ws.find(w => /^z[1-5]$/.test(w));
    if (code) return code.toUpperCase();
    const al = ZONE_ALIASES[lake];
    let best = null, bestLen = 0;
    Object.entries(al).forEach(([z, list]) => list.forEach(a => {
      const hit = a[0] === "!" ? ws.includes(a.slice(1)) : ws.some(w => w.startsWith(a)) || pairs.some(w => w.startsWith(a));
      if (hit && a.length > bestLen) { best = z; bestLen = a.length; }
    }));
    return best;
  }

  // ---------- dates ----------
  function findMonth(ws, lang) {
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i];
      if (w === "listopad" || w === "listopadu") return { m: lang === "cs" ? 11 : 10, i };
      if (w === "mai" || w === "may") {
        const prev = ws[i - 1], next = ws[i + 1];
        if (!(MAI_BEFORE.has(prev) || /^\d{1,2}$/.test(prev || "") || /^\d{1,4}$/.test(next || ""))) continue;
      }
      for (let m = 0; m < 12; m++) {
        if (MONTHS[m].some(s => s[0] === "!" ? w === s.slice(1) : w.startsWith(s))) return { m: m + 1, i };
      }
    }
    return null;
  }

  // ---------- the engine ----------
  function make(D, lang) {
    const U = D.ui || {};
    const pick = v => (v && typeof v === "object" ? (v[lang] != null ? v[lang] : v.en) : v == null ? "" : String(v));
    const t = (key, vals = {}) => ((U[key] || {})[lang] || (U[key] || {}).en || key).replace(/\{(\w+)\}/g, (_, k) => pick(vals[k]));
    const n1 = x => x == null ? "–" : Number(x).toLocaleString(LOC[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const int = x => Math.round(x).toLocaleString(LOC[lang]);
    const eur = x => Math.round(x).toLocaleString(LOC[lang], { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
    const mon = m => (U.months && U.months[lang] && U.months[lang][m - 1]) || String(m);
    const dateOf = iso => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return `${d} ${mon(m)} ${y}`; };
    const tr = en => { const row = (D.i18n || []).find(r => r[0] === en); return row ? row[LANGS.indexOf(lang)] || en : en; };
    const LV = { r: "as_lvl_red", y: "as_lvl_amber", g: "as_lvl_green", red: "as_lvl_red", amber: "as_lvl_amber", green: "as_lvl_green" };

    const lakes = {
      brates: { name: t("as_lake_brates"), tl: D.timeline, zoneName: z => pick(U["zone_" + z]) },
      zaghen: D.lakes && D.lakes.zaghen ? {
        name: t("as_lake_zaghen"), tl: D.lakes.zaghen.timeline,
        zoneName: z => {
          const i = D.lakes.zaghen.timeline.zones.indexOf(z);
          const raw = ((D.lakes.zaghen.map.zones || [])[i] || {}).text || z;
          return tr(raw.replace(/^[^A-Za-z]+/, ""));
        },
      } : null,
    };
    const asOf = (D.as_of_local || D.as_of || "").slice(0, 10);
    const srcTimeline = tl => t("as_src_timeline", { from: dateOf(tl.days[0]), to: dateOf(tl.days[tl.days.length - 1]) });
    const caseZone = c => (c.zone_id || "").split("-").pop().toUpperCase();
    const episode = id => ((D.impact || {}).episodes || []).find(e => e.id === id);

    function periodSummary(L, from, to, zone, label) {
      const tl = L.tl;
      const idx = tl.days.map((d, i) => [d, i]).filter(([d]) => d >= from && d <= to).map(([, i]) => i);
      const lakeName = L.name;
      if (!idx.length) {
        return { kind: "nodata", paras: [t("as_no_period", { period: label, lake: lakeName, from: dateOf(tl.days[0]), to: dateOf(tl.days[tl.days.length - 1]) })], sources: [srcTimeline(tl)] };
      }
      const passes = idx.filter(i => tl.pass[i] === tl.days[i]);
      const zones = zone ? [zone] : tl.zones;
      const out = { kind: "status", paras: [], bullets: [], tail: [], sources: [srcTimeline(tl), t("as_src_usual")] };
      const clear = passes.filter(i => zones.some(z => tl.levels[i][tl.zones.indexOf(z)] !== "u"));
      if (!clear.length) {
        out.paras.push(t("as_status_none", { lake: lakeName + (zone ? " · " + L.zoneName(zone) : ""), period: label }));
      } else {
        out.paras.push(t("as_status", { lake: lakeName + (zone ? " · " + L.zoneName(zone) : ""), period: label, n: int(clear.length) }));
        let worst = null;
        zones.forEach(z => {
          const zi = tl.zones.indexOf(z);
          const cnt = { r: 0, y: 0, g: 0 };
          let max = null;
          clear.forEach(i => {
            const l = tl.levels[i][zi];
            if (l in cnt) cnt[l]++;
            const v = tl.chl[i][zi];
            if (v != null && (!max || v > max.v)) max = { v, d: tl.days[i], l };
          });
          if (!max) { out.bullets.push(t("as_zone_cloud", { zone: L.zoneName(z) })); return; }
          const m = +max.d.slice(5, 7);
          const usual = ((tl.usual || {})[z] || [])[m - 1];
          out.bullets.push(t("as_zone_line", { zone: L.zoneName(z), red: int(cnt.r), amber: int(cnt.y), green: int(cnt.g), max: n1(max.v), date: dateOf(max.d), usual: n1(usual) }));
          const sev = { r: 3, y: 2, g: 1 }[max.l] || 0;
          if (!worst || sev > worst.sev || (sev === worst.sev && max.v > worst.v)) worst = { sev, v: max.v, d: max.d, z };
        });
        if (worst && zones.length > 1) out.paras.push(t("as_worst", { zone: L.zoneName(worst.z), date: dateOf(worst.d), chl: n1(worst.v) }));
      }
      if (L === lakes.brates) {
        const cs = (D.cases || []).filter(c => { const d = c.opened_at.slice(0, 10); return d >= from && d <= to && (!zone || caseZone(c) === zone); });
        out.tail.push(cs.length ? t("as_cases_in", { list: cs.map(c => `${c.id} (${L.zoneName(caseZone(c))}, ${t(LV[c.level] || "as_lvl_amber")})`).join(", ") }) : t("as_no_cases"));
        out.sources.push(t("as_src_cases"));
      }
      return out;
    }

    function dayStatus(L, day, zone, now) {
      const tl = L.tl;
      let i = tl.days.indexOf(day);
      if (now) {   // the latest day up to the dashboard's date with a clear view of the zone(s)
        const zi = zone ? [tl.zones.indexOf(zone)] : tl.zones.map((_, k) => k);
        while (i > 0 && zi.every(k => tl.levels[i][k] === "u" || tl.chl[i][k] == null)) i--;
      }
      if (i < 0) {
        return { kind: "nodata", paras: [t("as_no_period", { period: dateOf(day), lake: L.name, from: dateOf(tl.days[0]), to: dateOf(tl.days[tl.days.length - 1]) })], sources: [srcTimeline(tl)] };
      }
      const out = { kind: now ? "now" : "day", paras: [t("as_day", { lake: L.name, date: dateOf(tl.days[i]), pass: dateOf(tl.pass[i] || tl.days[i]) })], bullets: [], tail: [], sources: [srcTimeline(tl), t("as_src_usual")] };
      (zone ? [zone] : tl.zones).forEach(z => {
        const zi = tl.zones.indexOf(z);
        const l = tl.levels[i][zi];
        const usual = ((tl.usual || {})[z] || [])[+tl.days[i].slice(5, 7) - 1];
        out.bullets.push(l === "u" || tl.chl[i][zi] == null ? t("as_day_cloud", { zone: L.zoneName(z) })
          : t("as_day_zone", { zone: L.zoneName(z), level: t(LV[l]), chl: n1(tl.chl[i][zi]), usual: n1(usual) }));
      });
      if (now) out.tail.push(t("as_now_note", { date: dateOf(asOf) }));
      return out;
    }

    function caseAnswer(id) {
      const c = (D.cases || []).find(x => x.id === id);
      if (!c) return null;
      const L = lakes.brates;
      const closed = c.closed_at ? t("as_closed", { date: dateOf(c.closed_at) }) : t("as_open");
      const out = { kind: "case", paras: [t("as_case", { id: c.id, title: pick(c.title), opened: dateOf(c.opened_at), closed, level: t(LV[c.level] || "as_lvl_amber"), score: n1(c.score) })], bullets: [], sources: [t("as_src_cases")] };
      if (pick(c.action)) out.paras.push(t("as_case_action", { action: pick(c.action) }));
      const al = (D.alerts || []).filter(a => a.case_id === c.id);
      if (al.length) out.paras.push(t("as_case_alerts", { n: int(al.length), channels: [...new Set(al.map(a => a.channel))].join(", ") }));
      const e = episode(c.id);
      if (e) { out.paras.push(e.simulated ? t("as_case_sim") : t("as_case_sat", { days: int(e.days_earlier) })); out.sources.push(t("as_src_impact")); }
      out.zone = caseZone(c); out.lakeName = L.name;
      return out;
    }

    function casesList(from, to, zone) {
      const L = lakes.brates;
      const cs = (D.cases || []).filter(c => { const d = c.opened_at.slice(0, 10); return (!from || (d >= from && d <= to)) && (!zone || caseZone(c) === zone); });
      const eps = Object.fromEntries(((D.impact || {}).episodes || []).map(e => [e.id, e]));
      const tl = L.tl;
      const out = { kind: "cases", paras: [t("as_cases", { n: int(cs.length), from: dateOf(from || tl.days[0]), to: dateOf(to || tl.days[tl.days.length - 1]) })], bullets: [], sources: [t("as_src_cases")] };
      cs.forEach(c => {
        const e = eps[c.id] || {};
        out.bullets.push(t("as_case_line", { id: c.id, zone: L.zoneName(caseZone(c)), from: dateOf(e.first_day || c.opened_at), to: dateOf(e.last_day || c.closed_at || c.opened_at), level: t(LV[c.level] || "as_lvl_amber") }));
      });
      return out;
    }

    function forecast(zone) {
      const F = D.forecast && D.forecast.today;
      if (!F) return null;
      const out = { kind: "forecast", paras: [t("as_forecast", { date: dateOf(F.issued) })], bullets: [], sources: [t("as_src_forecast"), srcTimeline(lakes.brates.tl)] };
      Object.entries(F.zones).forEach(([zid, z]) => {
        const code = zid.split("-").pop().toUpperCase();
        if (zone && code !== zone) return;
        let k = 0;
        z.days.forEach((d, i) => { if (d.risk > z.days[k].risk) k = i; });
        const top = z.days[k];
        out.bullets.push(t("as_fc_line", { zone: lakes.brates.zoneName(code), level: t("fc_" + top.level).toLocaleLowerCase(LOC[lang]), date: dateOf(F.days[k]), pct: int(top.risk * 100) }));
      });
      out.tail = [t("as_fc_note")];
      return out;
    }

    function answer(q) {
      const ws = words(q);
      const nq = norm(q);
      if (!ws.length) return null;
      if (OTHER_LAKES.some(k => ws.some(w => w.startsWith(k)))) return { kind: "other_lake", paras: [t("as_other_lake")], links: [{ href: "add-lake.html?lang=" + lang, label: t("as_open_add") }], sources: [] };
      const lakeId = ws.some(w => w.startsWith("zaghen") || w.startsWith("ζαγκεν")) ? "zaghen" : "brates";
      const L = lakes[lakeId] || lakes.brates;
      const zone = findZone(q, lakeId);
      const caseId = (nq.match(/\ba\s*-?\s*(\d{1,2})\b/) || [])[1];
      const mo = findMonth(ws, lang);
      const yearW = ws.find(w => /^20\d\d$/.test(w));
      const tl = L.tl;
      const first = tl.days[0], last = tl.days[tl.days.length - 1];
      // a month: the latest one with data, unless a year is named
      let from = null, to = null, label = null, day = null;
      if (mo) {
        const mm = String(mo.m).padStart(2, "0");
        let y = yearW ? +yearW : null;
        if (!y) { y = +last.slice(0, 4); if (`${y}-${mm}-01` > last) y -= 1; }
        const dnum = [ws[mo.i - 1], ws[mo.i + 1]].find(w => /^\d{1,2}$/.test(w || "") && +w >= 1 && +w <= 31);
        if (dnum) day = `${y}-${mm}-${String(dnum).padStart(2, "0")}`;
        else {
          from = `${y}-${mm}-01`;
          to = `${y}-${mm}-${new Date(Date.UTC(y, mo.m, 0)).getUTCDate()}`;
          label = `${monthLong(mo.m)} ${y}`;
        }
      } else if (yearW || has(ws, TOPICS.year)) {
        from = first; to = last; label = `${dateOf(first)} – ${dateOf(last)}`;
      }

      if (caseId && has(ws.concat(["case"]), TOPICS.cases)) {
        const a = caseAnswer("A-" + caseId);
        if (a) return a;
      }
      if (has(ws, TOPICS.help)) return null;
      if (has(ws, TOPICS.cost) && !mo) {
        const C = D.costs;
        if (C) return { kind: "cost", paras: [t("as_cost", { c: eur(C.one.total.classic), s: eur(C.one.total.satellite), b: eur(C.one.total.buoys) }), t("as_cost_ten", { s: eur(C.ten.total.satellite) })],
                        links: [{ href: "cost.html?lang=" + lang, label: t("as_open_cost") }], sources: [t("as_src_costs")] };
      }
      if (has(ws, TOPICS.impact)) {
        const I = D.impact;
        if (I) return { kind: "impact", paras: [t("as_impact", { date: dateOf(I.first_day), episodes: int(I.to_date.episodes), days: int(I.to_date.days_earlier), samples: int(I.to_date.samples_routine - I.to_date.samples_targeted), eur: eur(I.to_date.saved) })],
                        sources: [t("as_src_impact"), t("as_src_cases")] };
      }
      if (has(ws, TOPICS.forecast) && !mo) { const a = forecast(zone); if (a) return a; }
      if (has(ws, TOPICS.buoys) && lakeId === "brates") {
        const B = (D.lake && D.lake.buoys) || [];
        return { kind: "buoys", paras: [t("as_buoys", { date: dateOf(asOf) })], bullets: B.map(b => `${b.id}: ${b.metrics}`), sources: [t("as_src_buoys")] };
      }
      if (has(ws, TOPICS.cases) && lakeId === "brates") return casesList(from, to, zone);
      if (day) return dayStatus(L, day, zone, false);
      if (from) return periodSummary(L, from, to, zone, label);
      if (has(ws, TOPICS.swim) || has(ws, TOPICS.now) || zone || lakeId === "zaghen" || /lake|lac|λιμν|jezer|innsjo|sjo|jezero/.test(nq)) {
        const d = tl.days.includes(asOf) ? asOf : last;
        const a = dayStatus(L, d, zone, true);
        if (has(ws, TOPICS.swim)) { a.kind = "swim"; a.tail.unshift(t("as_swim")); }
        return a;
      }
      return null;
    }

    function monthLong(m) {
      try { return new Intl.DateTimeFormat(LOC[lang], { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(2026, m - 1, 15))).replace(/\s*2026\.?\s*(г\.)?/, "").trim(); } catch (e) { return mon(m); }
    }

    return {
      answer: q => {
        const a = answer(q);
        return a || { kind: "unknown", paras: [t("as_unknown")], sources: [], suggest: true };
      },
      t,
    };
  }

  const api = { answer: (q, lang, D) => make(D || root.LAKEWATCH_DATA || {}, LANGS.includes(lang) ? lang : "en").answer(q), norm, words, findMonth };
  root.LakeWatchAsk = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;

  // ---------- the chat panel (index.html only) ----------
  if (typeof document === "undefined" || !document.getElementById("realLakeMap")) return;
  const D = root.LAKEWATCH_DATA;
  if (!D || !D.ui) return;
  const lang = () => ((root.LakeWatchLang ? root.LakeWatchLang() : "EN") || "EN").toLowerCase();
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const css = document.createElement("style");
  css.textContent = `
    .lw-ask-btn{position:fixed;right:18px;bottom:54px;z-index:900;display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:999px;border:1px solid rgba(11,87,164,0.6);background:#0B57A4;color:#FFFFFF;font:inherit;font-size:15px;font-weight:800;cursor:pointer;box-shadow:0 8px 24px rgba(28,35,43,0.158)}
    .lw-ask-btn:hover{background:#0B57A4}.lw-ask-btn .ico{display:inline-flex}
    @media (min-width:1024px){.lw-ask-btn{bottom:6px;right:14px;padding:8px 14px}.lw-ask{bottom:56px}}@media (max-width:1023px){.lw-ask-btn{right:12px;bottom:14px;width:52px;height:52px;padding:0;justify-content:center}.lw-ask-btn .ico svg{width:24px;height:24px}.lw-ask-btn .lbl{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}}@media (max-width:639px){.lw-ask{right:8px;bottom:8px;width:calc(100vw - 16px);height:calc(100dvh - 16px)}}
    .lw-ask{position:fixed;right:18px;bottom:54px;z-index:901;width:min(440px,calc(100vw - 24px));height:min(620px,calc(100vh - 90px));display:none;flex-direction:column;background:#F5F7F9;border:1px solid rgba(28,35,43,0.22);border-radius:18px;box-shadow:0 18px 50px rgba(28,35,43,0.21);overflow:hidden;color:#1C232B}
    .lw-ask.open{display:flex}
    .lw-ask header{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid rgba(28,35,43,0.13);background:#FFFFFF}
    .lw-ask header b{flex:1;font-size:16px;color:#1C232B}
    .lw-ask header button{background:#F5F7F9;border:1px solid rgba(28,35,43,0.25);color:#1C232B;border-radius:9px;padding:4px 10px;font:inherit;font-size:13px;font-weight:700;cursor:pointer}
    .lw-ask .log{flex:1;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.45}
    .lw-ask .intro{color:#4A5562;font-size:13px}
    .lw-ask .chips{display:flex;flex-wrap:wrap;gap:6px}
    .lw-ask .chip{background:#F5F7F9;border:1px solid rgba(11,87,164,0.35);color:#7A4D00;border-radius:999px;padding:4px 10px;font:inherit;font-size:13px;cursor:pointer;text-align:left}
    .lw-ask .chip:hover{background:rgba(11,87,164,0.12)}
    .lw-ask .me{align-self:flex-end;background:#0B57A4;color:#FFFFFF;border-radius:14px 14px 4px 14px;padding:7px 11px;max-width:85%;font-weight:600}
    .lw-ask .bot{align-self:flex-start;background:#F5F7F9;border:1px solid rgba(28,35,43,0.13);border-radius:14px 14px 14px 4px;padding:9px 12px;max-width:94%;display:flex;flex-direction:column;gap:6px}
    .lw-ask .bot ul{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:3px}
    .lw-ask .bot .src{font-size:12px;color:#4A5562;border-top:1px solid rgba(28,35,43,0.13);padding-top:5px}
    .lw-ask .bot a{color:#7A4D00;font-weight:700}
    .lw-ask form{display:flex;gap:8px;padding:10px 12px;border-top:1px solid rgba(28,35,43,0.13);background:#FFFFFF}
    .lw-ask input{flex:1;min-width:0;background:#F5F7F9;color:#1C232B;border:1px solid rgba(28,35,43,0.31);border-radius:10px;padding:8px 10px;font:inherit;font-size:14px}
    .lw-ask form button{background:#0B57A4;color:#FFFFFF;border:0;border-radius:10px;padding:8px 14px;font:inherit;font-size:14px;font-weight:800;cursor:pointer}
  `;
  document.head.append(css);
  const btn = el("button", "lw-ask-btn"); btn.type = "button"; btn.setAttribute("translate", "no");
  const panel = el("section", "lw-ask"); panel.setAttribute("translate", "no"); panel.setAttribute("role", "dialog");
  const head = el("header"); const title = el("b"); const close = el("button"); close.type = "button";
  head.append(title, close);
  const log = el("div", "log"); log.setAttribute("aria-live", "polite");
  const form = el("form"); const input = el("input"); input.type = "text"; input.autocomplete = "off"; input.id = "lwAskInput";
  const send = el("button"); send.type = "submit";
  form.append(input, send);
  panel.append(head, log, form);
  document.body.append(btn, panel);
  const history = [];   // [question, lang-independent: re-answered on language change]
  const T = (k, v) => make(D, lang()).t(k, v);

  function chips() {
    const box = el("div"); box.append(el("div", "intro", T("as_try")));
    const c = el("div", "chips");
    ["as_q1", "as_q2", "as_q3", "as_q4", "as_q5", "as_q6", "as_q7", "as_q8"].forEach(k => {
      const b = el("button", "chip", T(k)); b.type = "button";
      b.addEventListener("click", () => ask(T(k)));
      c.append(b);
    });
    box.append(c);
    return box;
  }
  function bubble(a) {
    const b = el("div", "bot");
    (a.paras || []).forEach(p => b.append(el("div", "", p)));
    if (a.bullets && a.bullets.length) { const ul = el("ul"); a.bullets.forEach(x => ul.append(el("li", "", x))); b.append(ul); }
    (a.tail || []).forEach(p => b.append(el("div", "", p)));
    (a.links || []).forEach(l => { const x = el("a", "", l.label + " →"); x.href = l.href; b.append(x); });
    if (a.sources && a.sources.length) b.append(el("div", "src", T("as_data") + " " + a.sources.join("; ") + "."));
    b.dataset.kind = a.kind;
    return b;
  }
  function draw() {
    const L = lang();
    const ico = el("span", "ico"); ico.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.9-.9L3 21l1.9-5.1A8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5z"/></svg>'; btn.replaceChildren(ico, el("span", "lbl", T("as_btn"))); btn.setAttribute("aria-label", T("as_btn")); btn.querySelector(".ico").setAttribute("aria-hidden", "true");
    title.textContent = T("as_btn"); close.textContent = T("as_close");
    input.placeholder = T("as_placeholder"); input.setAttribute("aria-label", T("as_placeholder")); send.textContent = T("as_send");
    log.replaceChildren(el("div", "intro", T("as_intro")));
    history.forEach(q => {
      log.append(el("div", "me", q));
      const a = make(D, L).answer(q);
      log.append(bubble(a));
      if (a.suggest) log.append(chips());
    });
    if (!history.length) log.append(chips());
    log.scrollTop = log.scrollHeight;
  }
  function ask(q) {
    q = String(q || "").trim();
    if (!q) return;
    history.push(q);
    draw();
  }
  form.addEventListener("submit", e => { e.preventDefault(); ask(input.value); input.value = ""; input.focus(); });
  btn.addEventListener("click", () => { panel.classList.add("open"); btn.style.display = "none"; input.focus(); });
  close.addEventListener("click", () => { panel.classList.remove("open"); btn.style.display = ""; });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && panel.classList.contains("open")) close.click(); });
  document.addEventListener("lakewatch:lang", draw);
  root.LakeWatchAskPanel = { ask, open: () => btn.click() };
  draw();
})(typeof window !== "undefined" ? window : globalThis);
