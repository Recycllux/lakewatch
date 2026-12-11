// LakeNexus interface screens on top of the dashboard (index.html).
// Reads window.LAKEWATCH_DATA (data/bundle.js). Works offline and opened from disk.
//   17  map time slider: zone levels and chlorophyll for every day of the year
//   18  case review: Confirm / Dismiss / Send team, kept in this browser (review table format)
//   19  public view: is the lake safe today, zones, advice
//   19b subscribe to alerts and report what you see (with a photo), kept in this browser
//   20  researcher view: CSV downloads, methods, daily zone status explorer
//   21  the simulated SMS / e-mail alert of the case (footer link)
//   22  link to the monthly report (report.html, printable to PDF)
//   23  "SIMULATED DATA" badges on every screen
//   24  bloom risk for the next 5 days per zone (tab 4, experimental; live with Open-Meteo)
//   25  impact counter in the footer: episodes, days earlier, samples and money saved
//   26  "with and without LakeNexus": the same year, routine monthly visits against our alerts
//   27  map layer: pollution sources around Lake Brateș (approximate places) and the zone each affects
//   28  map layer: citizen reports, each checked against the nearest clear Sentinel-2 pass of its zone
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
    .lw-badge.sim{background:rgba(217,138,0,0.1);color:#7A4D00;border-color:rgba(217,138,0,0.35)}
    .lw-badge.real{background:rgba(46,139,87,0.1);color:#1E6B3A;border-color:rgba(46,139,87,0.3)}
    .lw-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
    .lw-review{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:-6px}
    .lw-review .q{font-size:14px;font-weight:600;color:#4A5562}
    .lw-btn{padding:6px 14px;border-radius:12px;font-size:15px;font-weight:700;border:1px solid;cursor:pointer;transition:background .15s}
    .lw-chip{padding:6px 14px;border-radius:12px;font-size:15px;font-weight:700;border:1px solid}
    .lw-btn.confirm,.lw-chip.confirm{background:rgba(200,50,43,0.15);color:#B3261E;border-color:rgba(200,50,43,0.45)}
    .lw-btn.confirm:hover{background:rgba(200,50,43,0.28)}
    .lw-btn.dismiss,.lw-chip.dismiss{background:#F5F7F9;color:#1C232B;border-color:rgba(28,35,43,0.25)}
    .lw-btn.dismiss:hover{background:#E5E9ED}
    .lw-btn.send_team,.lw-chip.send_team{background:rgba(217,138,0,0.15);color:#7A4D00;border-color:rgba(217,138,0,0.42)}
    .lw-btn.send_team:hover{background:rgba(217,138,0,0.28)}
    .lw-note{font-size:14px;color:#4A5562}
    .lw-undo{font-size:14px;font-weight:600;color:#323C47;text-decoration:underline;text-underline-offset:2px;background:none;border:0;cursor:pointer}
    .lw-undo:hover{color:#1C232B}
    .lw-time{display:flex;align-items:center;gap:12px;padding:8px 12px;border-radius:12px;background:#F5F7F9;border:1px solid rgba(28,35,43,0.16);flex-shrink:0}
    .lw-play{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:8px;font-size:14px;font-weight:700;background:#0B57A4;color:#FFFFFF;border:0;cursor:pointer;flex-shrink:0}
    .lw-time .t1{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#4A5562;font-weight:600;line-height:1.2}
    .lw-time .t2{font-size:15px;font-weight:700;color:#1C232B;white-space:nowrap;line-height:1.3}
    .lw-track{flex:1;min-width:120px}
    .lw-track input{width:100%;accent-color:#0B57A4;cursor:pointer;margin:0}
    .lw-strip{height:6px;border-radius:999px;margin-top:3px}
    .lw-case{font-size:14px;font-weight:700;color:#B3261E;white-space:nowrap;flex-shrink:0;min-width:70px;text-align:right}
    .lw-case-link{background:none;border:0;padding:0;margin-left:6px;font:inherit;color:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
    .lw-case-link:hover{text-decoration-thickness:2px}
    .lw-case-link:focus-visible{outline:2px solid currentColor;outline-offset:2px;border-radius:2px}
    .lw-jump{padding:5px 12px;border-radius:8px;font-size:14px;font-weight:700;border:1px solid rgba(200,50,43,0.45);color:#B3261E;background:rgba(200,50,43,0.15);cursor:pointer;flex-shrink:0}
    .lw-jump:hover{background:rgba(200,50,43,0.28)}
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
    b.style.marginLeft = "10px"; b.style.fontSize = "12px"; b.style.padding = "1px 8px";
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
  const T0 = Date.now();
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
      setTimeout(() => document.dispatchEvent(new Event("lakewatch:review")), 0);
      const mine = loadReviews().filter(r => r.case_id === caseId).concat(D.reviews || []);
      const last = mine.sort((a, b) => a.reviewed_at < b.reviewed_at ? 1 : -1)[0];
      if (!last) {
        row.append(el("span", "q", T("review_q", { id: caseId })));
        ["confirm", "dismiss", "send_team"].forEach(code => {
          const b = el("button", "lw-btn " + code, T(code));
          b.type = "button";
          b.addEventListener("click", () => {
            // demo clock: the dashboard's moment, plus the minutes since the page opened
            const now = new Date(new Date(D.as_of).getTime() + Math.min(59, Math.floor((Date.now() - T0) / 60e3)) * 60e3);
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
    document.addEventListener("lakewatch:review-reset", render);
    render();
  }

  // ---------- 29: case lifecycle: alert -> decision -> sample -> lab -> closed ----------
  // rows for the researcher's "local data" CSV, in the lab_result / case table shapes
  function lifeRows() {
    let all = {};
    try { all = JSON.parse(localStorage.getItem("lakewatch-lifecycle") || "{}"); } catch (e) {}
    const out = [];
    Object.entries(all).forEach(([cid, S]) => {
      if (S.sample) out.push({ table: "sample", id: `smp-${cid}`, case_id: cid, time: S.sample.at, what: S.sample.point });
      if (S.lab) {
        out.push({ table: "lab_result", id: `lab-${cid}-chl_a`, case_id: cid, time: S.lab.at, what: `chl_a=${S.lab.chl} ug/L` });
        if (S.lab.tp != null) out.push({ table: "lab_result", id: `lab-${cid}-total_p`, case_id: cid, time: S.lab.at, what: `total_p=${S.lab.tp} mg/L` });
      }
      if (S.close) out.push({ table: "case", id: cid, case_id: cid, time: S.close.at, what: `closed:${S.close.outcome}`, who: S.close.by });
    });
    return out;
  }
  const LC = D.lifecycle;
  const lcAnchor = document.querySelector(".lw-review");
  if (LC && lcAnchor) {
    const LKEY = "lakewatch-lifecycle";
    const lcss = document.createElement("style");
    lcss.textContent = `
      .lw-life{border:1px solid rgba(28,35,43,0.16);background:#F5F7F9;border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
      .lw-life .hd{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 14px}
      .lw-life .hd b{font-size:16px;color:#1C232B}
      .lw-life ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:0}
      .lw-life li{display:grid;grid-template-columns:30px 1fr;gap:10px;position:relative;padding-bottom:12px}
      .lw-life li:not(:last-child)::before{content:"";position:absolute;left:14px;top:30px;bottom:0;width:2px;background:rgba(28,35,43,0.16)}
      .lw-life li.done:not(:last-child)::before{background:rgba(182,222,197,0.45)}
      .lw-life .dot{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;border:2px solid rgba(28,35,43,0.28);color:#4A5562;background:#FFFFFF}
      .lw-life li.done .dot{background:#E9F4EC;border-color:#B6DEC5;color:#1E6B3A}
      .lw-life li.now .dot{border-color:#0B57A4;color:#7A4D00;box-shadow:0 0 0 4px rgba(11,87,164,0.15)}
      .lw-life .st{font-weight:700;color:#1C232B;font-size:15px;padding-top:4px}
      .lw-life .dt{font-size:14px;color:#4A5562}
      .lw-life li.done .dt{color:#323C47}
      .lw-life .ok{color:#1E6B3A;font-weight:700}.lw-life .bad{color:#fca5a5;font-weight:700}
      .lw-life .frm{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-top:6px}
      .lw-life .frm label{display:flex;flex-direction:column;gap:3px;font-size:13px;color:#4A5562;font-weight:600}
      .lw-life .frm input{width:120px;background:#F5F7F9;color:#1C232B;border:1px solid rgba(28,35,43,0.31);border-radius:9px;padding:6px 9px;font:inherit;font-size:15px}
      .lw-life .acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;align-items:center}
      .lw-life .sug{font-size:12px;color:#7A4D00;margin-left:4px}
      .lw-life .reset{align-self:flex-start;background:none;border:0;color:#4A5562;text-decoration:underline;cursor:pointer;font:inherit;font-size:13px;padding:0}
    `;
    document.head.appendChild(lcss);
    const box = el("div", "lw-life"); box.id = "lwLife";
    lcAnchor.after(box);
    const lget = () => { try { return JSON.parse(localStorage.getItem(LKEY) || "{}")[LC.case_id] || {}; } catch (e) { return {}; } };
    const lset = v => { try { const all = JSON.parse(localStorage.getItem(LKEY) || "{}"); all[LC.case_id] = v; localStorage.setItem(LKEY, JSON.stringify(all)); } catch (e) {} };
    // demo clock: the dashboard's moment, plus fixed steps
    const base = new Date(D.as_of).getTime();
    const at = h => new Date(base + h * 3600e3);
    const LCLOC = { en: "en-GB", ro: "ro-RO", el: "el-GR", hr: "hr-HR", no: "nb-NO", cs: "cs-CZ" };
    const fmt2 = x => Object.fromEntries(LANGS.map(l => [l, Number(x).toLocaleString(LCLOC[l], { minimumFractionDigits: 2, maximumFractionDigits: 2 })]));
    const fmt1 = x => Object.fromEntries(LANGS.map(l => [l, Number(x).toLocaleString(LCLOC[l], { minimumFractionDigits: 1, maximumFractionDigits: 1 })]));
    // same rounding as the bundle (Python round): 0.995 -> 0.99
    const confWith = lab => Math.round(((LC.parts.reduce((a, b) => a + b, 0) + lab) / (LC.parts.length + 1)) * 100 - 1e-9) / 100;
    const step = (n, state, title, body) => {
      const li = el("li", state);
      const dot = el("span", "dot", state === "done" ? "✓" : String(n)); dot.setAttribute("translate", "no");
      const c = el("div"); c.append(el("div", "st", title));
      (Array.isArray(body) ? body : [body]).filter(Boolean).forEach(b => c.append(typeof b === "string" ? el("div", "dt", b) : b));
      li.append(dot, c);
      return li;
    };
    const draw = () => {
      const S = lget();
      const revs = loadReviews().filter(r => r.case_id === LC.case_id).concat(D.reviews || []).sort((a, b) => a.reviewed_at < b.reviewed_at ? 1 : -1);
      const rev = revs[0];
      const hd = el("div", "hd"); hd.append(el("b", "", T("lc_title")), el("span", "lw-note", T("lc_demo_clock")));
      const ol = el("ol");
      // 1 alert
      const a0 = LC.alerts[0];
      const ch = el("span", "", LC.alerts.map(a => a.channel === "sms" ? "SMS" : "e-mail").join(" + ")); ch.setAttribute("translate", "no");
      const s1 = el("div", "dt"); s1.append(ch, el("span", "", " · "), el("span", "", T("lc_at", { date: dateTimeOf(new Date(a0.sent_at)) })));
      ol.append(step(1, "done", T("lc_s1"), s1));
      // 2 decision
      if (!rev) ol.append(step(2, "now", T("lc_s2"), T("lc_s2_wait")));
      else ol.append(step(2, "done", T("lc_s2"), T("did_" + rev.decision, { who: per(rev.reviewer) || rev.reviewer, date: dateTimeOf(new Date(rev.reviewed_at)) })));
      const dismissed = rev && rev.decision === "dismiss";
      // 3 sample
      if (dismissed) {
        ol.append(step(3, "", T("lc_s3", { point: LC.point }), "–"));
        ol.append(step(4, "", T("lc_s4"), "–"));
        ol.append(step(5, "done", T("lc_s5"), [T("lc_closed_dismissed", { date: dateTimeOf(new Date(rev.reviewed_at)) }), T("lc_after_false")]));
      } else {
        if (!rev) ol.append(step(3, "", T("lc_s3", { point: LC.point }), T("lc_after_decision")));
        else if (!S.sample) {
          const b = el("button", "lw-btn send_team", T("lc_s3_btn", { point: LC.point })); b.type = "button"; b.dataset.lc = "sample";
          b.addEventListener("click", () => { lset({ sample: { at: at(2).toISOString(), point: LC.point } }); draw(); });
          const acts = el("div", "acts"); acts.append(b);
          ol.append(step(3, "now", T("lc_s3", { point: LC.point }), acts));
        } else ol.append(step(3, "done", T("lc_s3", { point: LC.point }), T("lc_s3_done", { point: LC.point, date: dateTimeOf(new Date(S.sample.at)) })));
        // 4 lab
        if (!S.sample) ol.append(step(4, "", T("lc_s4"), T("lc_after_sample")));
        else if (!S.lab) {
          const frm = el("form", "frm");
          const f1 = el("label"); const i1 = el("input"); i1.type = "number"; i1.step = "0.1"; i1.min = "0"; i1.required = true; i1.placeholder = "41.0"; i1.id = "lwLabChl";
          f1.append(el("span", "", T("lc_chl")), i1);
          const f2 = el("label"); const i2 = el("input"); i2.type = "number"; i2.step = "0.01"; i2.min = "0"; i2.placeholder = "0.12"; i2.id = "lwLabTp";
          f2.append(el("span", "", T("lc_tp")), i2);
          const sv = el("button", "lw-btn confirm", T("lc_save")); sv.type = "submit";
          frm.append(f1, f2, sv);
          frm.addEventListener("submit", e => {
            e.preventDefault();
            const chl = parseFloat(String(i1.value).replace(",", "."));
            if (!Number.isFinite(chl) || chl < 0) return;
            const tp = parseFloat(String(i2.value).replace(",", "."));
            lset(Object.assign(lget(), { lab: { at: at(22).toISOString(), chl, tp: Number.isFinite(tp) ? tp : null, confirms: chl > LC.usual_chl } }));
            draw();
          });
          ol.append(step(4, "now", T("lc_s4"), frm));
        } else {
          const L = S.lab;
          const v = el("div", "dt");
          v.append(el("span", L.confirms ? "ok" : "bad", L.confirms ? T("lc_confirms", { chl: fmt1(L.chl), x: fmt1(L.chl / LC.usual_chl), usual: fmt1(LC.usual_chl) })
                                                                      : T("lc_contradicts", { chl: fmt1(L.chl), usual: fmt1(LC.usual_chl) })));
          const c = el("div", "dt", T("lc_conf", { from: fmt2(LC.confidence), to: fmt2(confWith(L.confirms ? 1 : 0)) }));
          ol.append(step(4, "done", T("lc_s4"), [T("lc_at", { date: dateTimeOf(new Date(L.at)) }), v, c]));
        }
        // 5 close
        if (!S.lab) ol.append(step(5, "", T("lc_s5"), T("lc_after_lab")));
        else if (!S.close) {
          const acts = el("div", "acts");
          [["bloom", "lc_close_bloom", "confirm"], ["false", "lc_close_false", "dismiss"]].forEach(([k, key, cls]) => {
            const b = el("button", "lw-btn " + cls, T(key)); b.type = "button"; b.dataset.lc = "close-" + k;
            b.addEventListener("click", () => { lset(Object.assign(lget(), { close: { at: at(26).toISOString(), outcome: k, by: currentRole() } })); draw(); });
            acts.append(b);
            if ((k === "bloom") === S.lab.confirms) acts.append(el("span", "sug", "↑ " + T("lc_suggested")));
          });
          ol.append(step(5, "now", T("lc_s5"), acts));
        } else {
          const C = S.close;
          ol.append(step(5, "done", T("lc_s5"), [T(C.outcome === "bloom" ? "lc_closed_bloom" : "lc_closed_false", { who: per(C.by) || C.by, date: dateTimeOf(new Date(C.at)) }),
                                                 T(C.outcome === "bloom" ? "lc_after_bloom" : "lc_after_false")]));
        }
      }
      box.replaceChildren(hd, ol);
      if (S.sample || dismissed) {
        const r = el("button", "reset", T("lc_reset")); r.type = "button";
        r.addEventListener("click", () => {
          lset({});
          saveReviews(loadReviews().filter(x => x.case_id !== LC.case_id));
          document.dispatchEvent(new Event("lakewatch:review-reset"));
          draw();
        });
        box.append(r);
      }
    };
    document.addEventListener("lakewatch:review", draw);
    document.addEventListener("lakewatch:lang", draw);
    window.LakeWatchLifecycle = { draw, get: lget };
    draw();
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
    const STROKE = { r: "#C8322B", y: "#E0A800", g: "#2E8B57", u: "#5C6773" };
    const TEXT = { r: "text-rose-400", y: "text-amber-400", g: "text-emerald-400", u: "text-slate-400" };
    const BAR = { r: "#C8322B", y: "#E0A800", g: "#2E8B57", u: "#B9C2CC" };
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
      return "#C8322B";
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
    // the button only resets the slider, so it is shown only when the slider is away from the start day
    const jump = el("button", "lw-jump", T("jump_now", { date: dateOf(TL.days[TL.start_index], false) }));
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
          return Object.assign({}, z, { fill: v == null ? "#B9C2CC" : chlColor(v), fillOpacity: v == null ? 0.12 : 0.42, stroke: STROKE[lv[k]] });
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
      if (withCase && TL.case[i] === caseId) {
        // on the current case's day, a plain link opens it in the Overview tab (older cases are not shown there)
        const link = el("button", "lw-case-link", T("view_case"));
        link.type = "button";
        link.addEventListener("click", () => {
          stop();
          const pill = document.querySelector(`.lake-pill[data-lake="${lakeKey}"]`);
          if (pill && !pill.classList.contains("active")) pill.click();
          const tab = document.querySelector('.nav-tab[data-tab="tab-alert"]');
          if (tab) { tab.click(); window.scrollTo({ top: 0, behavior: "smooth" }); }
        });
        caseEl.append(link);
      }
      // keep its place in the row so nothing shifts when it appears
      jump.style.visibility = i === TL.start_index ? "hidden" : "";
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

  // the satellite check of a citizen report (same rule as pipeline/lakewatch_data/map_layers.py check())
  function satCheck(code, kind, reportedAt) {
    const M = D.map_layers;
    const none = r => ({ result: r, pass_day: null, score: null, level: null });
    if (!M || !M.passes[code]) return none("no_image");
    const day = new Date(reportedAt).toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" });
    const t0 = Date.parse(day);
    let best = null;
    M.passes[code].forEach(([d, s]) => {
      const gap = Math.round(Math.abs(Date.parse(d) - t0) / 864e5);
      if (gap > M.check_days) return;
      const key = [gap, d > day ? 1 : 0, d];
      if (!best || key[0] < best.key[0] || (key[0] === best.key[0] && key[1] < best.key[1])) best = { key, d, s };
    });
    if (!best) return none((Date.parse(M.last_day) - t0) / 864e5 < M.check_days ? "pending" : "no_image");
    const level = best.s >= M.red ? "red" : best.s >= M.amber ? "yellow" : "green";
    const result = !M.visible.includes(kind) ? "cannot_see" : level === "green" ? "not_seen" : "confirmed";
    return { result, pass_day: best.d, score: Math.round(best.s * 100) / 100, level };
  }
  function satCheckText(c) {
    const LV = { red: "RED", yellow: "AMBER", green: "GREEN" };
    const date = c.pass_day ? dateOf(c.pass_day) : null, level = c.level ? U[LV[c.level]] : null;
    if (c.result === "confirmed") return T("ml_res_confirmed", { level, date });
    if (c.result === "not_seen") return T("ml_res_not_seen", { date });
    if (c.result === "cannot_see") return c.pass_day ? T("ml_res_cannot_see", { level, date }) : T("ml_res_cannot_see_none");
    return T(c.result === "pending" ? "ml_res_pending" : "ml_res_no_image");
  }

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
    @media (max-width:1023px){html.lw-v-public [role=tablist],html.lw-v-research [role=tablist]{display:none!important}}@media (min-width:1024px){html.lw-v-public [role=tablist],html.lw-v-research [role=tablist]{visibility:hidden!important}}
    @media (max-width:767px){#roleChips{display:flex!important}}
    @media (max-width:1023px){.lw-view{height:auto}}
    .lw-zhead{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px 16px}
    /* Public view on a laptop or projector: no scroll box inside the cards. The cards are compact, and if a short
       screen still needs more room the whole page grows and scrolls instead */
    @media (min-width:1024px){
      html.lw-v-public,html.lw-v-public body{width:100%;height:auto;min-height:100vh;overflow-x:hidden;overflow-y:auto}
      html.lw-v-public .viewport-shell{width:100%;height:auto;min-height:100vh;overflow:visible}
      html.lw-v-public main{overflow:visible!important;display:flex;flex-direction:column}
      html.lw-v-public #lw-public{height:auto;flex:1 0 auto}
      #lw-public>.dark-card{overflow:visible;gap:12px;padding:18px 22px}
      #lw-public .lw-h1{font-size:25px}
      #lw-public .lw-status{padding:10px 14px}
      #lw-public .lw-status .big{font-size:21px}
      #lw-public .lw-zcap{font-size:14px}
      #lw-public .lw-zl{gap:6px 10px}
      #lw-public .lw-zside{gap:10px}
      #lw-public .lw-box{gap:8px;padding:12px 16px}
      #lw-public textarea.lw-in{min-height:0;height:60px}
    }
    .lw-view>.dark-card{min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:20px 22px;display:flex;flex-direction:column;gap:14px}
    .lw-eye{font-size:13px;font-weight:700;letter-spacing:.08em;color:#4A5562}
    .lw-h1{font-size:28px;font-weight:800;color:#1C232B;line-height:1.15;margin:2px 0 0}
    .lw-h2{font-size:18px;font-weight:700;color:#1C232B;margin:0}
    .lw-p{font-size:15px;color:#323C47;line-height:1.45;margin:0}
    .lw-status{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:14px;border:1px solid}
    .lw-status.y{background:rgba(217,138,0,0.12);border-color:rgba(217,138,0,0.45)}
    .lw-status.g{background:rgba(46,139,87,0.12);border-color:rgba(46,139,87,0.45)}
    .lw-status .big{font-size:24px;font-weight:800}
    .lw-status.y .big{color:#7A4D00}.lw-status.g .big{color:#1E6B3A}
    .lw-zwrap{flex-shrink:0;container-type:inline-size;display:flex;flex-direction:column;gap:10px}
    .lw-zgrid{display:grid;grid-template-columns:1fr;gap:14px;align-items:center}
    @container (min-width:520px){.lw-zgrid{grid-template-columns:minmax(220px,42%) 1fr}}
    .lw-zside{display:flex;flex-direction:column;gap:12px;min-width:0}
    .lw-svgmap{display:block;width:100%;height:clamp(200px,calc(100vh - 560px),460px);background:#F5F7F9;border-radius:14px;border:1px solid rgba(28,35,43,0.13)}
    .lw-svgmap text{font:800 44px Inter Variable,Inter,sans-serif;fill:#1C232B;paint-order:stroke;stroke:#FFFFFF;stroke-width:9px}
    .lw-key{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:14px;color:#323C47}
    .lw-key span{display:inline-flex;align-items:center;gap:6px}
    .lw-zl{display:grid;grid-template-columns:auto auto 1fr;gap:8px 10px;font-size:15px;align-items:center}
    .lw-zl i,.lw-key i{display:inline-block;width:14px;height:14px;border-radius:4px}
    .lw-zl b{font-weight:700}
    .lw-adv{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px;font-size:15px;color:#1C232B}
    .lw-box{padding:14px 16px;border-radius:14px;background:#F5F7F9;border:1px solid rgba(28,35,43,0.16);display:flex;flex-direction:column;gap:10px}
    .lw-in{background:#F5F7F9;border:1px solid rgba(28,35,43,0.25);border-radius:10px;padding:8px 10px;font-size:15px;color:#1C232B;min-width:0}
    .lw-in:focus{outline:2px solid #0B57A4;outline-offset:1px}
    select.lw-in{cursor:pointer}
    textarea.lw-in{resize:vertical;min-height:54px;font-family:inherit}
    .lw-go{padding:8px 16px;border-radius:10px;font-size:15px;font-weight:700;background:#0B57A4;color:#FFFFFF;border:0;cursor:pointer}
    .lw-go:hover{background:#0B57A4}
    .lw-pick{padding:6px 12px;border-radius:999px;font-size:14px;font-weight:600;background:#F5F7F9;color:#323C47;border:1px solid rgba(28,35,43,0.25);cursor:pointer}
    .lw-pick[aria-pressed=true]{background:rgba(11,87,164,0.16);color:#7A4D00;border-color:rgba(11,87,164,0.55)}
    .lw-file{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:10px;font-size:14px;font-weight:600;color:#1C232B;border:1px dashed rgba(28,35,43,0.46);cursor:pointer}
    .lw-file input{display:none}
    .lw-filt label.lw-file{flex-direction:row;align-items:center;font-size:14px;color:#1C232B;padding:9px 12px}
    .lw-thumb{width:56px;height:56px;object-fit:cover;border-radius:8px;border:1px solid rgba(28,35,43,0.25)}
    .lw-msg{font-size:14px;font-weight:600}
    .lw-msg.ok{color:#1E6B3A}.lw-msg.bad{color:#B3261E}
    .lw-list{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none}
    .lw-list li{display:flex;align-items:center;gap:10px;font-size:14px;color:#323C47}
    .lw-list li .grow{flex:1;min-width:0}
    .lw-files a{color:#7A4D00;font-weight:700;text-decoration:underline;text-underline-offset:2px;word-break:break-all}
    .lw-files li{align-items:flex-start;flex-direction:column;gap:2px}
    .lw-filt{display:flex;flex-wrap:wrap;align-items:end;gap:10px}
    .lw-filt label{display:flex;flex-direction:column;gap:3px;font-size:13px;color:#4A5562;font-weight:600}
    .lw-filt label.cb{flex-direction:row;align-items:center;gap:6px;font-size:14px;color:#323C47}
    .lw-filt .lw-in{height:44px;box-sizing:border-box}
    .lw-filt label.cb{min-height:44px}
    .lw-tbl{flex:1;min-height:160px;overflow:auto;border-radius:10px;border:1px solid rgba(28,35,43,0.16)}
    .lw-tbl table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}
    .lw-tbl th{position:sticky;top:0;background:#F5F7F9;color:#4A5562;text-align:left;font-weight:600;padding:6px 10px}
    .lw-tbl td{padding:4px 10px;border-top:1px solid rgba(28,35,43,0.1);color:#1C232B;white-space:nowrap}
    .lw-r{color:#B3261E}.lw-y{color:#7A4D00}.lw-g{color:#1E6B3A}.lw-u{color:#4A5562}
  `;
  document.head.appendChild(vcss);

  const mainEl = document.querySelector("main");
  const roleChips = [...document.querySelectorAll(".role-chip")];
  if (mainEl && D.timeline && roleChips.length === 3) {
    const TLv = D.timeline, si = TLv.start_index;
    const lvNow = TLv.levels[si];
    const PUB = { r: "pub_zone_r", y: "pub_zone_y", g: "pub_zone_g", u: "pub_zone_u" };
    const FILL = { r: "#C8322B", y: "#E0A800", g: "#2E8B57", u: "#A3ADB8" };
    const LVW = { r: "RED", y: "AMBER", g: "GREEN", u: "UNKNOWN" };
    const LVEN = { r: "red", y: "amber", g: "green", u: "unknown" };
    const card = () => el("div", "dark-card");
    // an icon and a translated label as separate nodes, so the label is matched exactly
    const SVG = {
      "🔔": '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
      "📷": '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
      "⚠️": '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
      "✅": '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>'
    };
    const icon = (k, size) => {
      const s = el("span"); s.setAttribute("aria-hidden", "true"); s.style.display = "inline-flex";
      s.innerHTML = `<svg width="${size || 20}" height="${size || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SVG[k]}</svg>`;
      return s;
    };
    const iconText = (tag, cls, ic, key) => {
      const e = el(tag, cls);
      e.append(SVG[ic] ? icon(ic) : el("span", "", ic), el("span", "", T(key)));
      e.style.display = e.style.display || "inline-flex"; e.style.gap = "8px"; e.style.alignItems = "center";
      return e;
    };
    const field = (labelKey, control) => {
      const l = el("label"); l.style.cssText = "display:flex;flex-direction:column;gap:4px;font-size:13px;color:#4A5562;font-weight:600;flex:1;min-width:150px";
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

    // ----- 19: public view (follows the lake picked at the top) -----
    const pub = el("section", "lw-view"); pub.id = "lw-public";
    const pL = card(), pR = card();
    pub.append(pL, pR);
    const LAKE_KEYS = { "Brateș": "brates", "Zaghen": "zaghen", "Trichonis": "trichonis", "Langvatnet": "langvatnet", "Vrana": "vrana", "Medard": "medard" };
    const KEY_OF = Object.fromEntries(Object.entries(LAKE_KEYS).map(([k, v]) => [v, k]));
    const curKey = () => (typeof currentLakeKey !== "undefined" && LAKE_KEYS[currentLakeKey]) ? currentLakeKey : "Brateș";
    const perL = f => Object.fromEntries(LANGS.map(l => [l, f(l)]));
    const LVC = { red: "r", amber: "y", yellow: "y", green: "g" };
    const PZ = { "East shelf": "pz_east_shelf", "Central basin": "pz_central_basin", "Main basin": "pz_main_basin",
                 "West bank": "pz_west_bank", "East basin": "pz_east_basin" };
    const namePer = en => {
      if (PZ[en] && U[PZ[en]]) return U[PZ[en]];
      const row = (D.i18n || []).find(r => r[0] === en);
      return row ? perL(l => row[LANGS.indexOf(l)] || en) : perL(() => en);
    };
    const cleanName = t => t.replace(/^[^A-Za-z]+/, "").split(" · ")[0].trim();
    // what the public view needs for one lake: zone codes, today's level and name per zone, and a shape to draw
    const lakeInfo = key => {
      const zg = D.lakes && D.lakes.zaghen;
      if (key === "Zaghen" && zg && zg.timeline && zg.map) {
        const t = zg.timeline;
        return { key, id: "zaghen", codes: zg.zone_codes, levels: [...t.levels[t.start_index]],
                 names: zg.map.zones.map(z => namePer(cleanName(z.text))), shapes: zg.map.zoneShapes || [] };
      }
      const LD = typeof LAKES_DATA !== "undefined" ? LAKES_DATA[key] : null;
      if (key !== "Brateș" && LD && LD.zones) {
        const zs = LD.zones, pl = LD.plumes || [];
        return { key, id: LAKE_KEYS[key], codes: zs.map((_, i) => "Z" + (i + 1)), levels: zs.map(z => LVC[z.level] || "u"),
                 names: zs.map(z => namePer(cleanName(z.text))), shapes: [],
                 circles: zs.map((z, i) => ({ c: z.coords, r: pl.length === zs.length ? pl[i].radius : 500 })) };
      }
      return { key: "Brateș", id: "brates", codes: ZCODES, levels: [...lvNow], names: ZCODES.map(c => U["zone_" + c]),
               shapes: (D.lake && D.lake.zoneShapes) || [] };
    };
    const NS = "http://www.w3.org/2000/svg";
    const drawLake = info => {
      const useShapes = info.shapes.length === info.codes.length;
      if (!useShapes && !info.circles) return null;
      // equirectangular: x = lon * cos(lat), y = -lat, so a degree is about the same distance both ways
      const all = useShapes ? info.shapes.flatMap(z => z.latlngs) : info.circles.map(c => c.c);
      const lat0 = all.reduce((a, p) => a + p[0], 0) / all.length;
      const kx = Math.cos(lat0 * Math.PI / 180);
      const rad = useShapes ? [] : info.circles.map(c => c.r / 111320);
      const xs = [], ys = [];
      if (useShapes) all.forEach(p => { xs.push(p[1] * kx); ys.push(-p[0]); });
      else info.circles.forEach((c, i) => { xs.push(c.c[1] * kx - rad[i], c.c[1] * kx + rad[i]); ys.push(-c.c[0] - rad[i], -c.c[0] + rad[i]); });
      const x0 = Math.min(...xs), y0 = Math.min(...ys);
      const span = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0);
      const sc = 600 / span;
      const Wd = Math.round((Math.max(...xs) - x0) * sc), H = Math.round((Math.max(...ys) - y0) * sc);
      const X = ln => (ln * kx - x0) * sc + 20, Y = la => (-la - y0) * sc + 20;
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", `0 0 ${Wd + 40} ${H + 40}`);
      svg.setAttribute("class", "lw-svgmap");
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", T("pub_map"));
      const label = (x, y, k) => {
        const t = document.createElementNS(NS, "text");
        t.setAttribute("x", x.toFixed(1)); t.setAttribute("y", (y + 15).toFixed(1)); t.setAttribute("text-anchor", "middle");
        t.textContent = info.codes[k];
        svg.append(t);
      };
      const paint = (node, k) => {
        node.setAttribute("fill", FILL[info.levels[k]]); node.setAttribute("fill-opacity", ".8");
        node.setAttribute("stroke", "#F5F7F9"); node.setAttribute("stroke-width", "4");
        svg.append(node);
      };
      if (useShapes) {
        info.shapes.forEach((z, k) => {
          const poly = document.createElementNS(NS, "polygon");
          poly.setAttribute("points", z.latlngs.map(([la, ln]) => `${X(ln).toFixed(1)},${Y(la).toFixed(1)}`).join(" "));
          paint(poly, k);
        });
        // the label in the middle of each zone, so it never sits on the edge
        info.shapes.forEach((z, k) => {
          const px = z.latlngs.map(p => X(p[1])), py = z.latlngs.map(p => Y(p[0]));
          label((Math.min(...px) + Math.max(...px)) / 2, (Math.min(...py) + Math.max(...py)) / 2, k);
        });
      } else {
        info.circles.forEach((c, k) => {
          const ci = document.createElementNS(NS, "circle");
          ci.setAttribute("cx", X(c.c[1]).toFixed(1)); ci.setAttribute("cy", Y(c.c[0]).toFixed(1)); ci.setAttribute("r", (rad[k] * sc).toFixed(1));
          paint(ci, k);
        });
        info.circles.forEach((c, k) => label(X(c.c[1]), Y(c.c[0]), k));
      }
      return svg;
    };
    const swatch = lv => { const i = el("i"); i.style.background = FILL[lv]; i.setAttribute("aria-hidden", "true"); return i; };
    let pubInfo = lakeInfo(curKey());
    const renderPublic = () => {
      const info = pubInfo;
      pL.replaceChildren();
      const hasRed = info.levels.includes("r"), anyBad = /[ry]/.test(info.levels.join(""));
      pL.append(el("div", "lw-eye", T("pub_eyebrow", { lake: info.key.toUpperCase() })), el("h2", "lw-h1", T("pub_title")));
      const st = el("div", "lw-status " + (anyBad ? "y" : "g"));
      const stTxt = el("div");
      stTxt.append(el("div", "big", T(anyBad ? "pub_status_amber" : "pub_status_green")),
                   el("div", "lw-note", T("pub_updated", { date: asOfLocal() })));
      st.append(icon(anyBad ? "⚠️" : "✅", 32), stTxt);
      st.firstChild.style.color = anyBad ? "#7A4D00" : "#1E6B3A";
      pL.append(st);
      const zl = el("div", "lw-zl");
      info.codes.forEach((c, k) => {
        const lv = info.levels[k];
        zl.append(swatch(lv), el("span", "", textOf(perL(l => `${c} · ${info.names[k][l]}`))), el("b", "lw-" + lv, T(PUB[lv])));
      });
      const zKey = el("div", "lw-key");
      ["r", "y", "g"].forEach(lv => { const s = el("span"); s.append(swatch(lv), el("span", "", T(PUB[lv]))); zKey.append(s); });
      const zWrap = el("div", "lw-zwrap");
      const zHead = el("div", "lw-zhead");
      zHead.append(el("div", "lw-h2", T("pub_map")), zKey);
      zWrap.append(zHead, el("p", "lw-p lw-zcap", T("pub_map_cap")));
      const zGrid = el("div", "lw-zgrid");
      const zMap = drawLake(info);
      if (zMap) zGrid.append(zMap);
      // the zone list and the advice share the column beside the map, so the card fits without scrolling
      const side = el("div", "lw-zside");
      const adv = el("ul", "lw-adv");
      (hasRed ? ["adv_1", "adv_2", "adv_3"] : anyBad ? ["adv_2", "adv_3"] : ["adv_ok"]).forEach(k => adv.append(el("li", "", T(k))));
      side.append(zl, el("div", "lw-h2", T("pub_advice")), adv);
      zGrid.append(side);
      zWrap.append(zGrid);
      pL.append(zWrap);
    };
    renderPublic();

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
    // "Brateș · Z1 · North-east bay" or "Zaghen · Whole lake": saved rows keep their own lake
    const wherePer = (lakeId, code) => {
      const info = lakeInfo(KEY_OF[lakeId || "brates"] || "Brateș"), k = code ? info.codes.indexOf(code) : -1;
      return perL(l => `${info.key} · ` + (k < 0 ? U.whole_lake[l] : `${code} · ${info.names[k][l]}`));
    };
    const whereText = (lakeId, code) => textOf(wherePer(lakeId, code));
    // the zone pickers list the zones of the lake that is picked at the top
    const fillZones = s => {
      const keep = s.value;
      s.replaceChildren(Object.assign(el("option", "", T("whole_lake")), { value: "" }));
      pubInfo.codes.forEach((c, k) => s.append(Object.assign(el("option", "", textOf(perL(l => `${c} · ${pubInfo.names[k][l]}`))), { value: c })));
      s.value = pubInfo.codes.includes(keep) ? keep : "";
    };
    const zoneOf = code => code ? `${pubInfo.id}-${code.toLowerCase()}` : null;
    const renderSubs = () => {
      sList.replaceChildren();
      store.get(SUBS).forEach(r => {
        const li = el("li");
        li.append(el("span", "grow", T("sub_done", { contact: r.contact, where: wherePer(r.lake_id, codeOf(r.zone_id)) })));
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
      store.set(SUBS, store.get(SUBS).concat([{ id: `sub-${now.getTime()}`, lake_id: pubInfo.id, zone_id: zoneOf(where.value),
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
    const comment = el("textarea", "lw-in"); setPh(comment, "rep_comment"); comment.setAttribute("aria-label", comment.placeholder);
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
        txt.append(el("b", "", T(kindKey[r.kind])), el("span", "", " · "), el("span", "", whereText(r.lake_id, codeOf(r.zone_id))),
                   el("span", "", " · "), el("span", "", textOf(fmtLocal(r.reported_at))));
        if (r.comment) { const c = el("div", "lw-note", r.comment); c.setAttribute("translate", "no"); txt.append(c); }
        // the satellite check only runs where there is a daily satellite series per zone (Brateș)
        const chk = r.lake_id && r.lake_id !== "brates" ? { result: "no_image" } : satCheck(codeOf(r.zone_id), r.kind, r.reported_at);
        txt.append(el("div", "lw-note lw-chk " + chk.result, satCheckText(chk)));
        const rm = el("button", "lw-undo", T("remove")); rm.type = "button";
        rm.addEventListener("click", () => { store.set(REPS, store.get(REPS).filter(x => x.id !== r.id)); renderReps(); });
        li.append(txt, rm); rList.append(li);
      });
    };
    rBtn.addEventListener("click", () => {
      if (!kind) { rMsg.className = "lw-msg bad"; rMsg.textContent = T("rep_pick"); return; }
      const now = new Date();
      const row = { id: `rep-${now.getTime()}`, lake_id: pubInfo.id, zone_id: zoneOf(rWhere.value),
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
    fillZones(where); fillZones(rWhere);
    const followLake = () => {
      if (pubInfo.key === curKey()) return;
      pubInfo = lakeInfo(curKey());
      renderPublic(); fillZones(where); fillZones(rWhere);
    };
    document.querySelectorAll(".lake-pill").forEach(p => p.addEventListener("click", () => setTimeout(followLake, 0)));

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
        .concat(store.get(REPS).map(r => ({ table: "citizen_report", id: r.id, zone_id: r.zone_id, time: r.reported_at, what: r.kind, comment: r.comment, has_photo: r.photo ? "yes" : "no" })))
        .concat(lifeRows());
      download("lakenexus-local.csv", csvText(["table", "id", "case_id", "zone_id", "time", "what", "who", "comment", "has_photo"], rows));
    });
    qL.append(localBtn, el("div", "lw-h2", T("res_methods")));
    const meth = el("ul", "lw-adv");
    ["m_sat", "m_score", "m_sim", "m_docs"].forEach(k => meth.append(el("li", "", T(k))));
    qL.append(meth);
    const nl = el("a", "lw-go", T("rep_new_lake") + " →"); nl.href = "new-lake.html";
    nl.style.alignSelf = "flex-start"; nl.style.textDecoration = "none";
    const al = el("a", "lw-go", T("al_title") + " →"); al.href = "add-lake.html";
    al.style.alignSelf = "flex-start"; al.style.textDecoration = "none";
    const ca = el("a", "lw-go", T("co_link") + " →"); ca.href = "cost.html";
    ca.style.alignSelf = "flex-start"; ca.style.textDecoration = "none";
    const rm = el("a", "lw-go", T("rm_link") + " →"); rm.href = "roadmap.html";
    const wf = el("a", "lw-go", T("wf_link") + " →"); wf.href = "wfd.html";
    const au = el("a", "lw-go", T("au_link") + " →"); au.href = "authority.html";
    [rm, wf, au].forEach(x => { x.style.alignSelf = "flex-start"; x.style.textDecoration = "none"; });
    qL.append(nl, al, ca, rm, wf, au);

    // daily zone status explorer
    // this table is the Brateș daily series, so its title names the lake
    qR.append(el("div", "lw-h2", textOf(Object.fromEntries(LANGS.map(l => [l, `${U.res_explore[l]} · Brateș`])))));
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

    // ----- confidential organiser data (ProCleanLakes, unpublished 2020-2023) -----
    // The organisers allowed it in the demo on condition it is not made public. It lives in data/private/
    // (git-ignored, so never on GitHub Pages), is loaded only for the Manager and Researcher views, never for
    // the Public view, and is shown on screen only: no download, not in any CSV.
    let privAsked = false;
    const loadPrivate = () => {
      if (privAsked) return;
      privAsked = true;
      const s = document.createElement("script");
      s.src = "data/private/confidential.js";
      s.onload = () => { if (window.LW_PRIVATE && U.pv_title) renderPrivate(window.LW_PRIVATE); };
      s.onerror = () => s.remove();   // the public site has no such file: show nothing
      document.head.append(s);
    };
    const num = (x, nd) => x == null ? "–" : nd == null ? String(x) : Number(x).toFixed(nd);
    const renderPrivate = P => {
      const t = P.trophic || {};
      const cls = t.class && U["pv_" + t.class] ? t.class : null;
      const badge = () => { const b = el("span", "lw-badge lw-conf", T("pv_badge")); b.setAttribute("title", P.condition || ""); return b; };
      // Researcher: the full panel, at the top of the left card
      const box = el("div", "lw-priv");
      const head = el("div", "lw-row"); head.append(badge());
      box.append(head, el("div", "lw-h2", T("pv_title", { years: P.years })),
        el("div", "lw-note", T("pv_cond", { s: P.n_samples, v: P.n_values })));
      const kpis = el("div", "lw-pk");
      const kpi = (label, value) => { const k = el("div", "k"); k.append(el("div", "l", T(label)), el("div", "v", value)); kpis.append(k); };
      if (cls) kpi("pv_state", T("pv_" + cls));
      kpi("pv_tp", `${num(t.tp_mean_ug, 0)} µg/L`);
      kpi("pv_secchi", `${num(t.secchi_mean_m, 2)} m`);
      kpi("pv_np", num(t.np_median, 1));
      box.append(kpis);
      if (t.tp_mean_ug) box.append(el("div", "lw-note", T("pv_why", { x: (t.tp_mean_ug / 100).toFixed(1) })));
      const table = (cols, rows) => {
        const w = el("div", "lw-tbl lw-ptbl"), tb_ = el("table"), th = el("thead"), hr = el("tr");
        cols.forEach(c => hr.append(el("th", "", c))); th.append(hr); tb_.append(th);
        const body = el("tbody");
        rows.forEach(r => { const tr_ = el("tr"); r.forEach(v => tr_.append(el("td", "", v))); body.append(tr_); });
        tb_.append(body); w.append(tb_); return w;
      };
      box.append(el("div", "lw-h2", T("pv_params")), table(
        ["pv_col_param", "pv_col_n", "pv_col_median", "pv_col_range"].map(k => T(k)),
        (P.params || []).map(p => [
          (U["pv_p_" + p.parameter] ? T("pv_p_" + p.parameter) : p.parameter) + (p.unit ? ` (${p.unit})` : ""),
          String(p.n), num(p.median, p.median >= 100 ? 0 : 2), `${num(p.min, p.min >= 100 ? 0 : 2)} – ${num(p.max, p.max >= 100 ? 0 : 2)}`])));
      box.append(el("div", "lw-h2", T("pv_samples")), table(
        [T("pv_col_date"), T("pv_col_point"), "TP (µg/L)", "TN (mg/L)", "Secchi (m)", "O₂ (mg/L)"],
        (P.samples || []).slice().reverse().map(s => [s.date + (s.exact ? "" : " ~"), s.point ? T("pv_" + s.point) : "–",
          num(s.total_p, 0), num(s.total_n, 2), num(s.secchi, 2), num(s.dissolved_oxygen, 1)])));
      qL.insertBefore(box, qL.children[2] || null);
      // Manager: one line under the case evidence
      const ev = document.querySelector('#tab-alert [data-lw="evidenceHead"]');
      const grid = ev && ev.nextElementSibling;
      if (grid && cls) {
        const line = el("div", "lw-pline");
        line.append(badge(), el("span", "", T("pv_mgr", { years: P.years, cls: per("pv_" + cls),
          tp: num(t.tp_mean_ug, 0), sd: num(t.secchi_mean_m, 2), np: num(t.np_median, 1) })));
        grid.after(line);
      }
    };
    const pcss = document.createElement("style");
    pcss.textContent = `
      .lw-badge.lw-conf{background:rgba(200,50,43,0.12);color:#B3261E;border-color:rgba(200,50,43,0.45)}
      .lw-priv{display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-radius:14px;border:1px dashed rgba(200,50,43,0.45);background:rgba(200,50,43,0.04)}
      .lw-pk{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}
      .lw-pk .k{background:#F5F7F9;border:1px solid rgba(28,35,43,0.13);border-radius:10px;padding:8px 10px}
      .lw-pk .l{font-size:13px;color:#4A5562}.lw-pk .v{font-size:20px;font-weight:800;color:#1C232B}
      .lw-ptbl{flex:none;min-height:0;max-height:260px}
      .lw-pline{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:8px;font-size:14px;line-height:1.35;color:#323C47}
      .lw-pline .lw-badge{font-size:11px;padding:2px 8px}
    `;
    document.head.append(pcss);

    // ----- switching -----
    const VIEWS = ["manager", "research", "public"];
    const show = v => {
      const root = document.documentElement;
      root.classList.toggle("lw-v-public", v === "public");
      root.classList.toggle("lw-v-research", v === "research");
      if (v === "public") { renderSubs(); renderReps(); }
      else loadPrivate();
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
    if (location.hash.slice(1) !== "public") loadPrivate();
  }

  // ---------- 21 / 22: the alert that was sent, and the monthly report ----------
  const footer = document.querySelector('[data-lw="footerAlert"]');
  if (footer && D.alerts && D.cases) {
    const acss = document.createElement("style");
    acss.textContent = `
      .lw-flink{background:none;border:0;padding:0;color:#323C47;font:inherit;cursor:pointer;text-decoration:underline;text-decoration-color:rgba(185,194,204,.4);text-underline-offset:3px}
      .lw-flink:hover{color:#1C232B}
      dialog.lw-dlg{margin:auto;background:#FFFFFF;color:#1C232B;border:1px solid rgba(28,35,43,0.22);border-radius:18px;padding:0;width:min(880px,94vw);max-height:90vh}
      dialog.lw-dlg::backdrop{background:rgba(245,247,249,0.9)}
      .lw-dlg .in{padding:22px 24px;display:flex;flex-direction:column;gap:16px;overflow-y:auto;max-height:90vh}
      .lw-dlg .hd{display:flex;align-items:center;justify-content:space-between;gap:12px}
      .lw-dlg .two{display:grid;grid-template-columns:1fr;gap:16px}
      @media (min-width:760px){.lw-dlg .two{grid-template-columns:300px 1fr}}
      .lw-phone{background:#F5F7F9;border:1px solid rgba(28,35,43,0.22);border-radius:26px;padding:18px 14px 22px;display:flex;flex-direction:column;gap:8px}
      .lw-phone .who{font-size:13px;color:#4A5562;text-align:center}
      .lw-bubble{background:#F5F7F9;border-radius:16px 16px 16px 4px;padding:10px 12px;font-size:15px;line-height:1.4;color:#1C232B}
      .lw-mail{background:#FFFFFF;color:#F5F7F9;border-radius:14px;padding:16px 18px;display:flex;flex-direction:column;gap:8px;font-size:15px;line-height:1.45}
      .lw-mail .meta{font-size:13px;color:#A3ADB8;border-bottom:1px solid #B9C2CC;padding-bottom:8px}
      .lw-mail .subj{font-weight:700;font-size:16px}
      .lw-mail a{color:#1d4ed8;font-weight:600}
      .lw-hist{width:100%;border-collapse:collapse;font-size:14px}
      .lw-hist td{padding:5px 8px;border-top:1px solid rgba(28,35,43,0.115);white-space:nowrap}
      .lw-hist tr.cur td{color:#7A4D00;font-weight:600}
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
      phone.append(el("div", "who", T("alert_sms") + " · LakeNexus"), el("div", "lw-bubble", T("alert_msg_now")));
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

  // ---------- 24: bloom risk for the next 5 days (tab 4), experimental ----------
  const LOC = { en: "en-GB", ro: "ro-RO", el: "el-GR", hr: "hr-HR", no: "nb-NO", cs: "cs-CZ" };
  const numPer = (n, opts) => Object.fromEntries(LANGS.map(l => [l, Number(n).toLocaleString(LOC[l], opts)]));
  const EUR = { style: "currency", currency: "EUR", maximumFractionDigits: 0 };
  const FC = D.forecast;
  const fcCard = document.querySelector("#tab-forecast > .dark-card");
  if (FC && fcCard) {
    const fcss = document.createElement("style");
    fcss.textContent = `
      .lw-seg{display:inline-flex;gap:4px;padding:4px;border-radius:12px;background:#F5F7F9;border:1px solid rgba(28,35,43,0.16);align-self:flex-start;flex-shrink:0;flex-wrap:wrap}
      .lw-seg button{padding:5px 12px;border-radius:9px;font-size:14px;font-weight:700;color:#4A5562;background:none;border:0;cursor:pointer}
      .lw-seg button[aria-pressed=true]{background:#0B57A4;color:#FFFFFF}
      .lw-seg button:not([aria-pressed=true]):hover{color:#1C232B}
      .lw-fc{display:flex;flex-direction:column;gap:12px;flex:1;min-height:0;overflow-y:auto}
      .lw-fc .modes{display:flex;flex-wrap:wrap;gap:6px}
      .lw-fc .modes button{padding:5px 12px;border-radius:999px;font-size:13px;font-weight:700;border:1px solid rgba(28,35,43,0.25);background:#F5F7F9;color:#323C47;cursor:pointer}
      .lw-fc .modes button[aria-pressed=true]{border-color:#0B57A4;color:#7A4D00;background:rgba(11,87,164,0.12)}
      .lw-grid{display:grid;grid-template-columns:minmax(110px,1.3fr) repeat(5,minmax(58px,1fr));gap:4px}
      .lw-grid .hd{font-size:13px;color:#4A5562;font-weight:600;text-align:center;line-height:1.25;padding:2px 0}
      .lw-grid .hd b{display:block;color:#1C232B;font-size:14px}
      .lw-grid .zn{font-size:14px;color:#1C232B;font-weight:600;display:flex;flex-direction:column;justify-content:center;line-height:1.2}
      .lw-grid .zn span{font-size:12px;color:#4A5562;font-weight:500}
      .lw-cell{border-radius:8px;border:1px solid;text-align:center;padding:6px 2px;font-size:13px;font-weight:700;line-height:1.2;cursor:help}
      .lw-cell small{display:block;font-size:12px;font-weight:600;opacity:.8}
      .lw-cell.high{background:rgba(200,50,43,0.22);border-color:rgba(200,50,43,0.55);color:#B3261E}
      .lw-cell.medium{background:rgba(217,138,0,0.18);border-color:rgba(217,138,0,0.5);color:#7A4D00}
      .lw-cell.low{background:rgba(46,139,87,0.1);border-color:rgba(46,139,87,0.3);color:#1E6B3A}
      .lw-cell.case{outline:2px solid #FFFFFF;outline-offset:1px}
      .lw-hit{border-left:3px solid #0B57A4;padding:6px 10px;background:rgba(11,87,164,0.08);border-radius:0 8px 8px 0;font-size:14px;color:#7A4D00;line-height:1.4}
      .lw-fc details{font-size:14px;color:#323C47;line-height:1.45}
      .lw-fc summary{cursor:pointer;font-weight:700;color:#1C232B}
      .lw-fc details p{margin:6px 0 0}
    `;
    document.head.appendChild(fcss);
    const R = FC.rule, H = R.horizon, NR = R.rain_days;
    const clip = x => Math.max(0, Math.min(1, x));
    // the same rule as pipeline/lakewatch_data/bloom_risk.py risk()
    const riskOf = (inp, tmax, rain, k) => {
      const w = R.weights, fade = Math.exp(-k / R.decay_days);
      const level = clip((inp.score || 0) / R.level_full) * fade;
      const trend = clip((inp.rise || 0) / R.trend_full) * fade;
      const t = tmax.slice(0, k).filter(x => x != null);
      const warm = t.length ? clip((t.reduce((a, b) => a + b, 0) / t.length - R.warm_from) / (R.warm_to - R.warm_from)) : 0;
      const r = rain.slice(k - 1, k - 1 + NR).filter(x => x != null);
      const dry = r.length ? 1 - clip(r.reduce((a, b) => a + b, 0) / R.dry_mm) : 0;
      const value = w.level * level + w.trend * trend + w.warm * warm + w.dry * dry;
      const rd = x => Math.round(x * 100) / 100;
      return { risk: rd(value), level: value >= R.high ? "high" : value >= R.medium ? "medium" : "low",
        parts: { level: rd(w.level * level), trend: rd(w.trend * trend), warm: rd(w.warm * warm), dry: rd(w.dry * dry) } };
    };

    const original = [...fcCard.children];
    const seg = el("div", "lw-seg");
    const bChart = el("button", "", T("fc_tab_chart")), bRisk = el("button", "", T("fc_tab_risk"));
    [bChart, bRisk].forEach(b => { b.type = "button"; seg.append(b); });
    const panel = el("div", "lw-fc");
    fcCard.prepend(seg);
    fcCard.append(panel);
    const setView = v => {
      original.forEach(c => { c.style.display = v === "risk" ? "none" : ""; });
      panel.style.display = v === "risk" ? "" : "none";
      bChart.setAttribute("aria-pressed", String(v !== "risk"));
      bRisk.setAttribute("aria-pressed", String(v === "risk"));
    };
    bChart.addEventListener("click", () => setView("chart"));
    bRisk.addEventListener("click", () => { setView("risk"); render(); });

    const top = el("div");
    const eh = el("div", "lw-row");
    const exp = badge("fc_experimental", "sim"); exp.title = T("fc_experimental_tip");
    eh.append(el("div", "eyebrow", T("fc_eyebrow")), exp);
    top.append(eh, el("h2", "text-xl font-bold text-white", T("fc_title")));
    const modes = el("div", "modes");
    const MODES = [["replay", T("fc_mode_replay", { date: dateOf(FC.replay.issued, false) })],
                   ["today", T("fc_mode_today", { date: dateOf(FC.today.issued, false) })],
                   ["live", T("fc_mode_live")]];
    let mode = "replay";
    const mButtons = MODES.map(([m, label]) => {
      const b = el("button", "", label); b.type = "button";
      b.addEventListener("click", () => { mode = m; render(); });
      modes.append(b); return b;
    });
    const issued = el("div", "lw-note"), body = el("div");
    const legend = el("div", "lw-row");
    ["low", "medium", "high"].forEach(k => {
      const c = el("span", "lw-cell " + k, T("fc_" + k)); c.style.cssText = "padding:2px 10px;cursor:default"; legend.append(c);
    });
    const det = el("details");
    const bt = FC.backtest;
    det.append(el("summary", "", T("fc_method_title")), el("p", "", T("fc_method")),
      el("p", "", T("fc_backtest", { right: bt.warnings_right, warn: bt.warnings, p: Math.round(1 / bt.precision),
        b: Math.round(1 / bt.base_rate), rec: Math.round(bt.recall * 100) })));
    panel.append(top, modes, issued, body, legend, det);

    let live = null, liveState = "idle";
    const fetchLive = () => {
      liveState = "loading";
      const L = FC.live;
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${L.lat}&longitude=${L.lon}` +
        `&daily=temperature_2m_max,precipitation_sum&past_days=${NR - 1}&forecast_days=${H + 1}&timezone=Europe%2FBucharest`;
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 9000);
      fetch(url, { signal: ctl.signal }).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => {
        const t = j.daily.time, i0 = NR - 1;
        const tmax = j.daily.temperature_2m_max.slice(i0 + 1, i0 + 1 + H);
        const rain = j.daily.precipitation_sum.slice(1, i0 + 1 + H);
        const iss = t[i0], zones = {};
        Object.entries(L.inputs).forEach(([zid, inp0]) => {
          const old = !inp0.pass_day || (Date.parse(iss) - Date.parse(inp0.pass_day)) / 864e5 > R.pass_window_days;
          const inp = old ? { score: null, rise: null, pass_day: inp0.pass_day } : inp0;
          zones[zid] = { inputs: inp, old, days: Array.from({ length: H }, (_, k) => riskOf(inp, tmax, rain, k + 1)) };
        });
        live = { issued: iss, days: t.slice(i0 + 1, i0 + 1 + H), tmax, rain: rain.slice(NR - 1), zones };
        liveState = "ok";
      }).catch(() => { liveState = "offline"; }).finally(() => { clearTimeout(to); if (mode === "live") render(); });
    };

    const caseZone = codeOf(D.case.zone_id), caseDay = (D.cases.find(c => c.id === D.case.id) || D.case).opened_at;
    const caseLocal = new Date(caseDay).toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" });
    const render = () => {
      mButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(MODES[i][0] === mode)));
      if (mode === "live" && liveState === "idle") fetchLive();
      const f = mode === "replay" ? FC.replay : mode === "today" ? FC.today : live;
      if (!f) {
        issued.textContent = T(liveState === "offline" ? "fc_live_offline" : "fc_live_loading");
        body.replaceChildren();
        return;
      }
      const first = Object.values(f.zones)[0];
      if (mode === "replay") issued.textContent = T("fc_issued_replay", { date: dateOf(f.issued), id: D.case.id });
      else if (mode === "today") issued.textContent = T("fc_issued_today", { date: dateOf(f.issued) });
      else issued.textContent = T("fc_issued_live", { date: dateOf(f.issued), pass: dateOf(first.inputs.pass_day) }) +
        (first.old ? " " + T("fc_live_old") : "");
      const g = el("div", "lw-grid");
      g.append(el("div", "hd", T("fc_zone")));
      f.days.forEach((d, i) => {
        const h = el("div", "hd");
        const b = el("b", "", T("fc_day", { date: dateOf(d, false) }));
        const w = el("span", "", `${f.tmax[i] == null ? "–" : Math.round(f.tmax[i])} °C · ${f.rain[i] == null ? "–" : Math.round(f.rain[i])} mm`);
        w.setAttribute("translate", "no");
        h.append(b, w); g.append(h);
      });
      Object.entries(f.zones).forEach(([zid, z]) => {
        const code = codeOf(zid);
        const zn = el("div", "zn");
        zn.append(document.createTextNode(code), el("span", "", U["zone_" + code] ? T("zone_" + code) : ""));
        g.append(zn);
        z.days.forEach((r, i) => {
          const c = el("div", "lw-cell " + r.level);
          c.append(el("span", "", T("fc_" + r.level)));
          const n = el("small", "", numPer(r.risk, { minimumFractionDigits: 2 })[lang()]); n.setAttribute("translate", "no");
          c.append(n);
          const p = r.parts, nf = x => numPer(x, { minimumFractionDigits: 2 });
          c.title = T("fc_cell_tip", { risk: nf(r.risk), a: nf(p.level), b: nf(p.trend), c: nf(p.warm), d: nf(p.dry) });
          if (mode === "replay" && code === caseZone && f.days[i] === caseLocal) c.classList.add("case");
          g.append(c);
        });
      });
      const parts = [g];
      if (mode === "replay") {
        const z = f.zones[D.case.zone_id];
        const i = z ? z.days.findIndex(r => r.level === "high") : -1;
        if (i >= 0 && f.days[i] <= caseLocal) parts.push(el("div", "lw-hit", T("fc_hit", { id: D.case.id, date: dateOf(caseLocal),
          zone: per("zone_" + caseZone), from: dateOf(f.days[i], false) })));
      }
      body.replaceChildren(...parts);
      body.style.cssText = "display:flex;flex-direction:column;gap:10px";
    };
    // numbers in the cells follow the language
    document.addEventListener("lakewatch:lang", () => { if (panel.style.display !== "none") render(); });
    setView("chart");
  }

  // ---------- 25 / 26: impact counter (footer) and "with and without LakeNexus" ----------
  const IM = D.impact;
  const fLeft = document.querySelector("footer > div.truncate");
  if (IM && fLeft) {
    const icss = document.createElement("style");
    icss.textContent = `
      .lw-imp{display:inline-flex;align-items:baseline;gap:6px;background:none;border:0;padding:0;font:inherit;color:#4A5562;cursor:pointer;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
      .lw-imp b{color:#7A4D00;font-weight:800;font-variant-numeric:tabular-nums}
      .lw-imp:hover b{color:#0B57A4}
      .lw-imp:hover .lb{color:#1C232B}
      .lw-pres{margin-left:14px;color:#7A4D00;font-weight:700;text-decoration:none;white-space:nowrap;display:inline-flex;align-items:center;gap:7px}
      .lw-pres:hover{color:#0B57A4;text-decoration:underline}
      .lw-cmp svg{width:100%;height:auto;display:block;background:#F5F7F9;border:1px solid rgba(28,35,43,0.13);border-radius:14px}
      .lw-cmp .tbls{display:grid;grid-template-columns:1fr;gap:14px}
      @media (min-width:760px){.lw-cmp .tbls{grid-template-columns:1fr 1fr}}
      .lw-cmp table{width:100%;border-collapse:collapse;font-size:14px}
      .lw-cmp caption{text-align:left;font-weight:700;color:#1C232B;padding-bottom:6px;font-size:14px}
      .lw-cmp th,.lw-cmp td{padding:5px 8px;border-top:1px solid rgba(28,35,43,0.115);text-align:right;white-space:nowrap}
      .lw-cmp th{color:#4A5562;font-weight:600}
      .lw-cmp td:first-child,.lw-cmp th:first-child{text-align:left;color:#323C47;white-space:normal}
      .lw-cmp td.lw{color:#7A4D00;font-weight:700}
      .lw-cmp tr.saved td{color:#1E6B3A;font-weight:800;font-size:15px}
      .lw-cmp .lg{display:flex;flex-wrap:wrap;gap:14px;font-size:13px;color:#4A5562;align-items:center}
      .lw-cmp .lg i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px;vertical-align:-1px}
    `;
    document.head.appendChild(icss);
    const TD = IM.to_date;
    const ITEMS = [["episodes", TD.episodes, "im_episodes"], ["days", TD.days_earlier, "im_days"],
                   ["samples", TD.samples_routine - TD.samples_targeted, "im_samples"], ["eur", TD.saved, "im_saved"]];
    const btn = el("button", "lw-imp"); btn.type = "button";
    btn.title = T("im_tip");
    btn.append(el("span", "lb", T("im_since", { date: dateOf(IM.first_day) })));
    const nums = ITEMS.map(([k, n, key], i) => {
      if (i) btn.append(el("span", "", "·"));
      const b = el("b"); b.setAttribute("translate", "no");
      btn.append(b, el("span", "lb", T(key)));
      return [b, n, k === "eur"];
    });
    const show = f => nums.forEach(([b, n, eur]) => {
      const v = Math.round(n * f);
      b.textContent = eur ? v.toLocaleString(LOC[lang()], EUR) : v.toLocaleString(LOC[lang()]);
    });
    fLeft.replaceChildren(btn);
    // presentation mode for the projector
    const pres = el("a", "lw-pres"); pres.href = "present.html"; pres.title = T("pr_title");
    pres.addEventListener("click", () => { pres.href = "present.html?lang=" + lang(); });
    const pi = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    pi.setAttribute("viewBox", "0 0 24 24"); pi.setAttribute("width", "14"); pi.setAttribute("height", "14");
    pi.setAttribute("aria-hidden", "true"); pi.innerHTML = '<path d="M7 4.5v15l13-7.5z" fill="currentColor"/>';
    pres.append(pi, el("span", "", T("pr_open")));
    fLeft.append(pres);
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) show(1);
    else {
      const t0 = performance.now(), dur = 1600;
      const step = now => { const x = Math.min(1, (now - t0) / dur); show(1 - Math.pow(1 - x, 3)); if (x < 1) requestAnimationFrame(step); };
      show(0); requestAnimationFrame(step);
    }
    document.addEventListener("lakewatch:lang", () => show(1));

    // the comparison dialog
    const dlg = el("dialog", "lw-dlg lw-cmp");
    document.body.append(dlg);
    const NS = "http://www.w3.org/2000/svg";
    const S = (tag, attrs, text) => {
      const e = document.createElementNS(NS, tag);
      Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
      if (text != null) e.textContent = text;
      return e;
    };
    const monthPer = iso => { const [y, m] = iso.split("-").map(Number); return Object.fromEntries(LANGS.map(l => [l, `${U.months[l][m - 1]} ${y}`])); };
    const textOf = obj => { register(LANGS.map(l => obj[l])); return obj.en; };
    const fmt = (n, eur) => numPer(n, eur ? EUR : undefined);
    const build = () => {
      const inner = el("div", "in");
      const hd = el("div", "hd");
      const h = el("div", "lw-row");
      h.append(el("div", "lw-h2", T("cmp_title")));
      const x = el("button", "lw-btn dismiss", T("close")); x.type = "button";
      x.addEventListener("click", () => dlg.close());
      hd.append(h, x);
      inner.append(hd, el("div", "lw-note", T("cmp_sub", { from: dateOf(IM.first_day), to: dateOf(IM.last_day) })));

      // timeline
      const W = 960, X0 = 182, X1 = 944, Y = { ep: 82, rt: 150, lw: 214 }, HGT = 290;
      const d0 = Date.parse(IM.first_day), d1 = Date.parse(IM.last_day);
      const xOf = iso => X0 + (Date.parse(iso.slice(0, 10)) - d0) / (d1 - d0) * (X1 - X0);
      const dayW = (X1 - X0) / ((d1 - d0) / 864e5);
      const svg = S("svg", { viewBox: `0 0 ${W} ${HGT}`, role: "img", "aria-label": T("cmp_title") });
      [["ep", "cmp_lane_ep"], ["rt", "cmp_lane_routine"], ["lw", "cmp_lane_lw"]].forEach(([k, key]) => {
        svg.append(S("line", { x1: X0, x2: X1, y1: Y[k], y2: Y[k], stroke: "rgba(255,255,255,.10)" }));
        svg.append(S("text", { x: 14, y: Y[k] + 5, fill: "#B9C2CC", "font-size": 14, "font-weight": 600 }, T(key)));
      });
      // months
      const start = new Date(IM.first_day);
      for (let m = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1)); m <= d1; m.setUTCMonth(m.getUTCMonth() + 1)) {
        const iso = m.toISOString().slice(0, 10), xx = xOf(iso);
        svg.append(S("line", { x1: xx, x2: xx, y1: 30, y2: HGT - 34, stroke: "rgba(255,255,255,.06)" }));
        const lab = m.getUTCMonth() === 0 ? monthPer(iso) : Object.fromEntries(LANGS.map(l => [l, U.months[l][m.getUTCMonth()]]));
        svg.append(S("text", { x: xx + 3, y: HGT - 14, fill: "#5C6773", "font-size": 12 }, textOf(lab)));
      }
      // stagger labels that would overlap
      const used = {};
      const rowFor = (lane, xx, w = 40) => {
        const rows = used[lane] = used[lane] || [];
        let r = 0;
        while ((rows[r] || []).some(([a, b]) => xx < b && xx + w > a)) r++;
        (rows[r] = rows[r] || []).push([xx, xx + w]);
        return r;
      };
      const COL = { red: "#C8322B", yellow: "#E0A800" };
      IM.episodes.forEach(e => {
        const xa = xOf(e.first_day), wd = Math.max(4, xOf(e.last_day) - xa + dayW);
        const col = COL[e.level] || "#E0A800";
        const r = rowFor("ep", xa);
        svg.append(S("rect", e.simulated
          ? { x: xa, y: Y.ep - 9, width: wd, height: 18, rx: 4, fill: "none", stroke: col, "stroke-dasharray": "4 3", "stroke-width": 1.5 }
          : { x: xa, y: Y.ep - 9, width: wd, height: 18, rx: 4, fill: col, "fill-opacity": .75 }));
        const t = S("text", { x: xa, y: Y.ep - 15 - r * 15, fill: e.simulated ? "#7B8794" : "#FFFFFF", "font-size": 12, "font-weight": 700 }, e.id);
        svg.append(t);
        if (e.simulated) svg.append(S("text", { x: xa, y: Y.ep + 24, fill: "#7B8794", "font-size": 11 }, T("cmp_sim")));
        // LakeNexus: from the day it is found to the end of the episode
        const xd = xOf(e.detected);
        svg.append(S("rect", { x: xd, y: Y.lw - 7, width: Math.max(4, xOf(e.last_day) - xd + dayW), height: 14, rx: 4,
          fill: e.simulated ? "none" : "#0B57A4", stroke: "#0B57A4", "stroke-dasharray": e.simulated ? "4 3" : "none" }));
        const rr = rowFor("lw", xd);
        svg.append(S("text", { x: xd, y: Y.lw + 23 + rr * 14, fill: e.simulated ? "#7B8794" : "#F5CF6B", "font-size": 12, "font-weight": 700 },
          T("cmp_days", { n: e.days_earlier })));
      });
      IM.visits.forEach(v => {
        const xx = xOf(v.day);
        svg.append(S("circle", v.episode
          ? { cx: xx, cy: Y.rt, r: 7, fill: "#B6DEC5", stroke: "#F5F7F9", "stroke-width": 2 }
          : { cx: xx, cy: Y.rt, r: 6, fill: "none", stroke: "#5C6773", "stroke-width": 2 }));
        if (v.episode) svg.append(S("text", { x: xx, y: Y.rt - 13, fill: "#B6DEC5", "font-size": 12, "font-weight": 700, "text-anchor": "middle" }, v.episode));
      });
      const xn = xOf(D.as_of_local.slice(0, 10));
      svg.append(S("line", { x1: xn, x2: xn, y1: 22, y2: HGT - 34, stroke: "#B9C2CC", "stroke-dasharray": "3 4", "stroke-width": 1.2 }));
      svg.append(S("text", { x: xn, y: 16, "text-anchor": "middle", fill: "#B9C2CC", "font-size": 12, "font-weight": 700 }, T("cmp_now")));
      inner.append(svg);
      const lg = el("div", "lg");
      const li1 = el("span"); const i1 = el("i"); i1.style.background = "#B6DEC5"; li1.append(i1, el("span", "", T("cmp_caught")));
      const li2 = el("span"); const i2 = el("i"); i2.style.border = "2px solid #5C6773"; li2.append(i2, el("span", "", T("cmp_missed")));
      lg.append(li1, li2);
      inner.append(lg);

      // totals
      const tbls = el("div", "tbls");
      const table = (capKey, vals, P) => {
        const t = el("table"); t.append(el("caption", "", T(capKey, vals)));
        const hr = el("tr"); hr.append(el("th", "", ""), el("th", "", T("cmp_col_routine")), el("th", "", T("cmp_lane_lw")));
        const th = el("thead"); th.append(hr); t.append(th);
        const tb = el("tbody");
        const row = (key, a, b, cls) => {
          const tr_ = el("tr", cls || "");
          const ta = el("td", "", a), tb_ = el("td", "lw", b);
          ta.setAttribute("translate", "no"); tb_.setAttribute("translate", "no");
          tr_.append(el("td", "", T(key)), ta, tb_); tb.append(tr_);
        };
        const L = lang();
        row("cmp_row_found", `${P.caught_by_routine} / ${P.episodes}`, `${P.episodes} / ${P.episodes}`);
        row("cmp_row_days", "–", "+" + fmt(P.days_earlier)[L]);
        row("cmp_row_visits", fmt(P.visits)[L], fmt(P.episodes)[L]);
        row("cmp_row_samples", fmt(P.samples_routine)[L], fmt(P.samples_targeted)[L]);
        row("cmp_row_cost", fmt(P.cost_routine, true)[L], fmt(P.cost_targeted, true)[L]);
        const sv = el("tr", "saved");
        const s1 = el("td", "", ""), s2 = el("td", "", fmt(P.saved, true)[L]); s2.setAttribute("translate", "no");
        sv.append(el("td", "", T("cmp_row_saved")), s1, s2); tb.append(sv);
        t.append(tb); return t;
      };
      const v0 = IM.visits[0].day, vN = IM.visits[IM.visits.length - 1].day;
      tbls.append(table("cmp_to_date", { date: dateOf(D.as_of_local.slice(0, 10)) }, IM.to_date),
                  table("cmp_year", { from: monthPer(v0), to: monthPer(vN) }, IM.year));
      inner.append(tbls);
      inner.append(el("div", "lw-note", T("cmp_assume", { n: IM.routine_points })));
      inner.append(el("div", "lw-note", T("im_cost_note", { visit: fmt(IM.costs.field_visit), sample: fmt(IM.costs.lab_sample) })));
      const sim = IM.episodes.find(e => e.simulated);
      if (sim) inner.append(el("div", "lw-note", T("cmp_count_note", { id: sim.id })));
      const co = el("a", "lw-go lw-cost"); co.href = "cost.html?lang=" + lang();
      co.style.alignSelf = "flex-start"; co.style.textDecoration = "none";
      co.append(el("span", "", T("co_link")), el("span", "", " →"));
      inner.append(co);
      dlg.replaceChildren(inner);
    };
    btn.addEventListener("click", () => { build(); dlg.showModal(); });
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
    document.addEventListener("lakewatch:lang", () => { if (dlg.open) build(); });
  }

  // ---------- 27 / 28: pollution sources and citizen reports on the map (tab 2) ----------
  const ML = D.map_layers;
  const mapEl = document.getElementById("realLakeMap");
  const pressRow = document.querySelector('[data-layer="layer-pressures"]')?.closest("label");
  if (ML && mapEl && pressRow && typeof L !== "undefined") {
    const mcss = document.createElement("style");
    mcss.textContent = `
      .lw-src{display:inline-flex;align-items:center;gap:6px;transform:translate(-11px,-11px);white-space:nowrap;width:max-content}
      .lw-src i{width:22px;height:22px;border-radius:50%;background:#8A5A00;color:#FFFFFF;font-style:normal;font-size:14px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(224,168,0,0.6);border:2px solid #FFFFFF}
      .lw-src span{background:rgba(255,255,255,0.9);border:1px solid rgba(224,168,0,0.5);color:#7A4D00;font-size:13px;font-weight:700;padding:1px 7px;border-radius:6px}
      .lw-rep{width:24px;height:24px;border-radius:50%;transform:translate(-12px,-12px);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:900;color:#FFFFFF;border:2px solid #FFFFFF;box-shadow:0 2px 8px rgba(28,35,43,0.175)}
      .lw-rep.ex{border-style:dashed}
      .lw-pop{display:flex;flex-direction:column;gap:5px;min-width:230px;max-width:290px;font-size:13px;line-height:1.4;color:#323C47}
      .lw-pop b{color:#1C232B;font-size:14px}
      .lw-pop a{color:#93c5fd;text-decoration:underline}
      .lw-pop img{max-width:100%;border-radius:8px}
      .lw-chk{font-weight:700}
      .lw-chk.confirmed{color:#B3261E}.lw-chk.not_seen{color:#1E6B3A}.lw-chk.no_image,.lw-chk.pending{color:#4A5562}.lw-chk.cannot_see{color:#7dd3fc}
    `;
    document.head.appendChild(mcss);
    const RES_COL = { confirmed: "#B3261E", not_seen: "#24744A", no_image: "#5C6773", pending: "#5C6773", cannot_see: "#0B57A4" };
    const RES_SYM = { confirmed: "✓", not_seen: "–", no_image: "?", pending: "…", cannot_see: "·" };
    const SRC_SYM = { inflow: "≈", agriculture: "▤", fishery: "◆", urban: "▦" };
    const KIND_KEY = { green_water: "rep_green", scum: "rep_scum", dead_fish: "rep_fish", smell: "rep_smell", other: "rep_other" };
    const LVL = { red: "RED", yellow: "AMBER", green: "GREEN" };
    const zoneName = code => U["zone_" + code] ? per("zone_" + code) : Object.fromEntries(LANGS.map(l => [l, code]));
    const joinPer = objs => Object.fromEntries(LANGS.map(l => [l, objs.map(o => o[l]).join(", ")]));

    // layer switches, next to the page's own
    const row = (labelKey, swatch) => {
      const lab = el("label", "flex items-start gap-2.5 cursor-pointer group");
      const cb = el("input", "yellow-check mt-0.5"); cb.type = "checkbox"; cb.checked = true;
      const sw = el("span", "mt-1 shrink-0"); sw.style.cssText = swatch;
      lab.append(cb, sw, el("span", "text-sm sm:text-[15px] text-slate-300 group-hover:text-white leading-snug", T(labelKey)));
      return [lab, cb];
    };
    const [rowS, cbS] = row("ml_layer_sources", "width:13px;height:13px;border-radius:50%;background:#E0A800;border:2px solid #FFFFFF");
    const [rowR, cbR] = row("ml_layer_reports", "width:13px;height:13px;border-radius:50%;background:#C8322B;border:2px dashed #FFFFFF");
    pressRow.after(rowS, rowR);

    const TLm = D.timeline, siM = TLm ? TLm.start_index : 0;
    const levelNow = code => {
      const k = TLm ? TLm.zones.indexOf(code) : -1;
      return k < 0 ? null : ({ r: "red", y: "yellow", g: "green" })[TLm.levels[siM][k]] || null;
    };
    const groups = { src: L.layerGroup(), rep: L.layerGroup() };
    const sourcePopup = s => {
      const box = el("div", "lw-pop");
      box.append(el("b", "", T(`ml_src_${s.kind}_t`)), el("div", "", T(`ml_src_${s.kind}_d`)),
        el("div", "", T("ml_affects", { zones: joinPer(s.affects.map(c => zoneName(c))) })));
      if (s.affects.length === 1) {
        const lv = levelNow(s.affects[0]);
        if (lv) box.append(el("div", "lw-chk " + (lv === "green" ? "not_seen" : "confirmed"),
          T("ml_zone_now", { zone: s.affects[0], date: dateOf(D.as_of_local.slice(0, 10)), level: per(LVL[lv]) })));
      }
      const act = el("div"); act.append(el("span", "", "→ "), el("span", "", T(`ml_act_${s.kind}`)));
      box.append(act, el("div", "lw-note", T("ml_approx")));
      const src = el("div", "lw-note");
      const a = el("a", "", s.ref_title); a.href = s.ref; a.target = "_blank"; a.rel = "noopener"; a.setAttribute("translate", "no");
      src.append(el("span", "", T("ml_source")), document.createTextNode(": "), a);
      box.append(src);
      return box;
    };
    const reportPopup = (r, c) => {
      const box = el("div", "lw-pop");
      const h = el("div", "lw-row");
      h.append(el("b", "", T(KIND_KEY[r.kind] || "rep_other")));
      h.append(r.example ? badge("rep_example", "sim") : el("span", "lw-note", T("ml_mine")));
      box.append(h, el("div", "", `${codeOf(r.zone_id)} · `), el("div", "lw-note", T("ml_rep_when", { date: dateTimeOf(new Date(r.reported_at)) })));
      box.children[1].append(el("span", "", T("zone_" + codeOf(r.zone_id))));
      if (r.comment) { const cm = el("div", "", r.comment); cm.setAttribute("translate", "no"); box.append(cm); }
      if (r.photo) { const im = el("img"); im.src = r.photo; im.alt = ""; box.append(im); }
      box.append(el("div", "lw-chk " + c.result, satCheckText(c)), el("div", "lw-note", T("ml_check_note")));
      return box;
    };
    const draw = () => {
      if (typeof leafletMap === "undefined" || !leafletMap) return false;
      const on = typeof currentLakeKey === "undefined" || currentLakeKey === "Brateș";
      rowS.style.display = rowR.style.display = on ? "" : "none";
      [["src", cbS], ["rep", cbR]].forEach(([k, cb]) => {
        const want = on && cb.checked, has = leafletMap.hasLayer(groups[k]);
        if (want && !has) groups[k].addTo(leafletMap); else if (!want && has) leafletMap.removeLayer(groups[k]);
      });
      groups.src.clearLayers(); groups.rep.clearLayers();
      ML.sources.forEach(s => {
        const ll = [s.lonlat[1], s.lonlat[0]];
        if (s.affects.length === 1) {
          L.polyline([ll, ML.centroids[s.affects[0]]], { color: "#E0A800", weight: 2.5, dashArray: "5 6", opacity: .85 }).addTo(groups.src);
        }
        const icon = L.divIcon({ className: "", iconSize: [0, 0],
          html: `<div class="lw-src"><i translate="no">${SRC_SYM[s.kind] || "!"}</i></div>` });
        L.marker(ll, { icon }).bindPopup(() => sourcePopup(s), { maxWidth: 320 })
          .bindTooltip(T(`ml_src_${s.kind}_t`), { direction: "top", offset: [0, -14] }).addTo(groups.src);
      });
      const mine = store.get(REPS).filter(r => r.lake_id === "brates" || !r.lake_id);
      ML.samples.concat(mine).forEach((r, i) => {
        const code = codeOf(r.zone_id), c0 = ML.centroids[code];
        if (!c0) return;
        const ang = i * 2.4, rad = 0.0018 * (1 + (i % 3) * 0.45);
        const ll = [c0[0] + rad * Math.sin(ang), c0[1] + rad * Math.cos(ang) / Math.cos(c0[0] * Math.PI / 180)];
        const c = r.example ? r.check : satCheck(code, r.kind, r.reported_at);
        const icon = L.divIcon({ className: "", iconSize: [0, 0],
          html: `<div class="lw-rep${r.example ? " ex" : ""}" style="background:${RES_COL[c.result]}" translate="no">${RES_SYM[c.result]}</div>` });
        L.marker(ll, { icon }).bindPopup(() => reportPopup(r, c), { maxWidth: 320 }).addTo(groups.rep);
      });
      return true;
    };
    [cbS, cbR].forEach(cb => cb.addEventListener("change", draw));
    const later = () => setTimeout(draw, 80);
    document.querySelectorAll(".lake-pill, .role-chip, [data-tab='tab-map']").forEach(b => b.addEventListener("click", later));
    window.addEventListener("storage", later);
    const start = () => { if (!draw()) setTimeout(start, 300); };
    if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", () => setTimeout(start, 0)); else start();
  }

  // index.html?lake=Zaghen: open that lake on the map (links from the report and the new-lake page)
  const want = new URLSearchParams(location.search).get("lake");
  const pill = want && [...document.querySelectorAll(".lake-pill")].find(p => p.dataset.lake === want);
  if (pill) {
    document.querySelector('[data-tab="tab-map"]')?.click();
    setTimeout(() => pill.click(), 60);
  }
})();
