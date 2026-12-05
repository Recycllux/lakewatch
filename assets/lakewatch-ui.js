// LakeWatch interface screens on top of the dashboard (index.html).
// Reads window.LAKEWATCH_DATA (data/bundle.js). Works offline and opened from disk.
//   17  map time slider: zone levels and chlorophyll for every day of the year
//   18  case review: Confirm / Dismiss / Send team, kept in this browser (review table format)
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
  const dateTimeOf = date => {
    const out = {};
    const hm = date.toTimeString().slice(0, 5);
    LANGS.forEach(l => { out[l] = `${date.getDate()} ${U.months[l][date.getMonth()]} ${hm}`; });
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
    wrap.append(badge("real_satellite", "real"), badge("simulated_buoys", "sim"), passPill);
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
  const TL = D.timeline;
  const brates = typeof LAKES_DATA !== "undefined" && LAKES_DATA["Brateș"];
  const mapBox = document.getElementById("realLakeMap")?.parentElement;
  if (TL && brates && brates.zoneShapes && mapBox) {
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
    const jump = el("button", "lw-jump", T("jump_case", { id: caseId }));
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
          return Object.assign({}, z, { level: LEVEL[lv[k]], text: `${SYM[lv[k]]} ${T("zone_" + code)}`, detail });
        });
        brates.legend = TL.zones.map((code, k) => ({
          level: T(WORD[lv[k]]), symbol: SYM[lv[k]], color: TEXT[lv[k]], zone: T("zone_" + code)
        }));
        brates.passMeta = "Sentinel-2 chlorophyll-a · 20 m pixels · " +
          (TL.pass[i] ? T("pass_on", { date: dateOf(TL.pass[i]) }) : T("no_pass"));
      }
      dayEl.textContent = (() => { const d = dateOf(TL.days[i]); register(LANGS.map(l => d[l])); return d.en; })();
      caseEl.textContent = TL.case[i] ? T("case_on_day", { id: TL.case[i] }) : "";
      if (typeof currentLakeKey !== "undefined" && currentLakeKey === "Brateș") {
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

    // only Lake Brateș has a history; hide the slider for the other lakes
    document.querySelectorAll(".lake-pill").forEach(p => p.addEventListener("click", () => {
      setTimeout(() => {
        const isB = currentLakeKey === "Brateș";
        box.style.display = isB ? "" : "none";
        if (isB && Number(range.value) !== TL.start_index) apply(Number(range.value));
        else if (!isB) stop();
      }, 0);
    }));
    apply(TL.start_index);
  }
})();
