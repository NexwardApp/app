// Draws the share image, public/og.jpg (1200 x 630), from the built site: the site's own night map of the opening
// city with the name and the opening line over it. Run after a build (`out/` must exist); the map tiles come from the
// tile server, so it needs the network. The image is kept in the repository and only redrawn when the look changes.
//
//   node scripts/og.mjs            WALK_CHROME=<path> picks another Chrome binary
import { existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "out");
const target = join(here, "..", "public", "og.jpg");
const ORIGIN = "http://nexward.invalid";
const W = 1200;
const H = 630;
if (!existsSync(join(out, "index.html"))) throw new Error("build the site first: out/index.html is missing");

const browser = await chromium.launch(process.env.WALK_CHROME ? { executablePath: process.env.WALK_CHROME } : { channel: "chrome" });
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: "reduce" });

// The built site is served straight from out/; nothing else of ours is fetched.
await context.route(`${ORIGIN}/**`, (route) => {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  const file = normalize(join(out, path.endsWith("/") ? `${path}index.html` : path));
  if (!file.startsWith(out) || !existsSync(file) || !statSync(file).isFile()) return route.fulfill({ status: 404, body: "" });
  return route.fulfill({ path: file });
});
// The page reads the chain while it loads; the image shows none of it.
await context.route(/solana-rpc\.publicnode\.com|solana\.api\.pocket\.network/, (route) => route.abort());

const page = await context.newPage();
await page.goto(`${ORIGIN}/`, { waitUntil: "domcontentloaded" });
await page.locator("#map canvas.maplibregl-canvas").waitFor({ timeout: 60_000 });
// the camera dots arrive with the first scan
await page.waitForFunction(() => /\d/.test(document.querySelector("#map .panel .row span:last-child")?.textContent ?? ""), null, { timeout: 60_000 });

await page.evaluate(
  ({ W, H }) => {
    const map = document.getElementById("map");
    document.body.appendChild(map);
    map.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;margin:0;border:0;z-index:1000;`;
    for (const child of map.children) if (!child.querySelector(".maplibregl-canvas")) child.style.display = "none";
    const style = document.createElement("style");
    style.textContent = ".maplibregl-control-container{display:none!important} html,body{overflow:hidden!important}";
    document.head.appendChild(style);

    const over = document.createElement("div");
    over.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;z-index:1001;pointer-events:none;color:var(--ink);
      background:linear-gradient(90deg, rgba(10,13,18,0.97) 0%, rgba(10,13,18,0.93) 40%, rgba(10,13,18,0.62) 60%, rgba(10,13,18,0) 84%),
                 linear-gradient(0deg, rgba(10,13,18,0.7) 0%, rgba(10,13,18,0) 22%);`;
    over.innerHTML = `
      <div style="position:absolute;left:64px;top:56px;display:flex;align-items:center;gap:14px">
        <svg width="46" height="46" viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 2.5c-6.1 0-11 4.8-11 10.8 0 7.6 9.4 15.4 10.3 16.1.4.3 1 .3 1.4 0 .9-.7 10.3-8.5 10.3-16.1C27 7.3 22.1 2.5 16 2.5Z" fill="#0f141c" stroke="#e8ecf1" stroke-width="1.6"/>
          <circle cx="16" cy="13.2" r="6.2" fill="none" stroke="#e8ecf1" stroke-width="1.4"/>
          <circle cx="16" cy="13.2" r="3.6" fill="none" stroke="#a7b0bc" stroke-width="1"/>
          <circle cx="16" cy="13.2" r="1.9" fill="#ff3346"/>
        </svg>
        <span style="font-family:var(--font-display);font-weight:600;font-size:46px;letter-spacing:-0.01em;line-height:1">Nexward</span>
      </div>
      <div style="position:absolute;left:64px;top:206px;font-family:var(--font-display);font-weight:600;font-size:104px;line-height:0.94;letter-spacing:-0.02em">
        Every plate reader,<br/>pinned in public.
      </div>
      <div style="position:absolute;left:66px;top:446px;font-family:var(--font-mono);font-size:21px;line-height:1.7;color:var(--ink-2)">
        Open map of licence plate readers · OpenStreetMap<br/>
        <span style="color:var(--ir-2)">Token-2022 coin on Solana · creator fees split by code</span>
      </div>
      <div style="position:absolute;right:14px;bottom:12px;padding:3px 8px;background:rgba(10,13,18,0.78);font-family:var(--font-mono);font-size:12px;color:var(--ink-2)">
        Map © OpenFreeMap · OpenMapTiles · OpenStreetMap contributors
      </div>`;
    document.body.appendChild(over);
  },
  { W, H },
);

// Slide the city to the right half, clear of the words, then let the tiles and the dots settle.
await page.waitForTimeout(1500);
await page.mouse.move(700, 300);
await page.mouse.down();
await page.mouse.move(980, 330, { steps: 16 });
await page.mouse.up();
await page.waitForTimeout(6000);
await document_fonts(page);
await page.screenshot({ path: target, type: "jpeg", quality: 92, clip: { x: 0, y: 0, width: W, height: H } });
await browser.close();
console.log(`wrote ${target} (${Math.round(statSync(target).size / 1024)} KB)`);

async function document_fonts(p) {
  await p.evaluate(() => document.fonts.ready);
}
