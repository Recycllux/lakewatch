// Reads the JSON tables in data/tables/ straight from the static site (no API).
// Each table comes back as an array of flat row objects; spatial tables also
// keep their GeoJSON FeatureCollection for the map.

export const TABLES = [
  ["lake", true], ["zone", true], ["sampling_point", true], ["node", true],
  ["observation", true], ["node_reading", false], ["node_event", false],
  ["case", false], ["case_evidence", false], ["review", false],
  ["lab_result", false], ["alert", false],
  ["baseline", false], ["zone_status", false], ["sampling_priority", false], ["kpi", false],
];

const DATA_URL = new URL("../../data/tables/", import.meta.url);

async function loadOne(name, spatial) {
  const res = await fetch(new URL(`${name}.${spatial ? "geojson" : "json"}`, DATA_URL));
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const doc = await res.json();
  if (!spatial) return { name, spatial, meta: doc.meta ?? null, rows: doc.rows };
  const rows = doc.features.map((f) => ({ id: f.id, ...f.properties, geometry: f.geometry }));
  return { name, spatial, meta: doc.meta ?? null, rows, geojson: doc };
}

export async function loadAll() {
  const list = await Promise.all(TABLES.map(([n, s]) => loadOne(n, s)));
  return Object.fromEntries(list.map((t) => [t.name, t]));
}

// Reviews made in the browser are kept on this computer (plan step 18).
const REVIEW_KEY = "lakewatch.reviews.v1";
export function localReviews() {
  try { return JSON.parse(localStorage.getItem(REVIEW_KEY)) ?? []; } catch { return []; }
}
export function saveLocalReview(review) {
  const all = localReviews();
  all.push(review);
  localStorage.setItem(REVIEW_KEY, JSON.stringify(all));
}
