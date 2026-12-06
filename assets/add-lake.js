// "Add a lake in 5 minutes" (add-lake.html).
// Draw the shore on the map; the browser reads a year of Sentinel-2 L2A from the AWS Open Data archive
// (sentinel-cogs, which allows reading from any web page) and computes chlorophyll pass by pass with the rules
// of pipeline/onboard_lake.py. Offline, the recorded run of Lake Snagov (data/onboarded/snagov.js) is replayed.
(() => {
  "use strict";
  const D = window.LAKEWATCH_DATA || {};
  const U = D.ui || {};
  const LANGS = ["en", "ro", "el", "hr", "no", "cs"];

  // ---------------- engine: the same steps as pipeline/onboard_lake.py ----------------
  const BUCKET = "https://sentinel-cogs.s3.us-west-2.amazonaws.com";
  const SCL_BAD = [0, 1, 3, 8, 9, 10, 11];
  const MIN_WATER_PIXELS = 15, MIN_CLEAR = 0.10, OK_CLEAR = 0.50, MAX_CLEAR_NIR = 0.08;
  const WINDOW_DAYS = 45, EXCLUDE_DAYS = 5, MIN_REF = 3, AMBER = 2.0, RED = 3.5, MARGIN_M = 330;

  // WGS 84 -> UTM (as lakewatch_data/mgrs.py)
  const utm = (lon, lat, zone) => {
    const A = 6378137.0, F = 1 / 298.257223563, K0 = 0.9996;
    zone = zone || Math.floor((lon + 180) / 6) + 1;
    const e2 = F * (2 - F), ep2 = e2 / (1 - e2);
    const phi = lat * Math.PI / 180, lam = (lon - (zone * 6 - 183)) * Math.PI / 180;
    const n = A / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
    const t = Math.tan(phi) ** 2, c = ep2 * Math.cos(phi) ** 2, a = Math.cos(phi) * lam;
    const m = A * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi
      - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * phi)
      + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * phi) - (35 * e2 ** 3 / 3072) * Math.sin(6 * phi));
    const x = K0 * n * (a + (1 - t + c) * a ** 3 / 6 + (5 - 18 * t + t ** 2 + 72 * c - 58 * ep2) * a ** 5 / 120) + 500000;
    let y = K0 * (m + n * Math.tan(phi) * (a ** 2 / 2 + (5 - t + 9 * c + 4 * c ** 2) * a ** 4 / 24
      + (61 - 58 * t + t ** 2 + 600 * c - 330 * ep2) * a ** 6 / 720));
    if (lat < 0) y += 1e7;
    return [zone, x, y];
  };
  const tileOf = (lon, lat) => {
    const [zone, x, y] = utm(lon, lat);
    const band = lat < 72 ? "CDEFGHJKLMNPQRSTUVWX"[Math.floor((lat + 80) / 8)] : "X";
    const col = ["ABCDEFGH", "JKLMNPQR", "STUVWXYZ"][(zone - 1) % 3][Math.floor(x / 100000) - 1];
    const row = "ABCDEFGHJKLMNPQRSTUV"[(Math.floor(y / 100000) + (zone % 2 === 0 ? 5 : 0)) % 20];
    return `${zone}${band}${col}${row}`;
  };
  const prefixOf = tile => `sentinel-s2-l2a-cogs/${parseInt(tile.slice(0, 2), 10)}/${tile[2]}/${tile.slice(3)}`;
  const sceneBase = (tile, name) => {
    const d = name.split("_")[2];
    return `${BUCKET}/${prefixOf(tile)}/${+d.slice(0, 4)}/${+d.slice(4, 6)}/${name}`;
  };
  const centreOf = ring => {
    const p = ring.slice(0, -1);
    return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  };
  // area in km2 on the sphere (as lakewatch_data/geo.py ring_area_km2)
  const areaKm2 = ring => {
    const R = 6371.0088, rad = Math.PI / 180;
    let s = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      const [x1, y1] = ring[i], [x2, y2] = ring[i + 1];
      s += (x2 - x1) * rad * (2 + Math.sin(y1 * rad) + Math.sin(y2 * rad));
    }
    return Math.abs(s * R * R / 2);
  };
  const inRing = (x, y, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < xi + (y - yi) * (xj - xi) / (yj - yi)) inside = !inside;
    }
    return inside;
  };
  const median = a => { const s = [...a].sort((p, q) => p - q), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const chlOf = ndci => Math.max(0, 14.039 + 86.115 * ndci + 194.325 * ndci ** 2);
  const r = (x, k) => Math.round(x * 10 ** k) / 10 ** k;

  const listScenes = async (tile, start, end, onMonth, signal) => {
    const rx = new RegExp(`^(S2[ABC])_${tile}_(\\d{8})_(\\d+)_L2A$`), out = [];
    let y = +start.slice(0, 4), m = +start.slice(5, 7);
    const yE = +end.slice(0, 4), mE = +end.slice(5, 7);
    const s0 = start.replace(/-/g, ""), e0 = end.replace(/-/g, "");
    while (y < yE || (y === yE && m <= mE)) {
      onMonth && onMonth(y, m);
      const res = await fetch(`${BUCKET}/?list-type=2&delimiter=/&prefix=${prefixOf(tile)}/${y}/${m}/`, { signal });
      if (!res.ok) throw new Error("list " + res.status);
      const xml = new DOMParser().parseFromString(await res.text(), "application/xml");
      [...xml.getElementsByTagName("Prefix")].forEach(p => {
        const t = p.textContent || "";
        if (t.split("/").length - 1 !== 7) return;
        const name = t.replace(/\/$/, "").split("/").pop(), mt = rx.exec(name);
        if (mt && mt[2] >= s0 && mt[2] <= e0) out.push(name);
      });
      m += 1; if (m === 13) { y += 1; m = 1; }
    }
    return out.sort();
  };

  const sceneStats = async (tile, name, outline, maxCloud, signal) => {
    const base = sceneBase(tile, name);
    const item = await (await fetch(`${base}/${name}.json`, { signal })).json();
    const props = item.properties, cloud = props["eo:cloud_cover"];
    if (cloud != null && cloud > maxCloud) return { scene: name, datetime: props.datetime, tile_cloud: cloud, skipped: true };
    const zone = parseInt(tile.slice(0, 2), 10);
    const ring = outline.coordinates[0].map(([lon, lat]) => utm(lon, lat, zone).slice(1));
    const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
    const minE = Math.min(...xs) - MARGIN_M, maxE = Math.max(...xs) + MARGIN_M, minN = Math.min(...ys) - MARGIN_M, maxN = Math.max(...ys) + MARGIN_M;
    const sclTif = await GeoTIFF.fromUrl(`${base}/SCL.tif`, { allowFullFile: false });
    const img = await sclTif.getImage();
    const [ox, oy] = img.getOrigin(), [rx, ry] = img.getResolution();
    const clamp = (v, hi) => Math.max(0, Math.min(hi, v));
    const x0 = clamp(Math.floor((minE - ox) / rx), img.getWidth()), x1 = clamp(Math.ceil((maxE - ox) / rx), img.getWidth());
    const y0 = clamp(Math.floor((maxN - oy) / ry), img.getHeight()), y1 = clamp(Math.ceil((minN - oy) / ry), img.getHeight());
    const W = x1 - x0, H = y1 - y0;
    if (W <= 0 || H <= 0) return null;
    const scl = (await img.readRasters({ window: [x0, y0, x1, y1], samples: [0], signal }))[0];
    if (!scl.some(v => v)) return null;
    const scaleOf = key => {
      const b = ((item.assets[key] || {})["raster:bands"] || [{}])[0];
      return [b.scale ?? 1, props["earthsearch:boa_offset_applied"] ? 0 : (b.offset ?? 0)];
    };
    const band = async (key, file, ten) => {
      const tif = await GeoTIFF.fromUrl(`${base}/${file}`, { allowFullFile: false });
      const im = await tif.getImage();
      const k = ten ? 2 : 1;
      const raw = (await im.readRasters({ window: [x0 * k, y0 * k, x1 * k, y1 * k], samples: [0], signal }))[0];
      const [sc, off] = scaleOf(key), out = new Float32Array(W * H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        let sum = 0, n = 0;
        for (let dj = 0; dj < k; dj++) for (let di = 0; di < k; di++) {
          const v = raw[(j * k + dj) * W * k + i * k + di];
          if (v) { sum += v; n++; }
        }
        out[j * W + i] = n ? (sum / n) * sc + off : NaN;
      }
      return out;
    };
    const [green, red, re1, nir] = await Promise.all([band("green", "B03.tif", true), band("red", "B04.tif", true),
      band("rededge1", "B05.tif", false), band("nir", "B08.tif", true)]);
    let pixels = 0, clear = 0;
    const nd = [], nirs = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const p = j * W + i;
      if (!inRing(ox + (x0 + i + 0.5) * rx, oy + (y0 + j + 0.5) * ry, ring)) continue;
      pixels++;
      const ndwi = (green[p] - nir[p]) / (green[p] + nir[p]);
      if (SCL_BAD.includes(scl[p]) || !Number.isFinite(ndwi)) continue;
      clear++;
      const ndci = (re1[p] - red[p]) / (re1[p] + red[p]);
      if ((scl[p] === 6 || ndwi > 0) && Number.isFinite(ndci)) { nd.push(ndci); if (Number.isFinite(nir[p])) nirs.push(nir[p]); }
    }
    const out = { scene: name, datetime: props.datetime, tile_cloud: cloud, pixels, clear, water: nd.length };
    if (nd.length) { out.ndci = median(nd); out.nir = nirs.length ? median(nirs) : 0; }
    return out;
  };

  const doyDistance = (a, b) => {
    const doy = s => { const d = new Date(s + "T00:00:00Z"); return Math.round((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5); };
    const d = Math.abs(doy(a) - doy(b));
    return Math.min(d, 365 - d);
  };
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const passesFrom = stats => {
    const byDay = {};
    stats.forEach(s => {
      if (!s || s.skipped || !s.pixels) return;
      const day = s.datetime.slice(0, 10);
      if (!byDay[day] || s.water > byDay[day].water) byDay[day] = s;
    });
    const out = [];
    Object.keys(byDay).sort().forEach(day => {
      const s = byDay[day], frac = s.clear / s.pixels;
      if (frac < MIN_CLEAR || s.water < MIN_WATER_PIXELS) return;
      let q = frac >= OK_CLEAR ? "ok" : "cloudy";
      if (q === "ok" && (s.nir || 0) > MAX_CLEAR_NIR) q = "suspect";
      out.push({ day, scene: s.scene, tile_cloud: s.tile_cloud, clear_pct: r(100 * frac, 1), water_pct: r(100 * s.water / s.pixels, 1),
        ndci: r(s.ndci, 4), chl: r(chlOf(s.ndci), 1), quality: q, z: null, ref_n: 0, level: null });
    });
    const ok = out.filter(p => p.quality === "ok");
    ok.forEach(p => {
      const ref = ok.filter(q => doyDistance(q.day, p.day) <= WINDOW_DAYS && Math.abs(daysBetween(p.day, q.day)) > EXCLUDE_DAYS).map(q => q.chl);
      p.ref_n = ref.length;
      if (ref.length < MIN_REF) return;
      const med = median(ref), mad = median(ref.map(v => Math.abs(v - med)));
      const sigma = Math.max(1.4826 * mad, 0.1 * Math.abs(med), 0.5);
      p.z = r((p.chl - med) / sigma, 2);
      p.level = p.z >= RED ? "red" : p.z >= AMBER ? "yellow" : "green";
    });
    return out;
  };
  const summaryOf = passes => {
    const ok = passes.filter(p => p.quality === "ok"), scored = ok.filter(p => p.level);
    const top = ok.length ? ok.reduce((a, b) => (b.chl > a.chl ? b : a)) : null;
    return { passes: passes.length, clear_passes: ok.length, median_chl: ok.length ? r(median(ok.map(p => p.chl)), 1) : null,
      max_chl: top ? top.chl : null, max_day: top ? top.day : null,
      amber: scored.filter(p => p.level === "yellow").length, red: scored.filter(p => p.level === "red").length,
      last_day: scored.length ? scored[scored.length - 1].day : null, last_level: scored.length ? scored[scored.length - 1].level : null };
  };
  window.LakeWatchOnboard = { utm, tileOf, areaKm2, passesFrom, summaryOf, sceneStats, listScenes, chlOf };

  // ---------------- page ----------------
  if (!document.getElementById("panel")) return;
  const q = new URLSearchParams(location.search);
  let saved = null;
  try { saved = (localStorage.getItem("lakewatch-lang") || "").toLowerCase(); } catch (e) {}
  let lang = (q.get("lang") || saved || "en").toLowerCase();
  if (!LANGS.includes(lang)) lang = "en";
  const pick = v => (v && typeof v === "object" ? v[lang] : v == null ? "" : String(v));
  const t = (key, vals = {}) => ((U[key] || {})[lang] || (U[key] || {}).en || key).replace(/\{(\w+)\}/g, (_, k) => pick(vals[k]));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const LOC = { en: "en-GB", ro: "ro-RO", el: "el-GR", hr: "hr-HR", no: "nb-NO", cs: "cs-CZ" };
  const num = (x, d = 1) => x == null ? "–" : Number(x).toLocaleString(LOC[lang], { minimumFractionDigits: d, maximumFractionDigits: d });
  const dateOf = iso => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return `${d} ${(U.months || {})[lang]?.[m - 1] || m} ${y}`; };
  const monthOf = (y, m) => `${(U.months || {})[lang]?.[m - 1] || m} ${y}`;

  // state
  const S = { pts: [], closed: false, name: "", months: 12, cloud: 50, log: [], result: null, running: false, stop: false, progress: 0, replay: false };

  // map
  const map = L.map("map", { doubleClickZoom: false, zoomControl: true }).setView([45.3, 26.8], 7);
  const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 18, attribution: "Tiles &copy; Esri" }).addTo(map);
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 18, opacity: .85 }).addTo(map);
  let tilesOk = false;
  const offBadge = document.getElementById("mapOff");
  sat.on("tileload", () => { tilesOk = true; offBadge.style.display = "none"; });
  sat.on("tileerror", () => { if (!tilesOk) offBadge.style.display = ""; });
  const shape = L.layerGroup().addTo(map);
  const drawShape = () => {
    shape.clearLayers();
    if (!S.pts.length) return;
    const ll = S.pts.map(p => [p[1], p[0]]);
    if (S.closed) L.polygon(ll, { color: "#0B57A4", weight: 2.5, fillColor: "#0B57A4", fillOpacity: .15 }).addTo(shape);
    else L.polyline(ll, { color: "#0B57A4", weight: 2.5, dashArray: "6 5" }).addTo(shape);
    if (!S.closed) S.pts.forEach((p, i) => L.circleMarker([p[1], p[0]], { radius: i ? 4 : 7, color: "#FFFFFF", weight: 2,
      fillColor: i ? "#0B57A4" : "#C8322B", fillOpacity: 1 }).on("click", ev => { L.DomEvent.stop(ev); if (i === 0) closeShape(); }).addTo(shape));
  };
  const outline = () => S.closed ? { type: "Polygon", coordinates: [S.pts.concat([S.pts[0]])] } : null;
  const closeShape = () => { if (S.pts.length >= 3 && !S.running) { S.closed = true; drawShape(); render(); } };
  map.on("click", e => {
    if (S.closed || S.running) return;
    S.pts.push([+e.latlng.lng.toFixed(5), +e.latlng.lat.toFixed(5)]);
    drawShape(); render();
  });

  const say = (key, vals) => { S.log.push([key, vals || {}]); if (S.log.length > 6) S.log.shift(); render(); };
  const slug = s => (s || "lake").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "lake";
  const today = () => new Date().toISOString().slice(0, 10);
  const minusMonths = (iso, n) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 10); };

  const runLive = async () => {
    const o = outline();
    if (!o) { S.log = [["al_need_outline", {}]]; render(); return; }
    S.running = true; S.stop = false; S.result = null; S.replay = false; S.log = []; S.progress = 0;
    const [cx, cy] = centreOf(o.coordinates[0]), tile = tileOf(cx, cy);
    const end = today(), start = minusMonths(end, S.months);
    const ctl = new AbortController(); S.abort = ctl;
    say("al_st_tile", { tile });
    try {
      const names = await listScenes(tile, start, end, (y, m) => say("al_st_list", { month: Object.fromEntries(LANGS.map(l => [l, `${U.months[l][m - 1]} ${y}`])) }), ctl.signal);
      say("al_st_found", { n: names.length });
      const stats = [];
      let next = 0, doneN = 0;
      const worker = async () => {
        while (next < names.length && !S.stop) {
          const i = next++, nm = names[i];
          try { stats.push(await sceneStats(tile, nm, o, S.cloud, ctl.signal)); } catch (e) { if (S.stop) return; }
          doneN++; S.progress = doneN / names.length;
          const d = nm.split("_")[2];
          S.log[S.log.length - 1] = ["al_st_read", { i: doneN, n: names.length, date: Object.fromEntries(LANGS.map(l => [l, `${+d.slice(6)} ${U.months[l][+d.slice(4, 6) - 1]} ${d.slice(0, 4)}`])) }];
          render();
        }
      };
      say("al_st_read", { i: 0, n: names.length, date: "" });
      await Promise.all(Array.from({ length: 6 }, worker));
      if (S.stop) { say("al_st_stopped"); S.running = false; render(); return; }
      const passes = passesFrom(stats);
      const read = stats.filter(s => s && !s.skipped).length, skipped = stats.filter(s => s && s.skipped).length;
      S.result = { lake: { id: slug(S.name), name: S.name || t("al_name"), outline: o, area_km2: r(areaKm2(o.coordinates[0]), 2), centre: [r(cy, 5), r(cx, 5)] },
        tile, start, end, max_cloud: S.cloud, scenes_listed: names.length, scenes_read: read, passes, summary: summaryOf(passes),
        made_by: "browser", made_at: new Date().toISOString().slice(0, 19) + "Z" };
      say("al_st_done", { read, skipped, clear: S.result.summary.clear_passes });
    } catch (e) {
      if (!S.stop) say("al_st_offline");
    }
    S.running = false; S.progress = 1; render();
  };

  const runReplay = () => {
    const R = (window.LW_ONBOARDED || {}).snagov;
    if (!R || S.running) return;
    S.pts = R.lake.outline.coordinates[0].slice(0, -1); S.closed = true; S.name = R.lake.name; S.months = 12; S.cloud = R.max_cloud;
    drawShape();
    map.fitBounds(L.polygon(S.pts.map(p => [p[1], p[0]])).getBounds(), { padding: [30, 30] });
    S.running = true; S.replay = true; S.result = null; S.log = []; S.progress = 0; S.stop = false;
    const steps = [["al_st_tile", { tile: R.tile }]];
    let y = +R.start.slice(0, 4), m = +R.start.slice(5, 7);
    for (let k = 0; k < 12; k++) {
      steps.push(["al_st_list", { month: Object.fromEntries(LANGS.map(l => [l, `${U.months[l][m - 1]} ${y}`])) }]);
      m++; if (m === 13) { y++; m = 1; }
    }
    steps.push(["al_st_found", { n: R.scenes_listed }]);
    let i = 0;
    const tick = () => {
      if (S.stop) { S.running = false; say("al_st_stopped"); return; }
      if (i < steps.length) { say(...steps[i++]); return setTimeout(tick, 140); }
      const k = i - steps.length + 1;  // reading
      const n = R.scenes_listed;
      if (k <= 40) {
        const j = Math.round(k / 40 * n), day = R.passes[Math.min(R.passes.length - 1, Math.floor(k / 40 * R.passes.length))].day;
        if (k === 1) say("al_st_read", {});
        S.log[S.log.length - 1] = ["al_st_read", { i: j, n, date: Object.fromEntries(LANGS.map(l => [l, (lang => { const [yy, mm, dd] = day.split("-").map(Number); return `${dd} ${U.months[lang][mm - 1]} ${yy}`; })(l)])) }];
        S.progress = j / n; i++; render(); return setTimeout(tick, 110);
      }
      S.result = R; S.running = false; S.progress = 1;
      say("al_st_done", { read: R.scenes_read, skipped: R.scenes_listed - R.scenes_read, clear: R.summary.clear_passes });
    };
    tick();
  };

  const download = (name, text, type) => {
    const a = el("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.append(a); a.click(); a.remove();
  };
  const csvOf = res => ["day,scene,tile_cloud_pct,clear_pct,water_pct,ndci,chl_ug_l,quality,z,level"]
    .concat(res.passes.map(p => [p.day, p.scene, p.tile_cloud ?? "", p.clear_pct, p.water_pct, p.ndci, p.chl, p.quality, p.z ?? "", p.level ?? ""].join(",")))
    .join("\n") + "\n";
  const configOf = () => {
    const o = outline();
    const end = S.result ? S.result.end : today();
    return { id: slug(S.name || (S.result && S.result.lake.name)), name: S.name || (S.result && S.result.lake.name) || "Lake",
      start: S.result ? S.result.start : minusMonths(end, S.months), end, max_cloud: S.cloud, outline: o };
  };

  const chart = res => {
    const W = 1100, H = 300, L0 = 44, R0 = 10, T0 = 12, B0 = 28;
    const NS = "http://www.w3.org/2000/svg";
    const S_ = (tag, at, txt) => { const e = document.createElementNS(NS, tag); Object.entries(at).forEach(([k, v]) => e.setAttribute(k, v)); if (txt != null) e.textContent = txt; return e; };
    const svg = S_("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart", role: "img" });
    const ps = res.passes;
    if (!ps.length) return svg;
    const d0 = Date.parse(res.start), d1 = Date.parse(res.end);
    const ymax = Math.max(10, ...ps.map(p => p.chl)) * 1.1;
    const X = iso => L0 + (Date.parse(iso) - d0) / (d1 - d0) * (W - L0 - R0), Y = v => H - B0 - v / ymax * (H - T0 - B0);
    const ok = ps.filter(p => p.quality === "ok").map(p => p.chl).sort((a, b) => a - b);
    if (ok.length >= 5) {
      const pc = f => ok[Math.min(ok.length - 1, Math.max(0, Math.round(f * (ok.length - 1))))];
      svg.append(S_("rect", { x: L0, y: Y(pc(.9)), width: W - L0 - R0, height: Math.max(1, Y(pc(.1)) - Y(pc(.9))), fill: "rgba(16,185,129,.13)" }));
    }
    const step = ymax > 120 ? 40 : ymax > 60 ? 20 : ymax > 30 ? 10 : 5;
    for (let v = 0; v <= ymax; v += step) {
      svg.append(S_("line", { x1: L0, x2: W - R0, y1: Y(v), y2: Y(v), stroke: "rgba(255,255,255,.07)" }));
      svg.append(S_("text", { x: L0 - 6, y: Y(v) + 4, fill: "#7B8794", "font-size": 11, "text-anchor": "end" }, String(v)));
    }
    const m0 = new Date(res.start + "T00:00:00Z");
    for (let m = new Date(Date.UTC(m0.getUTCFullYear(), m0.getUTCMonth() + 1, 1)); m <= d1; m.setUTCMonth(m.getUTCMonth() + 1)) {
      const x = X(m.toISOString().slice(0, 10));
      svg.append(S_("text", { x: x + 2, y: H - 9, fill: "#5C6773", "font-size": 11 }, (U.months || {})[lang]?.[m.getUTCMonth()] || ""));
    }
    const COL = { red: "#C8322B", yellow: "#E0A800", green: "#2E8B57" };
    ps.forEach(p => {
      const ok_ = p.quality === "ok";
      const c = S_("circle", ok_ ? { cx: X(p.day), cy: Y(p.chl), r: 4.5, fill: COL[p.level] || "#B9C2CC", stroke: "#F5F7F9", "stroke-width": 1.5 }
        : { cx: X(p.day), cy: Y(p.chl), r: 3.5, fill: "none", stroke: "#5C6773", "stroke-width": 1.5 });
      c.append(S_("title", {}, `${dateOf(p.day)} · ${num(p.chl)} µg/L${p.z != null ? " · z " + num(p.z, 2) : ""}`));
      svg.append(c);
    });
    return svg;
  };

  const render = () => {
    document.documentElement.lang = lang;
    document.title = "LakeNexus · " + t("al_title");
    const bar = document.getElementById("bar");
    bar.replaceChildren();
    const back = el("a", "", "← " + t("al_back")); back.href = "index.html";
    const needs = el("a", "", t("al_needs")); needs.href = `new-lake.html?lang=${lang}`;
    const sel = el("select");
    LANGS.forEach(l => { const o = el("option", "", l.toUpperCase()); o.value = l; o.selected = l === lang; sel.append(o); });
    sel.addEventListener("change", () => { lang = sel.value; try { localStorage.setItem("lakewatch-lang", lang.toUpperCase()); } catch (e) {} history.replaceState(null, "", "?lang=" + lang); render(); });
    const ll = el("label"); ll.append(t("al_lang") + " ", sel);
    const cost = el("a", "", t("co_link")); cost.href = `cost.html?lang=${lang}`;
    bar.append(back, needs, cost, el("span", "sp"), ll);
    document.getElementById("head").replaceChildren(el("div", "eye", t("al_eye")), el("h1", "", t("al_title")), el("p", "lead", t("al_lead")));
    offBadge.textContent = t("al_map_offline");

    const p = document.getElementById("panel");
    p.replaceChildren();
    // 1. draw
    const c1 = el("section", "card");
    c1.append(el("h2", "", t("al_s1")), el("p", "help", t("al_s1_help")));
    const b1 = el("div", "row");
    const bF = el("button", "btn", t("al_finish")), bU = el("button", "btn ghost", t("al_undo")), bC = el("button", "btn ghost", t("al_clear"));
    bF.disabled = S.closed || S.pts.length < 3 || S.running; bU.disabled = S.closed || !S.pts.length || S.running; bC.disabled = !S.pts.length || S.running;
    bF.onclick = closeShape;
    bU.onclick = () => { S.pts.pop(); drawShape(); render(); };
    bC.onclick = () => { S.pts = []; S.closed = false; S.result = null; S.log = []; drawShape(); render(); };
    b1.append(bF, bU, bC);
    c1.append(b1);
    if (S.closed) {
      const o = outline(), [cx, cy] = centreOf(o.coordinates[0]), a = areaKm2(o.coordinates[0]);
      c1.append(el("p", "ok", t("al_area", { area: num(a, 2), tile: tileOf(cx, cy) })));
      if (a < 0.1) c1.append(el("p", "warn", t("al_small")));
      if (a > 60) c1.append(el("p", "warn", t("al_big")));
    } else if (S.pts.length) c1.append(el("p", "help", t("al_points", { n: S.pts.length })));
    // 2. name and period
    const c2 = el("section", "card");
    c2.append(el("h2", "", t("al_s2")));
    const f = el("div", "fields");
    const nm = el("input"); nm.value = S.name; nm.placeholder = "Lacul …"; nm.oninput = () => { S.name = nm.value; };
    const per = el("select");
    [3, 6, 12].forEach(n => { const o = el("option", "", t("al_months", { n })); o.value = n; o.selected = n === S.months; per.append(o); });
    per.onchange = () => { S.months = +per.value; };
    const cl = el("select");
    [30, 50, 70].forEach(n => { const o = el("option", "", n + " %"); o.value = n; o.selected = n === S.cloud; cl.append(o); });
    cl.onchange = () => { S.cloud = +cl.value; };
    const lab = (k, c) => { const l = el("label"); l.append(el("span", "", t(k)), c); return l; };
    f.append(lab("al_name", nm), lab("al_period", per), lab("al_cloud", cl));
    c2.append(f);
    // 3. run
    const c3 = el("section", "card");
    c3.append(el("h2", "", t("al_s3")));
    const b3 = el("div", "row");
    const run = el("button", "btn go", t("al_run")); run.disabled = S.running || !S.closed || areaKm2(S.closed ? outline().coordinates[0] : [[0, 0]]) > 60;
    run.onclick = runLive;
    const rep = el("button", "btn ghost", t("al_replay")); rep.disabled = S.running; rep.onclick = runReplay;
    b3.append(run, rep);
    if (S.running) { const st = el("button", "btn ghost", t("al_stop")); st.onclick = () => { S.stop = true; S.abort && S.abort.abort(); }; b3.append(st); }
    c3.append(b3);
    if (S.running || S.log.length) {
      const pr = el("div", "prog"); const fill = el("i"); fill.style.width = Math.round(100 * S.progress) + "%"; pr.append(fill); c3.append(pr);
      const ul = el("ul", "log");
      S.log.forEach(([k, v]) => ul.append(el("li", "", t(k, v))));
      c3.append(ul);
    }
    c3.append(el("p", "note", t("al_source")));
    p.append(c1, c2, c3);

    // results
    const out = document.getElementById("result");
    out.replaceChildren();
    const R = S.result;
    if (!R) return;
    const c4 = el("section", "card wide");
    c4.append(el("h2", "", t("al_res_title", { name: R.lake.name })));
    if (R.made_by !== "browser") c4.append(el("p", "note", t("al_replay_note", { date: dateOf(R.made_at) })));
    const k = el("div", "kpis");
    const kpi = (v, lbl) => { const d = el("div", "kpi"); d.append(el("b", "", v), el("span", "", lbl)); return d; };
    const s = R.summary;
    k.append(kpi(String(s.clear_passes), t("al_k_clear")), kpi(num(s.median_chl), t("al_k_median")),
      kpi(num(s.max_chl), t("al_k_max", { date: s.max_day ? dateOf(s.max_day) : "–" })), kpi(`${s.amber} / ${s.red}`, t("al_k_flags")));
    c4.append(k, chart(R), el("p", "note", t("al_legend")));
    const b4 = el("div", "row");
    const dc = el("button", "btn ghost", t("al_csv")); dc.onclick = () => download(`${R.lake.id}-sentinel2.csv`, csvOf(R), "text/csv");
    const dj = el("button", "btn ghost", t("al_cfg")); dj.onclick = () => download("lake.json", JSON.stringify(configOf(), null, 1) + "\n", "application/json");
    b4.append(dc, dj);
    c4.append(b4, el("p", "", t("al_next")));
    const cmd = el("code", "cmd", "python pipeline/onboard_lake.py lake.json"); cmd.setAttribute("translate", "no");
    c4.append(cmd, el("p", "note", t("al_method")), el("p", "note", t("al_limits")));
    out.append(c4);
  };
  render();
  if (q.get("demo") === "1") runReplay();
})();
