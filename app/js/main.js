import { loadAll } from "./data.js";

const T = {
  ro: {
    subtitle: "Lacul Brateș, Galați", simulated: "DATE SIMULATE", zones: "Zone",
    tables: "Tabele de date",
    tablesHint: "Fiecare fișier din data/tables/ devine un tabel PostgreSQL după hackathon.",
    rows: "rânduri", showing: "Se afișează primele {n} din {total} rânduri.",
    lake: "Conturul lacului", sample: "Punct de prelevare", node: "Geamandură PelaNode",
    openCase: "Caz deschis", next: "Pasul următor", evidence: "Dovezi",
    green: "Normal", yellow: "Atenție", red: "Anomalie", area: "km²",
    loadError: "Datele nu s-au încărcat. Porniți aplicația cu: python pipeline/serve.py",
  },
  en: {
    subtitle: "Lake Brateș, Galați", simulated: "SIMULATED DATA", zones: "Zones",
    tables: "Data tables",
    tablesHint: "Each file in data/tables/ becomes a PostgreSQL table after the hackathon.",
    rows: "rows", showing: "Showing the first {n} of {total} rows.",
    lake: "Lake outline", sample: "Sampling point", node: "PelaNode buoy",
    openCase: "Open case", next: "Next step", evidence: "Evidence",
    green: "Normal", yellow: "Watch", red: "Anomaly", area: "km²",
    loadError: "The data did not load. Start the app with: python pipeline/serve.py",
  },
};
const COLORS = { green: "#2E8B57", yellow: "#E0A800", red: "#C8322B" };
const MAX_ROWS = 200;

let lang = localStorage.getItem("lakewatch.lang") || "ro";
let db = null;
let map = null;
let layers = null;

const t = (k) => T[lang][k] ?? k;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const zoneName = (z) => (lang === "ro" ? z.name_ro : z.name_en);

// Until the scoring step exists, a zone takes the level of its open case.
function zoneLevels() {
  const levels = {};
  for (const z of db.zone.rows) levels[z.id] = "green";
  for (const c of db.case.rows) if (c.status === "open") levels[c.zone_id] = c.level;
  return levels;
}

function initMap() {
  map = L.map("map", { zoomControl: true, attributionControl: true });
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 18, attribution: "Imagery © Esri · Lake outline © OpenStreetMap contributors (ODbL)",
  }).addTo(map);
  layers = L.layerGroup().addTo(map);
  // Fit the first lake (Brateș): the table also holds Zaghen, ~100 km away, which would shrink Brateș to a dot.
  const first = db.lake.geojson.features.find((f) => f.id === "brates") || db.lake.geojson.features[0];
  map.fitBounds(L.geoJSON(first).getBounds(), { padding: [20, 20] });
}

function drawMap() {
  layers.clearLayers();
  const levels = zoneLevels();
  L.geoJSON(db.lake.geojson, { style: { color: "#B9C2CC", weight: 2, fill: false } }).addTo(layers);
  L.geoJSON(db.zone.geojson, {
    style: (f) => ({ color: COLORS[levels[f.id]], weight: 1.5, fillColor: COLORS[levels[f.id]], fillOpacity: 0.28 }),
    onEachFeature: (f, layer) => {
      const z = { id: f.id, ...f.properties };
      layer.bindTooltip(`<b>${esc(z.code)}</b> · ${esc(zoneName(z))}<br>${esc(t(levels[f.id]))}`, { sticky: true });
    },
  }).addTo(layers);
  for (const s of db.sampling_point.rows) {
    const [lon, lat] = s.geometry.coordinates;
    L.circleMarker([lat, lon], { radius: 9, color: "#FFFFFF", weight: 2, dashArray: "3 3", fillOpacity: 0 })
      .bindPopup(`<b>${esc(s.code)}</b> · ${esc(lang === "ro" ? s.name_ro : s.name_en)}<br>${esc(s.note)}`)
      .bindTooltip(esc(s.code), { permanent: true, direction: "right", className: "sample-label", offset: [8, 0] })
      .addTo(layers);
  }
  const icon = L.divIcon({ className: "node-marker", iconSize: [14, 14] });
  for (const n of db.node.rows) {
    const [lon, lat] = n.geometry.coordinates;
    L.marker([lat, lon], { icon, title: n.id }).bindPopup(`<b>${esc(n.id)}</b> · ${esc(n.status)}`).addTo(layers);
  }
  document.getElementById("legend").innerHTML = `
    <span><i class="dot green"></i>${esc(t("green"))}</span>
    <span><i class="dot yellow"></i>${esc(t("yellow"))}</span>
    <span><i class="dot red"></i>${esc(t("red"))}</span>
    <span><i class="sym sample"></i>${esc(t("sample"))}</span>
    <span><i class="sym node"></i>${esc(t("node"))}</span>`;
}

