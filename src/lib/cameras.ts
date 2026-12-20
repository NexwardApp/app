/** Camera dataset: OpenStreetMap nodes tagged surveillance:type=ALPR, split into 2-degree cells (scripts/fetch-cameras.mjs). */
export type Camera = { lat: number; lon: number; id: number; brand: string; dir: number };
export type DataIndex = { generated: string; total: number; cell: number; cells: Record<string, number>; brands: string[] };

let indexP: Promise<DataIndex> | null = null;
const cellCache = new Map<string, Promise<[number, number, number, number, number][]>>();

export function loadIndex(): Promise<DataIndex> {
  indexP ??= fetch("/data/index.json").then((r) => r.json());
  return indexP;
}

function loadCell(key: string) {
  if (!cellCache.has(key)) cellCache.set(key, fetch(`/data/cams/${key}.json`).then((r) => (r.ok ? r.json() : [])));
  return cellCache.get(key)!;
}

const R = 6371;
export function km(aLat: number, aLon: number, bLat: number, bLon: number) {
  const toRad = Math.PI / 180;
  const dLat = (bLat - aLat) * toRad;
  const dLon = (bLon - aLon) * toRad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * toRad) * Math.cos(bLat * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Cameras in a lat/lon box (for the map view), from the cells that cover it. */
export async function inBox(south: number, west: number, north: number, east: number, cap = 40_000): Promise<Camera[]> {
  const idx = await loadIndex();
  const c = idx.cell;
  const keys: string[] = [];
  for (let y = Math.floor(south / c); y <= Math.floor(north / c); y++)
    for (let x = Math.floor(west / c); x <= Math.floor(east / c); x++) {
      const k = `${y}_${x}`;
      if (idx.cells[k]) keys.push(k);
    }
  const out: Camera[] = [];
  for (const k of keys) {
    for (const [lat, lon, id, b, dir] of await loadCell(k)) {
      if (lat >= south && lat <= north && lon >= west && lon <= east) out.push({ lat, lon, id, brand: idx.brands[b] || "", dir });
      if (out.length >= cap) return out;
    }
  }
  return out;
}

export type Scan = { lat: number; lon: number; radiusKm: number; cameras: Camera[]; brands: [string, number][]; directed: number };

export async function scan(lat: number, lon: number, radiusKm = 10): Promise<Scan> {
  const dLat = radiusKm / 111;
  const dLon = radiusKm / (111 * Math.max(0.1, Math.cos((lat * Math.PI) / 180)));
  const box = await inBox(lat - dLat, lon - dLon, lat + dLat, lon + dLon, 200_000);
  const cameras = box.filter((p) => km(lat, lon, p.lat, p.lon) <= radiusKm);
  const by = new Map<string, number>();
  for (const p of cameras) {
    const b = p.brand || "Maker not tagged";
    by.set(b, (by.get(b) || 0) + 1);
  }
  const brands = [...by].sort((a, b) => b[1] - a[1]);
  return { lat, lon, radiusKm, cameras, brands, directed: cameras.filter((p) => p.dir >= 0).length };
}
