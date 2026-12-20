// Mirrors the project's recorded deployments into the site. Copies ../deployments/<chainId>.json (or the folder named
// by NEXWARD_DEPLOYMENTS_DIR) into src/deployments/ and writes src/deployments/index.ts, the one module the site
// reads them from. It runs before every build, so the site can only show addresses the deploy tooling recorded.
// With no record yet the module is written empty, which only a build from before the deployment accepts.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = resolve(process.env.NEXWARD_DEPLOYMENTS_DIR ?? join(web, "..", "deployments"));
const to = join(web, "src", "deployments");
const NEEDED = ["chainId", "ponsFactory", "vault", "cause", "deployBlock", "explorer"];

mkdirSync(to, { recursive: true });
const chains = (existsSync(from) ? readdirSync(from) : [])
  .filter((f) => /^\d+\.json$/.test(f))
  .map((f) => Number(f.slice(0, -5)))
  .sort((a, b) => a - b);
for (const chain of chains) {
  const d = JSON.parse(readFileSync(join(from, `${chain}.json`), "utf8"));
  const missing = NEEDED.filter((k) => d[k] === undefined || d[k] === null || d[k] === "");
  if (missing.length) throw new Error(`${chain}.json lacks ${missing.join(", ")}`);
  if (d.chainId !== chain) throw new Error(`${chain}.json says chainId ${d.chainId}`);
}
for (const f of readdirSync(to)) if (/^\d+\.json$/.test(f) && !chains.includes(Number(f.slice(0, -5)))) rmSync(join(to, f));
for (const chain of chains) copyFileSync(join(from, `${chain}.json`), join(to, `${chain}.json`));
writeFileSync(
  join(to, "index.ts"),
  [
    "// Written by scripts/sync-deployments.mjs from the recorded deployment files. Change those, not this file.",
    ...chains.map((c) => `import d${c} from "./${c}.json";`),
    "",
    `export const DEPLOYMENTS: Record<number, unknown> = { ${chains.map((c) => `${c}: d${c}`).join(", ")} };`,
    "",
  ].join("\n"),
);
console.log(chains.length ? `deployments in the site: ${chains.join(", ")} (from ${from})` : `no recorded deployment in ${from}: the site builds in its state from before the deployment`);
