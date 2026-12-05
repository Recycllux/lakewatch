// LakeWatch interface screens on top of the dashboard (index.html).
// Reads window.LAKEWATCH_DATA (data/bundle.js). Works offline and opened from disk.
//   17  map time slider: zone levels and chlorophyll for every day of the year
//   18  case review: Confirm / Dismiss / Send team, kept in this browser (review table format)
//   19  public view: is the lake safe today, zones, advice
//   19b subscribe to alerts and report what you see (with a photo), kept in this browser
//   20  researcher view: CSV downloads, methods, daily zone status explorer
//   21  the simulated SMS / e-mail alert of the case (footer link)
//   22  link to the monthly report (report.html, printable to PDF)
//   23  "SIMULATED DATA" badges on every screen
// Every string built here is registered with the page's translator in all six languages.
(() => {
  "use strict";
  const D = window.LAKEWATCH_DATA;
  if (!D || !D.ui) return;
  const U = D.ui;
  const LANGS = ["en", "ro", "el", "hr", "no", "cs"];

  // ---------- translation helpers ----------
  const register = row => {
    if (window.LakeWatchAddRows) window.LakeWatchAddRows([row]);
    else (window.LW_PENDING_ROWS = window.LW_PENDING_ROWS || []).push(row);
  };
  const fill = (tpl, vals, lang) =>
    tpl.replace(/\{(\w+)\}/g, (_, k) => {
      const v = vals[k];
      return v && typeof v === "object" ? v[lang] : v == null ? "" : String(v);
    });
  // T(key, values) -> English text, with its five translations registered
  const T = (key, vals = {}) => {
    const row = LANGS.map(l => fill(U[key][l], vals, l));
    register(row);
    return row[0];
  };
  // a value per language, to pass into T as a placeholder
  const per = key => U[key];
  const dateOf = (iso, withYear = true) => {
    const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
    const out = {};
    LANGS.forEach(l => { out[l] = `${d} ${U.months[l][m - 1]}${withYear ? " " + y : ""}`; });
    return out;
  };
  // always in lake time (Europe/Bucharest), whatever the computer's time zone
  const LAKE_TIME = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Bucharest", year: "numeric", month: "numeric",
    day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const dateTimeOf = date => {
    const p = Object.fromEntries(LAKE_TIME.formatToParts(date).map(x => [x.type, x.value]));
    const out = {};
    LANGS.forEach(l => { out[l] = `${Number(p.day)} ${U.months[l][Number(p.month) - 1]} ${p.hour}:${p.minute}`; });
    return out;
  };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  // ---------- styles (the page's CSS is precompiled, so these components bring their own) ----------
  const css = document.createElement("style");
  css.textContent = `
    .lw-badge{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-size:13px;font-weight:700;letter-spacing:.04em;white-space:nowrap;border:1px solid;cursor:help}
    .lw-badge.sim{background:rgba(245,158,11,.10);color:#fcd34d;border-color:rgba(251,191,36,.35)}
    .lw-badge.real{background:rgba(16,185,129,.10);color:#6ee7b7;border-color:rgba(52,211,153,.30)}
    .lw-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
    .lw-review{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:-6px}
    .lw-review .q{font-size:14px;font-weight:600;color:#94a3b8}
    .lw-btn{padding:6px 14px;border-radius:12px;font-size:15px;font-weight:700;border:1px solid;cursor:pointer;transition:background .15s}
    .lw-chip{padding:6px 14px;border-radius:12px;font-size:15px;font-weight:700;border:1px solid}
    .lw-btn.confirm,.lw-chip.confirm{background:rgba(244,63,94,.15);color:#fecdd3;border-color:rgba(244,63,94,.45)}
    .lw-btn.confirm:hover{background:rgba(244,63,94,.28)}
    .lw-btn.dismiss,.lw-chip.dismiss{background:#172030;color:#e2e8f0;border-color:rgba(255,255,255,.16)}
    .lw-btn.dismiss:hover{background:#1e293b}
    .lw-btn.send_team,.lw-chip.send_team{background:rgba(245,158,11,.15);color:#fde68a;border-color:rgba(245,158,11,.42)}
    .lw-btn.send_team:hover{background:rgba(245,158,11,.28)}
    .lw-note{font-size:14px;color:#64748b}
    .lw-undo{font-size:14px;font-weight:600;color:#cbd5e1;text-decoration:underline;text-underline-offset:2px;background:none;border:0;cursor:pointer}
    .lw-undo:hover{color:#fff}
    .lw-time{display:flex;align-items:center;gap:12px;padding:8px 12px;border-radius:12px;background:#172030;border:1px solid rgba(255,255,255,.10);flex-shrink:0}
    .lw-play{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:8px;font-size:14px;font-weight:700;background:#facc15;color:#0b111b;border:0;cursor:pointer;flex-shrink:0}
    .lw-time .t1{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#94a3b8;font-weight:600;line-height:1.2}
    .lw-time .t2{font-size:15px;font-weight:700;color:#fff;white-space:nowrap;line-height:1.3}
    .lw-track{flex:1;min-width:120px}
    .lw-track input{width:100%;accent-color:#facc15;cursor:pointer;margin:0}
    .lw-strip{height:6px;border-radius:999px;margin-top:3px}
    .lw-case{font-size:14px;font-weight:700;color:#fda4af;white-space:nowrap;flex-shrink:0;min-width:70px;text-align:right}
    .lw-jump{padding:5px 12px;border-radius:8px;font-size:14px;font-weight:700;border:1px solid rgba(244,63,94,.45);color:#fecdd3;background:rgba(244,63,94,.15);cursor:pointer;flex-shrink:0}
    .lw-jump:hover{background:rgba(244,63,94,.28)}
  `;
  document.head.appendChild(css);

  // ---------- 23: SIMULATED DATA badges ----------
  const badge = (key, tone) => {
    const b = el("span", "lw-badge " + (tone === "real" ? "real" : "sim"), T(key));
    b.title = T("simulated_tip");
    return b;
  };
  const addBadge = (anchor, key, tone, where = "append") => {
    if (!anchor) return;
    const b = badge(key, tone);
    if (where === "after") anchor.after(b); else anchor.append(b);
  };
  // tab 1: in the meta row of the case card
  const caseFile = document.querySelector('[data-lw="caseFile"]');
  if (caseFile) {
    const b = badge("simulated", "sim");
    b.style.marginLeft = "10px"; b.style.fontSize = "11px"; b.style.padding = "1px 8px";
    caseFile.append(b);
  }
  // tab 2: next to the satellite pass, which is real; the buoys are not
  const passPill = document.getElementById("mapPassMeta")?.parentElement;
  if (passPill) {
    const wrap = el("div", "lw-row");
    passPill.before(wrap);
    const simB = badge("simulated_buoys", "sim"), satOnly = badge("zg_satellite_only", "real");
    satOnly.style.display = "none";
    wrap.append(badge("real_satellite", "real"), simB, satOnly, passPill);
    // Zaghen has no buoys (simulated or not): say so instead
    const sync = () => {
      const zg = typeof currentLakeKey !== "undefined" && currentLakeKey === "Zaghen";
      simB.style.display = zg ? "none" : ""; satOnly.style.display = zg ? "" : "none";
    };
    document.querySelectorAll(".lake-pill").forEach(p => p.addEventListener("click", () => setTimeout(sync, 0)));
  }
  // tab 3: buoy header
  const camTime = document.querySelector('[data-lw="camTime"]')?.parentElement;
  if (camTime) addBadge(camTime, "simulated", "sim", "after");
  const probeHead = document.querySelector("#tab-buoy .dark-card:nth-child(2) .shrink-0");
  if (probeHead) {
    const wrap = el("div", "lw-row");
    wrap.style.justifyContent = "space-between";
    wrap.append(...probeHead.childNodes);
    probeHead.append(wrap);
    const inner = el("div"); wrap.prepend(inner);
    [...wrap.childNodes].slice(1).forEach(c => inner.append(c));
    wrap.append(badge("simulated", "sim"));
  }
  // tab 4: calibration card (buoy values are simulated)
  const calTitle = document.querySelector('[data-lw="calibSub"]')?.previousElementSibling;
  if (calTitle) { const b = badge("simulated", "sim"); b.style.marginLeft = "6px"; calTitle.append(b); }

  // ---------- 18: case review ----------
  const KEY = "lakewatch-reviews";
  const loadReviews = () => {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; }
  };
  const saveReviews = rows => { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) {} };
  const caseId = D.case.id;
  const currentRole = () => {
    const chips = [...document.querySelectorAll(".role-chip")];
    const i = chips.findIndex(c => c.classList.contains("active"));
    return ["Manager", "Researcher", "Public"][i < 0 ? 0 : i];
  };
  const actionBox = document.querySelector('[data-lw="caseAction"]')?.closest(".rounded-2xl");
  if (actionBox) {
    const row = el("div", "lw-review");
    actionBox.after(row);
    const render = () => {
      row.replaceChildren();
      const mine = loadReviews().filter(r => r.case_id === caseId).concat(D.reviews || []);
      const last = mine.sort((a, b) => a.reviewed_at < b.reviewed_at ? 1 : -1)[0];
      if (!last) {
        row.append(el("span", "q", T("review_q", { id: caseId })));
        ["confirm", "dismiss", "send_team"].forEach(code => {
          const b = el("button", "lw-btn " + code, T(code));
          b.type = "button";
          b.addEventListener("click", () => {
            const now = new Date();
            const rows = loadReviews();
            rows.push({ id: `rev-${caseId}-${now.getTime()}`, case_id: caseId, reviewed_at: now.toISOString().slice(0, 19) + "Z",
                        reviewer: currentRole(), decision: code, comment: null });
            saveReviews(rows);
            render();
          });
          row.append(b);
        });
        return;
      }
      const chip = el("span", "lw-chip " + last.decision,
        T("did_" + last.decision, { who: per(last.reviewer) || last.reviewer, date: dateTimeOf(new Date(last.reviewed_at)) }));
      row.append(chip, el("span", "lw-note", T("saved_here")));
      if (String(last.id).startsWith("rev-")) {
        const undo = el("button", "lw-undo", T("undo"));
        undo.type = "button";
        undo.addEventListener("click", () => { saveReviews(loadReviews().filter(r => r.id !== last.id)); render(); });
        row.append(undo);
      }
    };
    render();
  }

  // ---------- 17: map time slider ----------
  // one slider per lake with a history: Brateș (satellite + buoys) and Zaghen (satellite only)
  const mapBox = document.getElementById("realLakeMap")?.parentElement;
  const sliders = {};
  const makeSlider = (lakeKey, TL, withCase, zoneKey) => {
    const brates = typeof LAKES_DATA !== "undefined" && LAKES_DATA[lakeKey];
    if (!TL || !brates || !brates.zoneShapes || !mapBox) return;
    const base = {
      shapes: brates.zoneShapes.map(z => Object.assign({}, z)),
      zones: brates.zones.map(z => Object.assign({}, z)),
      legend: brates.legend.map(x => Object.assign({}, x)),
      passMeta: brates.passMeta
    };
    const LEVEL = { r: "red", y: "amber", g: "green", u: "unknown" };
    const WORD = { r: "RED", y: "AMBER", g: "GREEN", u: "UNKNOWN" };
    const SYM = { r: "▲", y: "■", g: "●", u: "○" };
    const STROKE = { r: "#f43f5e", y: "#f59e0b", g: "#10b981", u: "#64748b" };
    const TEXT = { r: "text-rose-400", y: "text-amber-400", g: "text-emerald-400", u: "text-slate-400" };
    const BAR = { r: "#f43f5e", y: "#f59e0b", g: "#10b981", u: "#334155" };
    const STOPS = [[2, [0x1d, 0x4e, 0xd8]], [10, [0x0d, 0x94, 0x88]], [25, [0xea, 0xb3, 0x08]], [60, [0xf4, 0x3f, 0x5e]]];
    const chlColor = v => {
      v = Math.max(2, Math.min(60, v));
      for (let k = 0; k < STOPS.length - 1; k++) {
        const [a, ca] = STOPS[k], [b, cb] = STOPS[k + 1];
        if (v <= b) {
          const f = (Math.log(v) - Math.log(a)) / (Math.log(b) - Math.log(a));
          return "#" + ca.map((x, j) => Math.round(x + (cb[j] - x) * f).toString(16).padStart(2, "0")).join("");
        }
      }
      return "#f43f5e";
    };
    const worst = lv => lv.includes("r") ? "r" : lv.includes("y") ? "y" : lv.includes("g") ? "g" : "u";

    // the strip: one coloured slice per day, worst zone of that day
    const n = TL.days.length;
    const bar = el("div", "lw-strip");
    const stops = TL.levels.map((lv, i) => `${BAR[worst(lv)]} ${(i / n * 100).toFixed(2)}% ${((i + 1) / n * 100).toFixed(2)}%`);
    bar.style.background = `linear-gradient(90deg, ${stops.join(", ")})`;

    const box = el("div", "lw-time");
    const play = el("button", "lw-play");
    play.type = "button";
    const playIcon = el("span", "", "▶"), playText = el("span", "", T("play"));
    play.append(playIcon, playText);
    const label = el("div");
    label.style.flexShrink = "0";
    const title = el("div", "t1", T("time_title"));
    const dayEl = el("div", "t2");
    label.append(title, dayEl);
    const track = el("div", "lw-track");
    const range = el("input");
    Object.assign(range, { type: "range", min: 0, max: n - 1, step: 1, value: TL.start_index });
    range.setAttribute("aria-label", T("time_title"));
    track.append(range, bar);
    const caseEl = el("span", "lw-case");
    const jump = el("button", "lw-jump", withCase ? T("jump_case", { id: caseId }) : T("jump_now", { date: dateOf(TL.days[TL.start_index], false) }));
    jump.type = "button";
    box.append(play, label, track, caseEl, jump);
    mapBox.before(box);

    const legendHtml = legend => legend.map(item => `
          <div class="flex items-center gap-2.5">
            <span class="${item.color} font-bold">${item.symbol} ${item.level}</span>
            <span class="text-slate-400">${item.zone}</span>
          </div>`).join("");

    const apply = i => {
      if (i === TL.start_index) {
        brates.zoneShapes = base.shapes; brates.zones = base.zones; brates.legend = base.legend; brates.passMeta = base.passMeta;
      } else {
        const lv = TL.levels[i], month = Number(TL.days[i].slice(5, 7));
        brates.zoneShapes = base.shapes.map((z, k) => {
          const v = TL.chl[i][k];
          return Object.assign({}, z, { fill: v == null ? "#334155" : chlColor(v), fillOpacity: v == null ? 0.12 : 0.42, stroke: STROKE[lv[k]] });
        });
        brates.zones = base.zones.map((z, k) => {
          const code = TL.zones[k], v = TL.chl[i][k], s = TL.scores[i][k];
          let detail = v == null ? T("no clear view")
            : T("chl_detail", { v: v.toFixed(1), u: (TL.usual[code][month - 1] || 0).toFixed(1) });
          if (s != null) detail += " · " + T("score", { s: s.toFixed(1) });
          return Object.assign({}, z, { level: LEVEL[lv[k]], text: `${SYM[lv[k]]} ${T(zoneKey + code)}`, detail });
        });
        brates.legend = TL.zones.map((code, k) => ({
          level: T(WORD[lv[k]]), symbol: SYM[lv[k]], color: TEXT[lv[k]], zone: T(zoneKey + code)
        }));
        brates.passMeta = "Sentinel-2 chlorophyll-a · 20 m pixels · " +
          (TL.pass[i] ? T("pass_on", { date: dateOf(TL.pass[i]) }) : T("no_pass"));
      }
      dayEl.textContent = (() => { const d = dateOf(TL.days[i]); register(LANGS.map(l => d[l])); return d.en; })();
      caseEl.textContent = TL.case[i] ? T("case_on_day", { id: TL.case[i] }) : "";
      if (typeof currentLakeKey !== "undefined" && currentLakeKey === lakeKey) {
        const pm = document.getElementById("mapPassMeta");
        if (pm) pm.textContent = brates.passMeta;
        const lg = document.getElementById("mapZoneLegend");
        if (lg) lg.innerHTML = legendHtml(brates.legend);
        if (typeof leafletMap !== "undefined" && leafletMap) drawSatLayer(brates);
      }
    };

    let timer = null;
    const stop = () => {
      clearInterval(timer); timer = null;
      playIcon.textContent = "▶"; playText.textContent = T("play");
    };
    play.addEventListener("click", () => {
      if (timer) return stop();
      let i = Number(range.value);
      if (i >= n - 1) i = 0;
      playIcon.textContent = "❚❚"; playText.textContent = T("pause");
      timer = setInterval(() => {
        // jump from one satellite pass to the next, so every frame shows new data
        let j = i + 1;
        while (j < n - 1 && TL.pass[j] !== TL.days[j]) j++;
        if (j >= n - 1) { range.value = n - 1; apply(n - 1); return stop(); }
        i = j; range.value = i; apply(i);
      }, 650);
    });
    range.addEventListener("input", () => { stop(); apply(Number(range.value)); });
    jump.addEventListener("click", () => { stop(); range.value = TL.start_index; apply(TL.start_index); });

    sliders[lakeKey] = { box, stop, refresh: () => { if (Number(range.value) !== TL.start_index) apply(Number(range.value)); } };
    apply(TL.start_index);
  };
  makeSlider("Brateș", D.timeline, true, "zone_");
  if (D.lakes && D.lakes.zaghen) makeSlider("Zaghen", D.lakes.zaghen.timeline, false, "zg_zone_");
  // show the slider of the lake on the map; lakes without a history have none
  const showSlider = () => Object.entries(sliders).forEach(([k, sl]) => {
    const on = typeof currentLakeKey !== "undefined" && currentLakeKey === k;
    sl.box.style.display = on ? "" : "none";
    if (on) sl.refresh(); else sl.stop();
  });
  document.querySelectorAll(".lake-pill").forEach(p => p.addEventListener("click", () => setTimeout(showSlider, 0)));
  showSlider();

  // ---------- 19 / 19b / 20: Public and Researcher views (the role chips switch views) ----------
  const lang = () => (window.LakeWatchLang ? window.LakeWatchLang() : "EN").toLowerCase();
  const tr = (key, vals = {}) => fill(U[key][lang()] || U[key].en, vals, lang());
  const store = {
    get: k => { try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch (e) { return []; } },
    set: (k, rows) => { try { localStorage.setItem(k, JSON.stringify(rows)); return true; } catch (e) { return false; } }
  };
  const SUBS = "lakewatch-subscriptions", REPS = "lakewatch-reports";
  const LAKE_ID = "brates";
  const ZCODES = (D.timeline && D.timeline.zones) || [];
  const zoneId = code => code ? `${LAKE_ID}-${code.toLowerCase()}` : null;
  const codeOf = id => id ? id.split("-").pop().toUpperCase() : null;
  const csvText = (cols, rows) => [cols.join(",")].concat(rows.map(r => cols.map(c => {
    const v = r[c] == null ? "" : String(r[c]);
    return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  }).join(","))).join("\n") + "\n";
  const download = (name, text) => {
    const a = el("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  // the time the dashboard shows, in lake time (as_of_local is "YYYY-MM-DD HH:MM")
  const asOfLocal = () => {
    const [d, hm] = (D.as_of_local || D.as_of.slice(0, 16).replace("T", " ")).split(" ");
    const out = dateOf(d, false);
    LANGS.forEach(l => { out[l] += " " + hm; });
    return out;
  };
  const placeholders = []; // [element, key]: placeholder attributes follow the language
  const setPh = (input, key) => { placeholders.push([input, key]); input.placeholder = tr(key); };
  document.addEventListener("lakewatch:lang", () => placeholders.forEach(([e, k]) => { e.placeholder = tr(k); }));

  const vcss = document.createElement("style");
  vcss.textContent = `
    .lw-view{display:none;height:100%;min-height:0;min-width:0;gap:16px;grid-template-columns:1fr;animation:fadeIn .2s ease-out}
    @media (min-width:1024px){.lw-view{grid-template-columns:1.1fr 1fr}}
    html.lw-v-public #lw-public,html.lw-v-research #lw-research{display:grid}
    html.lw-v-public .tab-panel,html.lw-v-research .tab-panel{display:none!important}
    html.lw-v-public [role=tablist],html.lw-v-research [role=tablist]{display:none!important}
    @media (max-width:767px){#roleChips{display:flex!important}}
    @media (max-width:1023px){.lw-view{height:auto}}
    .lw-view>.dark-card{min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:20px 22px;display:flex;flex-direction:column;gap:14px}
    .lw-eye{font-size:13px;font-weight:700;letter-spacing:.08em;color:#94a3b8}
    .lw-h1{font-size:28px;font-weight:800;color:#fff;line-height:1.15;margin:2px 0 0}
    .lw-h2{font-size:18px;font-weight:700;color:#fff;margin:0}
    .lw-p{font-size:15px;color:#cbd5e1;line-height:1.45;margin:0}
    .lw-status{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:14px;border:1px solid}
    .lw-status.y{background:rgba(245,158,11,.12);border-color:rgba(245,158,11,.45)}
    .lw-status.g{background:rgba(16,185,129,.12);border-color:rgba(16,185,129,.45)}
    .lw-status .big{font-size:24px;font-weight:800}
    .lw-status.y .big{color:#fcd34d}.lw-status.g .big{color:#6ee7b7}
    .lw-svgmap{width:100%;max-height:300px;background:#0d1520;border-radius:14px;border:1px solid rgba(255,255,255,.08)}
    .lw-svgmap text{font:800 30px Inter Variable,Inter,sans-serif;fill:#fff;paint-order:stroke;stroke:#0b111b;stroke-width:6px}
    .lw-key{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:14px;color:#cbd5e1}
    .lw-key i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
    .lw-zl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:15px}
    .lw-zl b{font-weight:700}
    .lw-adv{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px;font-size:15px;color:#e2e8f0}
    .lw-box{padding:14px 16px;border-radius:14px;background:#172030;border:1px solid rgba(255,255,255,.10);display:flex;flex-direction:column;gap:10px}
    .lw-in{background:#0d1520;border:1px solid rgba(255,255,255,.16);border-radius:10px;padding:8px 10px;font-size:15px;color:#fff;min-width:0}
    .lw-in:focus{outline:2px solid #facc15;outline-offset:1px}
    select.lw-in{cursor:pointer}
    textarea.lw-in{resize:vertical;min-height:54px;font-family:inherit}
    .lw-go{padding:8px 16px;border-radius:10px;font-size:15px;font-weight:700;background:#facc15;color:#0b111b;border:0;cursor:pointer}
    .lw-go:hover{background:#fde047}
    .lw-pick{padding:6px 12px;border-radius:999px;font-size:14px;font-weight:600;background:#0d1520;color:#cbd5e1;border:1px solid rgba(255,255,255,.16);cursor:pointer}
    .lw-pick[aria-pressed=true]{background:rgba(250,204,21,.16);color:#fde68a;border-color:rgba(250,204,21,.55)}
    .lw-file{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:10px;font-size:14px;font-weight:600;color:#e2e8f0;border:1px dashed rgba(255,255,255,.3);cursor:pointer}
    .lw-file input{display:none}
    .lw-filt label.lw-file{flex-direction:row;align-items:center;font-size:14px;color:#e2e8f0;padding:9px 12px}
    .lw-thumb{width:56px;height:56px;object-fit:cover;border-radius:8px;border:1px solid rgba(255,255,255,.16)}
    .lw-msg{font-size:14px;font-weight:600}
    .lw-msg.ok{color:#6ee7b7}.lw-msg.bad{color:#fda4af}
    .lw-list{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none}
    .lw-list li{display:flex;align-items:center;gap:10px;font-size:14px;color:#cbd5e1}
    .lw-list li .grow{flex:1;min-width:0}
    .lw-files a{color:#fde68a;font-weight:700;text-decoration:underline;text-underline-offset:2px;word-break:break-all}
    .lw-files li{align-items:flex-start;flex-direction:column;gap:2px}
    .lw-filt{display:flex;flex-wrap:wrap;align-items:end;gap:10px}
    .lw-filt label{display:flex;flex-direction:column;gap:3px;font-size:13px;color:#94a3b8;font-weight:600}
    .lw-filt label.cb{flex-direction:row;align-items:center;gap:6px;font-size:14px;color:#cbd5e1}
    .lw-tbl{flex:1;min-height:160px;overflow:auto;border-radius:10px;border:1px solid rgba(255,255,255,.10)}
    .lw-tbl table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}
    .lw-tbl th{position:sticky;top:0;background:#172030;color:#94a3b8;text-align:left;font-weight:600;padding:6px 10px}
    .lw-tbl td{padding:4px 10px;border-top:1px solid rgba(255,255,255,.06);color:#e2e8f0;white-space:nowrap}
    .lw-r{color:#fda4af}.lw-y{color:#fcd34d}.lw-g{color:#6ee7b7}.lw-u{color:#94a3b8}
  `;
  document.head.appendChild(vcss);

  const mainEl = document.querySelector("main");
  const roleChips = [...document.querySelectorAll(".role-chip")];
  if (mainEl && D.timeline && roleChips.length === 3) {
    const TLv = D.timeline, si = TLv.start_index;
    const lvNow = TLv.levels[si];
    const PUB = { r: "pub_zone_r", y: "pub_zone_y", g: "pub_zone_g", u: "pub_zone_u" };
    const FILL = { r: "#f43f5e", y: "#f59e0b", g: "#10b981", u: "#475569" };
    const LVW = { r: "RED", y: "AMBER", g: "GREEN", u: "UNKNOWN" };
    const LVEN = { r: "red", y: "amber", g: "green", u: "unknown" };
    const card = () => el("div", "dark-card");
    // an icon and a translated label as separate nodes, so the label is matched exactly
    const iconText = (tag, cls, icon, key) => {
      const e = el(tag, cls);
      e.append(el("span", "", icon), el("span", "", T(key)));
      e.style.display = e.style.display || "inline-flex"; e.style.gap = "8px"; e.style.alignItems = "center";
      return e;
    };
    const field = (labelKey, control) => {
      const l = el("label"); l.style.cssText = "display:flex;flex-direction:column;gap:4px;font-size:13px;color:#94a3b8;font-weight:600;flex:1;min-width:150px";
      l.append(el("span", "", T(labelKey)), control);
      return l;
    };
    const zoneSelect = (firstKey, withEmpty = true) => {
      const s = el("select", "lw-in");
      if (withEmpty) s.append(Object.assign(el("option", "", T(firstKey)), { value: "" }));
      ZCODES.forEach(c => s.append(Object.assign(el("option", "", `${c} · ${T("zone_" + c)}`), { value: c })));
      return s;
    };
    const fmtLocal = iso => dateTimeOf(new Date(iso));
    const textOf = obj => { register(LANGS.map(l => obj[l])); return obj.en; };

    // ----- 19: public view -----
    const pub = el("section", "lw-view"); pub.id = "lw-public";
    const pL = card(), pR = card();
    pub.append(pL, pR);
    const anyBad = /[ry]/.test(lvNow);
    pL.append(el("div", "lw-eye", T("pub_eyebrow")), el("h2", "lw-h1", T("pub_title")));
    const st = el("div", "lw-status " + (anyBad ? "y" : "g"));
    const stTxt = el("div");
    stTxt.append(el("div", "big", T(anyBad ? "pub_status_amber" : "pub_status_green")),
                 el("div", "lw-note", T("pub_updated", { date: asOfLocal() })));
    st.append(el("span", "", anyBad ? "⚠️" : "✅"), stTxt);
    st.firstChild.style.fontSize = "30px";
    pL.append(st);

    // the lake drawn from the zone outlines
    const shapes = (D.lake && D.lake.zoneShapes) || [];
    if (shapes.length === ZCODES.length) {
      const pts = shapes.flatMap(z => z.latlngs);
      const lat0 = pts.reduce((a, p) => a + p[0], 0) / pts.length;
      const kx = Math.cos(lat0 * Math.PI / 180);
      const xs = pts.map(p => p[1] * kx), ys = pts.map(p => -p[0]);
      const x0 = Math.min(...xs), y0 = Math.min(...ys);
      const sc = 600 / (Math.max(...xs) - x0);
      const H = Math.round((Math.max(...ys) - y0) * sc);
      const P = ([la, ln]) => `${((ln * kx - x0) * sc + 10).toFixed(1)},${((-la - y0) * sc + 10).toFixed(1)}`;
      const NS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", `0 0 620 ${H + 20}`);
      svg.setAttribute("class", "lw-svgmap");
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", T("pub_map"));
      shapes.forEach((z, k) => {
        const poly = document.createElementNS(NS, "polygon");
        poly.setAttribute("points", z.latlngs.map(P).join(" "));
        poly.setAttribute("fill", FILL[lvNow[k]]); poly.setAttribute("fill-opacity", ".55");
        poly.setAttribute("stroke", "#0b111b"); poly.setAttribute("stroke-width", "2");
        svg.append(poly);
      });
      (D.lake.zones || []).forEach((z, k) => {
        if (!z.coords) return;
        const [x, y] = P(z.coords).split(",").map(Number);
        const t = document.createElementNS(NS, "text");
        t.setAttribute("x", x); t.setAttribute("y", y); t.setAttribute("text-anchor", "middle");
        t.textContent = ZCODES[k];
        svg.append(t);
      });
      pL.append(el("div", "lw-h2", T("pub_map")), svg);
    }
    const zl = el("div", "lw-zl");
    ZCODES.forEach((c, k) => {
      const lv = lvNow[k];
      const b = el("b", "lw-" + lv, T(PUB[lv]));
      zl.append(el("span", "", `${c} · ${T("zone_" + c)}`), b);
    });
    pL.append(zl);
    pL.append(el("div", "lw-h2", T("pub_advice")));
    const adv = el("ul", "lw-adv");
    (anyBad ? ["adv_1", "adv_2", "adv_3"] : ["adv_ok"]).forEach(k => adv.append(el("li", "", T(k))));
    pL.append(adv);

    // ----- 19b: subscribe -----
    const subBox = el("div", "lw-box");
    subBox.append(iconText("div", "lw-h2", "🔔", "sub_title"), el("p", "lw-p", T("sub_text")));
    const sRow = el("div", "lw-filt");
    const contact = el("input", "lw-in"); contact.type = "text"; contact.autocomplete = "email";
    setPh(contact, "sub_contact");
    const where = zoneSelect("whole_lake");
    const sBtn = el("button", "lw-go", T("sub_btn")); sBtn.type = "button";
    sRow.append(field("sub_contact", contact), field("sub_where", where), sBtn);
    const sMsg = el("div", "lw-msg");
    const sList = el("ul", "lw-list");
    subBox.append(sRow, sMsg, sList, el("div", "lw-note", T("demo_note")));
    const whereText = code => code ? `${code} · ${T("zone_" + code)}` : T("whole_lake");
    const wherePer = code => code ? Object.fromEntries(LANGS.map(l => [l, `${code} · ${U["zone_" + code][l]}`])) : per("whole_lake");
    const renderSubs = () => {
      sList.replaceChildren();
      store.get(SUBS).forEach(r => {
        const li = el("li");
        li.append(el("span", "grow", T("sub_done", { contact: r.contact, where: wherePer(codeOf(r.zone_id)) })));
        const rm = el("button", "lw-undo", T("remove")); rm.type = "button";
        rm.addEventListener("click", () => { store.set(SUBS, store.get(SUBS).filter(x => x.id !== r.id)); renderSubs(); });
        li.append(rm); sList.append(li);
      });
    };
    sBtn.addEventListener("click", () => {
      const v = contact.value.trim();
      const isMail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      const isPhone = /^\+?[\d\s().-]{7,20}$/.test(v) && v.replace(/\D/g, "").length >= 7;
      if (!isMail && !isPhone) { sMsg.className = "lw-msg bad"; sMsg.textContent = T("sub_bad"); return; }
      const now = new Date();
      store.set(SUBS, store.get(SUBS).concat([{ id: `sub-${now.getTime()}`, lake_id: LAKE_ID, zone_id: zoneId(where.value),
        channel: isMail ? "email" : "sms", contact: v, created_at: now.toISOString().slice(0, 19) + "Z" }]));
      contact.value = ""; sMsg.textContent = ""; renderSubs();
    });
    renderSubs();

    // ----- 19b: report what you see -----
    const KINDS = [["green_water", "rep_green"], ["scum", "rep_scum"], ["dead_fish", "rep_fish"], ["smell", "rep_smell"], ["other", "rep_other"]];
    const rBox = el("div", "lw-box");
    rBox.append(iconText("div", "lw-h2", "📷", "rep_title"));
    const kinds = el("div", "lw-row");
    let kind = null;
    KINDS.forEach(([code, key]) => {
      const b = el("button", "lw-pick", T(key)); b.type = "button"; b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => {
        kind = code;
        kinds.querySelectorAll(".lw-pick").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      });
      kinds.append(b);
    });
    const rWhere = zoneSelect("whole_lake");
    const fileLbl = el("label", "lw-file");
    const file = el("input"); file.type = "file"; file.accept = "image/*"; file.setAttribute("capture", "environment");
    fileLbl.append(el("span", "", "＋"), el("span", "", T("rep_photo")), file);
    const thumb = el("img", "lw-thumb"); thumb.alt = ""; thumb.style.display = "none";
    let photo = null;
    file.addEventListener("change", () => {
      const f = file.files && file.files[0];
      if (!f) return;
      const img = new Image();
      img.onload = () => {
        // keep the photo small: at most 640 px, JPEG
        const k = Math.min(1, 640 / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        photo = c.toDataURL("image/jpeg", 0.72);
        thumb.src = photo; thumb.style.display = "";
        URL.revokeObjectURL(img.src);
      };
      img.src = URL.createObjectURL(f);
    });
    const pRow = el("div", "lw-filt");
    pRow.append(field("sub_where", rWhere), fileLbl, thumb);
    const comment = el("textarea", "lw-in"); setPh(comment, "rep_comment");
    const rBtn = el("button", "lw-go", T("rep_send")); rBtn.type = "button"; rBtn.style.alignSelf = "flex-start";
    const rMsg = el("div", "lw-msg");
    const mineTitle = el("div", "lw-eye", T("rep_mine"));
    const rList = el("ul", "lw-list");
    rBox.append(kinds, pRow, comment, rBtn, rMsg, mineTitle, rList, el("div", "lw-note", T("demo_note")));
    const kindKey = Object.fromEntries(KINDS);
    const renderReps = () => {
      rList.replaceChildren();
      const rows = store.get(REPS).slice().reverse();
      mineTitle.style.display = rows.length ? "" : "none";
      rows.forEach(r => {
        const li = el("li");
        if (r.photo) { const t = el("img", "lw-thumb"); t.src = r.photo; t.alt = ""; li.append(t); }
        const txt = el("span", "grow");
        txt.append(el("b", "", T(kindKey[r.kind])), el("span", "", " · "), el("span", "", whereText(codeOf(r.zone_id))),
                   el("span", "", " · "), el("span", "", textOf(fmtLocal(r.reported_at))));
        if (r.comment) { const c = el("div", "lw-note", r.comment); c.setAttribute("translate", "no"); txt.append(c); }
        const rm = el("button", "lw-undo", T("remove")); rm.type = "button";
        rm.addEventListener("click", () => { store.set(REPS, store.get(REPS).filter(x => x.id !== r.id)); renderReps(); });
        li.append(txt, rm); rList.append(li);
      });
    };
    rBtn.addEventListener("click", () => {
      if (!kind) { rMsg.className = "lw-msg bad"; rMsg.textContent = T("rep_pick"); return; }
      const now = new Date();
      const row = { id: `rep-${now.getTime()}`, lake_id: LAKE_ID, zone_id: zoneId(rWhere.value),
        reported_at: now.toISOString().slice(0, 19) + "Z", kind, comment: comment.value.trim() || null, photo };
      let ok = store.set(REPS, store.get(REPS).concat([row]));
      if (!ok && photo) ok = store.set(REPS, store.get(REPS).concat([Object.assign(row, { photo: null })]));
      kind = null; photo = null; comment.value = ""; file.value = ""; thumb.style.display = "none";
      kinds.querySelectorAll(".lw-pick").forEach(x => x.setAttribute("aria-pressed", "false"));
      rMsg.className = "lw-msg ok"; rMsg.textContent = T("rep_thanks");
      renderReps();
    });
    renderReps();
    pR.append(subBox, rBox);

    // ----- 20: researcher view -----
    const res = el("section", "lw-view"); res.id = "lw-research";
    const qL = card(), qR = card();
    res.append(qL, qR);
    qL.append(el("div", "lw-eye", T("res_eyebrow")), el("h2", "lw-h1", T("res_title")), el("div", "lw-h2", T("res_files")));
    const files = el("ul", "lw-list lw-files");
    (D.exports || []).forEach(x => {
      const name = x.file.split("/").pop();
      const li = el("li");
      const a = el("a", "", name); a.href = x.file; a.setAttribute("download", name); a.setAttribute("translate", "no");
      const d = el("span", "lw-note");
      d.textContent = (U["exp_" + name] ? T("exp_" + name) : x.description) + " · " + T("res_rows", { n: x.rows.toLocaleString("en-US") });
      li.append(a, d); files.append(li);
    });
    qL.append(files);
    const localBtn = iconText("button", "lw-btn dismiss", "⬇", "res_local"); localBtn.type = "button";
    localBtn.style.alignSelf = "flex-start";
    localBtn.addEventListener("click", () => {
      const rows = store.get(KEY).map(r => ({ table: "review", id: r.id, case_id: r.case_id, time: r.reviewed_at, what: r.decision, who: r.reviewer, comment: r.comment }))
        .concat(store.get(REPS).map(r => ({ table: "citizen_report", id: r.id, zone_id: r.zone_id, time: r.reported_at, what: r.kind, comment: r.comment, has_photo: r.photo ? "yes" : "no" })));
      download("lakewatch-local.csv", csvText(["table", "id", "case_id", "zone_id", "time", "what", "who", "comment", "has_photo"], rows));
    });
    qL.append(localBtn, el("div", "lw-h2", T("res_methods")));
    const meth = el("ul", "lw-adv");
    ["m_sat", "m_score", "m_sim", "m_docs"].forEach(k => meth.append(el("li", "", T(k))));
    qL.append(meth);
    const nl = el("a", "lw-go", T("rep_new_lake") + " →"); nl.href = "new-lake.html";
    nl.style.alignSelf = "flex-start"; nl.style.textDecoration = "none";
    qL.append(nl);

    // daily zone status explorer
    qR.append(el("div", "lw-h2", T("res_explore")));
    const days = TLv.days;
    const from = el("input", "lw-in"), to = el("input", "lw-in");
    [from, to].forEach(i => { i.type = "date"; i.min = days[0]; i.max = days[days.length - 1]; });
    from.value = days[Math.max(0, si - 30)]; to.value = days[si];
    const zSel = zoneSelect("res_all");
    const passOnly = el("input"); passOnly.type = "checkbox"; passOnly.checked = true;
    const cbl = el("label", "cb"); cbl.append(passOnly, el("span", "", T("res_only_pass")));
    const filt = el("div", "lw-filt");
    filt.append(field("res_from", from), field("res_to", to), field("res_zone", zSel), cbl);
    const count = el("div", "lw-note");
    const tbl = el("div", "lw-tbl");
    const dl = iconText("button", "lw-go", "⬇", "res_dl"); dl.type = "button"; dl.style.alignSelf = "flex-start";
    qR.append(filt, count, tbl, dl);
    const WORDS = Object.fromEntries(Object.entries(LVW).map(([k, w]) => [k, T(w)]));
    const HEAD = ["col_day", "res_zone", "col_level", "col_score", "col_chl", "col_case"].map(k => T(k));
    const rowsNow = () => {
      const out = [];
      days.forEach((d, i) => {
        if (d < from.value || d > to.value) return;
        if (passOnly.checked && TLv.pass[i] !== d) return;
        ZCODES.forEach((c, k) => {
          if (zSel.value && zSel.value !== c) return;
          out.push({ day: d, zone_id: zoneId(c), zone: c, lv: TLv.levels[i][k], level: LVEN[TLv.levels[i][k]],
            score: TLv.scores[i][k], chl_ug_l: TLv.chl[i][k], satellite_day: TLv.pass[i], case_id: TLv.case[i] });
        });
      });
      return out;
    };
    const renderTable = () => {
      const rows = rowsNow();
      count.textContent = T("res_match", { n: rows.length.toLocaleString("en-US") });
      const t = el("table");
      const hr = el("tr"); HEAD.forEach(h => hr.append(el("th", "", h)));
      const th = el("thead"); th.append(hr); t.append(th);
      const tb = el("tbody");
      rows.slice().reverse().slice(0, 300).forEach(r => {
        const tr_ = el("tr");
        tr_.append(el("td", "", r.day), el("td", "", r.zone), el("td", "lw-" + r.lv, WORDS[r.lv]),
          el("td", "", r.score == null ? "–" : r.score.toFixed(2)), el("td", "", r.chl_ug_l == null ? "–" : r.chl_ug_l.toFixed(1)),
          el("td", "", r.case_id || ""));
        tb.append(tr_);
      });
      t.append(tb); tbl.replaceChildren(t);
    };
    [from, to, zSel, passOnly].forEach(i => i.addEventListener("change", renderTable));
    dl.addEventListener("click", () => download(`zone_status_${from.value}_${to.value}.csv`,
      csvText(["day", "zone_id", "level", "score", "chl_ug_l", "satellite_day", "case_id"], rowsNow())));
    renderTable();

    mainEl.append(pub, res);

    // ----- switching -----
    const VIEWS = ["manager", "research", "public"];
    const show = v => {
      const root = document.documentElement;
      root.classList.toggle("lw-v-public", v === "public");
      root.classList.toggle("lw-v-research", v === "research");
      if (v === "public") { renderSubs(); renderReps(); }
      if (v === "manager" && typeof leafletMap !== "undefined" && leafletMap) setTimeout(() => leafletMap.invalidateSize(), 40);
      const h = v === "manager" ? "" : "#" + v;
      if (location.hash !== h) history.replaceState(null, "", h || location.pathname + location.search);
    };
    roleChips.forEach((c, i) => c.addEventListener("click", () => show(VIEWS[i])));
    const fromHash = () => {
      const i = VIEWS.indexOf(location.hash.slice(1));
      if (i > 0 && !roleChips[i].classList.contains("active")) roleChips[i].click();
    };
    window.addEventListener("hashchange", fromHash);
    fromHash();
  }

  // ---------- 21 / 22: the alert that was sent, and the monthly report ----------
  const footer = document.querySelector('[data-lw="footerAlert"]');
  if (footer && D.alerts && D.cases) {
    const acss = document.createElement("style");
    acss.textContent = `
      .lw-flink{background:none;border:0;padding:0;color:#cbd5e1;font:inherit;cursor:pointer;text-decoration:underline;text-decoration-color:rgba(203,213,225,.4);text-underline-offset:3px}
      .lw-flink:hover{color:#fff}
      dialog.lw-dlg{margin:auto;background:#111824;color:#e2e8f0;border:1px solid rgba(255,255,255,.14);border-radius:18px;padding:0;width:min(880px,94vw);max-height:90vh}
      dialog.lw-dlg::backdrop{background:rgba(2,6,12,.7)}
      .lw-dlg .in{padding:22px 24px;display:flex;flex-direction:column;gap:16px;overflow-y:auto;max-height:90vh}
      .lw-dlg .hd{display:flex;align-items:center;justify-content:space-between;gap:12px}
      .lw-dlg .two{display:grid;grid-template-columns:1fr;gap:16px}
      @media (min-width:760px){.lw-dlg .two{grid-template-columns:300px 1fr}}
      .lw-phone{background:#0b111b;border:1px solid rgba(255,255,255,.14);border-radius:26px;padding:18px 14px 22px;display:flex;flex-direction:column;gap:8px}
      .lw-phone .who{font-size:13px;color:#94a3b8;text-align:center}
      .lw-bubble{background:#1f2937;border-radius:16px 16px 16px 4px;padding:10px 12px;font-size:15px;line-height:1.4;color:#f8fafc}
      .lw-mail{background:#f8fafc;color:#0f172a;border-radius:14px;padding:16px 18px;display:flex;flex-direction:column;gap:8px;font-size:15px;line-height:1.45}
      .lw-mail .meta{font-size:13px;color:#475569;border-bottom:1px solid #e2e8f0;padding-bottom:8px}
      .lw-mail .subj{font-weight:700;font-size:16px}
      .lw-mail a{color:#1d4ed8;font-weight:600}
      .lw-hist{width:100%;border-collapse:collapse;font-size:14px}
      .lw-hist td{padding:5px 8px;border-top:1px solid rgba(255,255,255,.07);white-space:nowrap}
      .lw-hist tr.cur td{color:#fde68a;font-weight:600}
    `;
    document.head.appendChild(acss);
    // the English source (the page may already be translated when this runs)
    const [first, second] = ((D.text && D.text.footerAlert) || footer.textContent).split(" · ");
    const openBtn = el("button", "lw-flink", first); openBtn.type = "button";
    const repLink = el("a", "lw-flink", second || T("rep_open"));
    const LAKE_IDS = { "Brateș": "brates", "Zaghen": "zaghen", "Trichonis": "trichonis", "Langvatnet": "langvatnet", "Vrana": "vrana", "Medard": "medard" };
    const setRep = () => {
      const k = typeof currentLakeKey !== "undefined" ? currentLakeKey : "Brateș";
      repLink.href = `report.html?lake=${LAKE_IDS[k] || "brates"}&month=${D.as_of.slice(0, 7)}`;
    };
    setRep();
    document.querySelectorAll(".lake-pill").forEach(p => p.addEventListener("click", () => setTimeout(setRep, 0)));
    footer.replaceChildren(openBtn, el("span", "", " · "), repLink);

    const caseOf = Object.fromEntries(D.cases.map(c => [c.id, c]));
    const textOf = obj => { register(LANGS.map(l => obj[l])); return obj.en; };
    const LEVELW = { red: "RED", yellow: "AMBER", amber: "AMBER", green: "GREEN" };
    const perLang = f => Object.fromEntries(LANGS.map(l => [l, f(l)]));
    const zonePer = zid => { const c = codeOf(zid); return U["zone_" + c] || perLang(() => c); };
    const msgOf = c => perLang(l => fill(U.alert_msg[l], { level: U[LEVELW[c.level]][l], zone: zonePer(c.zone_id)[l], action: c.action[l], id: c.id }, l));
    const dlg = el("dialog", "lw-dlg");
    document.body.append(dlg);
    const build = () => {
      const c = caseOf[caseId];
      const mine = D.alerts.filter(a => a.case_id === caseId);
      const sent = new Date((mine[0] || D.alerts[D.alerts.length - 1]).sent_at);
      const inner = el("div", "in");
      const hd = el("div", "hd");
      const h = el("div", "lw-row");
      h.append(el("div", "lw-h2", T("alert_title", { id: caseId })), badge("simulated", "sim"));
      const x = el("button", "lw-btn dismiss", T("close")); x.type = "button";
      x.addEventListener("click", () => dlg.close());
      hd.append(h, x);
      inner.append(hd, el("div", "lw-note", T("alert_sent_at", { date: dateTimeOf(sent) }) + " · " +
        T("alert_to", { who: per("Lake manager (on duty)") })));

      const two = el("div", "two");
      const phone = el("div", "lw-phone");
      phone.append(el("div", "who", T("alert_sms") + " · LakeWatch"), el("div", "lw-bubble", T("alert_msg_now")));
      const mail = el("div", "lw-mail");
      const meta = el("div", "meta");
      meta.append(el("div", "", T("alert_email") + " · " + T("alert_to", { who: per("Lake manager (on duty)") })),
                  el("div", "", T("alert_sent_at", { date: dateTimeOf(sent) })));
      const subj = el("div", "subj", T("email_subject", { level: per(LEVELW[c.level]), title: c.title }));
      const link = el("a", "", T("email_link")); link.href = "#"; link.addEventListener("click", e => { e.preventDefault(); dlg.close(); });
      mail.append(meta, subj, el("div", "", T("email_hello")),
        el("div", "", T("email_body", { id: caseId, date: dateTimeOf(new Date(c.opened_at)), conf: D.confidence_pct })),
        el("div", "", T("email_next", { action: c.action })), link, el("div", "lw-note", T("email_sign")));
      two.append(phone, mail);
      inner.append(two);

      // who else would get it: subscribers kept in this browser (Public view)
      const subs = store.get(SUBS).filter(r => !r.zone_id || r.zone_id === c.zone_id);
      inner.append(el("div", "lw-p", subs.length ? T("alert_subs", { n: subs.length }) : T("alert_subs_none")));
      if (subs.length) {
        const ul = el("ul", "lw-list");
        subs.forEach(r => { const li = el("li", "", `${r.channel === "sms" ? "SMS" : "E-mail"} · ${r.contact}`); li.setAttribute("translate", "no"); ul.append(li); });
        inner.append(ul);
      }

      inner.append(el("div", "lw-eye", T("alert_history")));
      const tbl = el("table", "lw-hist");
      const tb = el("tbody");
      const seen = new Set();
      D.alerts.slice().reverse().forEach(a => {
        if (seen.has(a.case_id)) return; seen.add(a.case_id);
        const k = caseOf[a.case_id];
        const tr_ = el("tr", a.case_id === caseId ? "cur" : "");
        const chans = D.alerts.filter(b => b.case_id === a.case_id).map(b => b.channel === "sms" ? "SMS" : "E-mail").sort().reverse().join(" + ");
        tr_.append(el("td", "", a.case_id), el("td", "", textOf(dateTimeOf(new Date(a.sent_at)))), el("td", "", chans),
                   el("td", "lw-" + ({ red: "r", yellow: "y" }[k.level] || "g"), T(LEVELW[k.level])), el("td", "", textOf(k.title)));
        tb.append(tr_);
      });
      tbl.append(tb);
      inner.append(tbl, el("div", "lw-note", T("demo_note")));
      dlg.replaceChildren(inner);
    };
    // the SMS text of the current case, in every language
    U.alert_msg_now = msgOf(caseOf[caseId]);
    openBtn.addEventListener("click", () => { build(); dlg.showModal(); });
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  }

  // index.html?lake=Zaghen: open that lake on the map (links from the report and the new-lake page)
  const want = new URLSearchParams(location.search).get("lake");
  const pill = want && [...document.querySelectorAll(".lake-pill")].find(p => p.dataset.lake === want);
  if (pill) {
    document.querySelector('[data-tab="tab-map"]')?.click();
    setTimeout(() => pill.click(), 60);
  }
})();
