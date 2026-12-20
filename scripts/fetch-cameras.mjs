// Builds the camera dataset from OpenStreetMap: one Overpass query for every node tagged surveillance:type=ALPR,
// then 2-degree grid cells for city lookups and a 0.5-degree density grid for the world view.
// Data © OpenStreetMap contributors, available under the Open Database License (ODbL).
// Run at most once a day (Overpass usage policy): node scripts/fetch-cameras.mjs [--from saved.json]
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = new URL("../public/data/", import.meta.url).pathname;
const CELL = 2;
const QUERY = '[out:json][timeout:600];node["surveillance:type"="ALPR"];out qt;';
const UA = "nexward-camera-dataset/0.1 (daily ALPR extract)";

async function load() {
  const i = process.argv.indexOf("--from");
  if (i > 0) return JSON.parse(readFileSync(process.argv[i + 1], "utf8"));
  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": UA },
    body: "data=" + encodeURIComponent(QUERY),
  });
  if (!res.ok) throw new Error(`overpass ${res.status}`);
  return res.json();
}

const brandOf = (t) => (t.manufacturer || t.brand || t["camera:manufacturer"] || "").slice(0, 40);
const dirOf = (t) => {
  const d = parseFloat(t["camera:direction"] ?? t.direction ?? "");
  return Number.isFinite(d) ? Math.round(((d % 360) + 360) % 360) : -1;
};

const raw = await load();
const nodes = (raw.elements || []).filter((e) => e.type === "node" && Number.isFinite(e.lat) && Number.isFinite(e.lon));
const brands = new Map();
const cells = new Map();
const density = new Map();
for (const n of nodes) {
  const t = n.tags || {};
  const b = brandOf(t);
  if (!brands.has(b)) brands.set(b, brands.size);
  const key = `${Math.floor(n.lat / CELL)}_${Math.floor(n.lon / CELL)}`;
  if (!cells.has(key)) cells.set(key, []);
  // [lat, lon, osm id, brand index, direction or -1]
  cells.get(key).push([+n.lat.toFixed(6), +n.lon.toFixed(6), n.id, brands.get(b), dirOf(t)]);
  const dk = `${(Math.floor(n.lat * 2) / 2).toFixed(1)},${(Math.floor(n.lon * 2) / 2).toFixed(1)}`;
  density.set(dk, (density.get(dk) || 0) + 1);
}

rmSync(join(OUT, "cams"), { recursive: true, force: true });
mkdirSync(join(OUT, "cams"), { recursive: true });
for (const [k, list] of cells) writeFileSync(join(OUT, "cams", `${k}.json`), JSON.stringify(list));
const generated = raw.osm3s?.timestamp_osm_base || new Date().toISOString();
writeFileSync(
  join(OUT, "index.json"),
  JSON.stringify({
    generated,
    total: nodes.length,
    cell: CELL,
    cells: Object.fromEntries([...cells].map(([k, v]) => [k, v.length])),
    brands: [...brands.keys()],
    license: "ODbL 1.0, © OpenStreetMap contributors",
  }),
);
writeFileSync(
  join(OUT, "density.json"),
  JSON.stringify([...density].map(([k, c]) => [...k.split(",").map(Number), c])),
);
console.log(`cameras ${nodes.length}, cells ${cells.size}, brands ${brands.size}, osm base ${generated}`);
