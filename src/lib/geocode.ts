/**
 * Place search on submit only, through OpenStreetMap's Nominatim (usage policy:
 * https://operations.osmfoundation.org/policies/nominatim/ — at most one request a second for the whole site, an
 * identifying referrer, no autocomplete). Results are cached in the session. A deployed site routes this through its
 * own cached endpoint (NEXT_PUBLIC_GEOCODE_URL).
 */
export type Place = { name: string; lat: number; lon: number };

const cache = new Map<string, Place | null>();
let last = 0;

export async function geocode(q: string): Promise<Place | null> {
  const query = q.trim();
  if (!query) return null;
  const coords = query.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (coords) return { name: `${(+coords[1]).toFixed(3)}, ${(+coords[2]).toFixed(3)}`, lat: +coords[1], lon: +coords[2] };
  const key = query.toLowerCase();
  if (cache.has(key)) return cache.get(key)!;
  const wait = last + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const base = process.env.NEXT_PUBLIC_GEOCODE_URL || "https://nominatim.openstreetmap.org/search";
  const res = await fetch(`${base}?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`, {
    headers: { "Accept-Language": "en" },
  });
  if (!res.ok) return null;
  const j = (await res.json()) as { display_name: string; lat: string; lon: string; name?: string }[];
  const p = j[0] ? { name: j[0].name || j[0].display_name.split(",")[0], lat: +j[0].lat, lon: +j[0].lon } : null;
  cache.set(key, p);
  return p;
}
