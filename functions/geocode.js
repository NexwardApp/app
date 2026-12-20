/**
 * Place search endpoint for the map.
 *
 * Forwards one query to Nominatim and keeps the answer, so a repeated search is served without another upstream
 * request. Only the query text is forwarded; the response format and the result limit are fixed here.
 * Usage policy: https://operations.osmfoundation.org/policies/nominatim/
 */
const UPSTREAM = "https://nominatim.openstreetmap.org/search";
const KEEP_SECONDS = 60 * 60 * 24 * 30;
const MAX_QUERY_LENGTH = 120;

export async function onRequestGet({ request, waitUntil }) {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") || "").trim().slice(0, MAX_QUERY_LENGTH);
  if (!query) return reply([], 400);

  const cacheKey = new Request(`${url.origin}/geocode?q=${encodeURIComponent(query.toLowerCase())}`);
  const stored = await caches.default.match(cacheKey).catch(() => undefined);
  if (stored) return stored;

  const upstream = await fetch(`${UPSTREAM}?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`, {
    headers: {
      "Accept-Language": "en",
      "User-Agent": `Nexward place search (${url.origin})`,
      Referer: `${url.origin}/`,
    },
  });
  if (!upstream.ok) return reply([], 502);

  const answer = reply(await upstream.json(), 200, `public, max-age=${KEEP_SECONDS}`);
  waitUntil(caches.default.put(cacheKey, answer.clone()).catch(() => undefined));
  return answer;
}

function reply(body, status, cacheControl = "no-store") {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": cacheControl },
  });
}