function drawSide() {
  const levels = zoneLevels();
  document.getElementById("zone-list").innerHTML = db.zone.rows.map((z) => `
    <li><i class="dot ${levels[z.id]}" aria-label="${esc(t(levels[z.id]))}"></i>
      <b>${esc(z.code)}</b> ${esc(zoneName(z))}
      <span class="area">${z.area_km2.toFixed(1)} ${t("area")}</span></li>`).join("");

  const open = db.case.rows.find((c) => c.status === "open");
  const card = document.getElementById("case-card");
  card.hidden = !open;
  if (open) {
    const zone = db.zone.rows.find((z) => z.id === open.zone_id);
    const ev = db.case_evidence.rows.filter((e) => e.case_id === open.id);
    card.innerHTML = `
      <h2>${esc(t("openCase"))} · ${esc(open.id)}</h2>
      <span class="case-level ${esc(open.level)}">${esc(t(open.level)).toUpperCase()} · ${open.score}</span>
      <h3>${esc(open.title)}</h3>
      <p class="muted small">${esc(zone.code)} ${esc(zoneName(zone))} · ${esc(open.opened_at.replace("T", " ").slice(0, 16))} UTC</p>
      <p class="action"><b>${esc(t("next"))}:</b> ${esc(open.recommended_action)}</p>
      <p class="muted small">${esc(t("evidence"))}</p>
      <ul class="evidence">${ev.map((e) => `<li>${esc(e.note)}</li>`).join("")}</ul>`;
  }

  document.getElementById("table-list").innerHTML = Object.values(db).map((tb) => `
    <li><button type="button" data-table="${esc(tb.name)}">
      <code>${esc(tb.name)}</code><span class="count">${tb.rows.length} ${esc(t("rows"))}</span>
    </button></li>`).join("");
}

function showTable(name) {
  const tb = db[name];
  const cols = [...new Set(tb.rows.flatMap((r) => Object.keys(r)))];
  const cell = (v) => {
    if (v && typeof v === "object") {
      if (v.type && v.coordinates) return v.type === "Point" ? v.coordinates.join(", ") : `${v.type}…`;
      return JSON.stringify(v);
    }
    return v ?? "";
  };
  document.getElementById("table-title").textContent = `${name} · ${tb.rows.length} ${t("rows")}`;
  document.getElementById("table-view").innerHTML =
    `<thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>` +
    `<tbody>${tb.rows.slice(0, MAX_ROWS).map((r) => `<tr>${cols.map((c) => `<td title="${esc(cell(r[c]))}">${esc(cell(r[c]))}</td>`).join("")}</tr>`).join("")}</tbody>`;
  document.getElementById("table-foot").textContent =
    tb.rows.length > MAX_ROWS ? t("showing").replace("{n}", MAX_ROWS).replace("{total}", tb.rows.length) : "";
  document.getElementById("table-dialog").showModal();
}

function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  if (db) { drawMap(); drawSide(); }
}

document.addEventListener("click", (e) => {
  const langBtn = e.target.closest("[data-lang]");
  if (langBtn) { lang = langBtn.dataset.lang; localStorage.setItem("lakewatch.lang", lang); applyLang(); }
  const tableBtn = e.target.closest("[data-table]");
  if (tableBtn) showTable(tableBtn.dataset.table);
});

try {
  applyLang();
  db = await loadAll();
  initMap();
  applyLang();
} catch (err) {
  console.error(err);
  const box = document.getElementById("error");
  box.textContent = `${t("loadError")} (${err.message})`;
  box.hidden = false;
}
