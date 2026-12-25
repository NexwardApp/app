"use client";
import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useScan } from "./Providers";
import { COUNTRIES, JURISDICTIONS, letter } from "@/lib/letters";
import { int } from "@/lib/format";
import { scan as scanArea, type Scan } from "@/lib/cameras";

/** The letter with the given phrases marked, each one where it appears last. */
function marked(text: string, phrases: string[]): ReactNode[] {
  const spots = phrases
    .map((p) => [text.lastIndexOf(p), p.length] as const)
    .filter(([i]) => i >= 0)
    .sort((a, b) => a[0] - b[0]);
  const out: ReactNode[] = [];
  let at = 0;
  for (const [i, n] of spots) {
    if (i < at) continue;
    out.push(text.slice(at, i), <mark key={i}>{text.slice(i, i + n)}</mark>);
    at = i + n;
  }
  return [...out, text.slice(at)];
}

export function Records() {
  const { place, scan } = useScan();
  const [country, setCountry] = useState("United States");
  const regions = useMemo(() => JURISDICTIONS.filter((j) => j.country === country), [country]);
  const [region, setRegion] = useState("Georgia");
  const j = regions.find((r) => r.region === region) ?? regions[0];
  const [copied, setCopied] = useState(false);
  const text = letter(j, place, scan?.cameras.length ?? null);
  return (
    <section id="records" className="section scroll-mt-16 overflow-x-clip">
      <div className="wrap grid gap-12 lg:grid-cols-[5fr_7fr]">
        <div>
          <div className="idx mb-5">08 / 10 · Records</div>
          <h2 className="display h-sec">Ask your council for its plate reader files.</h2>
          <p className="lead mt-6">
            Contracts, sharing agreements, retention rules and search logs sit with the public bodies that run the cameras.
            Pick where you live and the letter cites the access law that applies there, with the count from your last scan.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-2">
              <span className="mono text-[13px] text-[var(--ink-2)]">Country</span>
              <select
                className="input"
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  setRegion(JURISDICTIONS.find((x) => x.country === e.target.value)!.region);
                }}
              >
                {COUNTRIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-2">
              <span className="mono text-[13px] text-[var(--ink-2)]">State, nation or province</span>
              <select className="input" value={j.region} onChange={(e) => setRegion(e.target.value)}>
                {regions.map((r) => (
                  <option key={r.region}>{r.region}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="panel mt-6">
            <div className="row">
              <span className="k">Law</span>
              <span className="text-right">{j.law}</span>
            </div>
            <div className="row">
              <span className="k">Send it to</span>
              <span className="text-right">{j.body}</span>
            </div>
            <div className="row">
              <span className="k">Reply expected within</span>
              <span className="text-right">{j.days}</span>
            </div>
            <div className="row">
              <span className="k">Cameras in your scan</span>
              <span className="text-right">{scan ? `${int(scan.cameras.length)} · ${place}` : "run a scan first"}</span>
            </div>
            {j.note ? <p className="mono p-4 text-[13px] leading-6 text-[var(--ink-2)]">{j.note}</p> : null}
          </div>
        </div>
        <div className="min-w-0 self-start">
          <div className="relative">
            {/* The sheets under the letter: one request per records office. */}
            <div className="sheet absolute inset-0 translate-x-3 translate-y-3 rotate-[1.4deg] opacity-25" aria-hidden />
            <div className="sheet absolute inset-0 -translate-x-1.5 translate-y-2 rotate-[-0.9deg] opacity-40" aria-hidden />
            <motion.div key={j.region} initial={{ y: 26, rotate: 1.2, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }} className="sheet relative">
              <div className="mono flex items-center justify-between gap-4 border-b border-[rgba(17,22,30,.16)] px-6 py-4 text-[12px] sm:px-10">
                <span>Records request · {j.region}</span>
                <span className="hidden sm:inline">{place || "10 km scan"}</span>
              </div>
              <pre className="mono whitespace-pre-wrap px-6 py-7 text-[13px] leading-[1.75] sm:px-10">{marked(text, [j.law, `${int(scan?.cameras.length)} automated licence plate reader cameras`, j.days])}</pre>
            </motion.div>
          </div>
          <div className="mt-8 flex flex-wrap gap-2">
            <button
              className="btn btn-ir"
              onClick={() => {
                void navigator.clipboard?.writeText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? "Copied" : "Copy letter"}
            </button>
            <a
              className="btn"
              download={`records-request-${j.region.toLowerCase().replace(/\s+/g, "-")}.txt`}
              href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}
            >
              Download .txt
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

const CITIES: [string, number, number][] = [
  ["Houston", 29.7604, -95.3698],
  ["Chicago", 41.8781, -87.6298],
  ["Dallas", 32.7767, -96.797],
  ["Oakland", 37.8044, -122.2712],
  ["New York", 40.7128, -74.006],
  ["London", 51.5072, -0.1276],
];

/** Small sheets of other cities from the same dataset. Picking one scans it, and the large sheet follows. */
function CityWall() {
  const { scanAt, place } = useScan();
  const [sheets, setSheets] = useState<Scan[]>([]);
  const wall = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wall.current;
    if (!el) return;
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        void Promise.all(CITIES.map(([, lat, lon]) => scanArea(lat, lon, 10))).then(setSheets);
      },
      { rootMargin: "500px" },
    );
    near.observe(el);
    return () => near.disconnect();
  }, []);
  return (
    <div ref={wall} className="mt-10 grid grid-cols-3 gap-3">
      {CITIES.map(([name, lat, lon], i) => {
        const s = sheets[i];
        const kLon = 111 * Math.cos((lat * Math.PI) / 180);
        // One path of dots keeps six cities light to draw.
        const dots = s?.cameras.map((c) => `M${(50 + ((c.lon - lon) * kLon * 42) / 10).toFixed(1)} ${(48 - ((c.lat - lat) * 111 * 42) / 10).toFixed(1)}h0`).join("");
        return (
          <button
            key={name}
            type="button"
            onClick={() => void scanAt(lat, lon, name)}
            aria-label={`Draw the sheet for ${name}`}
            aria-pressed={place === name}
            className="cursor-pointer border border-solid bg-[var(--ground)] p-0 text-left text-[var(--ink)] transition-[transform,border-color] duration-200 hover:-translate-y-1 hover:border-[var(--ir)]"
            style={{ borderColor: place === name ? "var(--ir)" : "var(--line-2)" }}
          >
            <svg viewBox="0 0 100 128" className="block w-full" aria-hidden>
              <circle cx="50" cy="48" r="42" fill="none" stroke="#2a3340" strokeWidth=".6" strokeDasharray="1.5 2" />
              {dots ? (
                <>
                  <path d={dots} stroke="#ff3346" strokeWidth="3.6" strokeLinecap="round" opacity=".16" />
                  <path d={dots} stroke="#ff3346" strokeWidth="1.3" strokeLinecap="round" />
                </>
              ) : null}
              <text x="7" y="111" fill="#e8ecf1" fontFamily="var(--font-display)" fontWeight="600" fontSize="17">
                {s ? int(s.cameras.length) : "…"}
              </text>
              <text x="7" y="121" fill="#a7b0bc" fontFamily="var(--font-mono)" fontSize="6.6">
                {name}
              </text>
            </svg>
          </button>
        );
      })}
    </div>
  );
}

/** A printable sheet drawn from the visitor's own scan: the dots of their 10 km and the count. */
const LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT =
  "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";
/** The sheet's typefaces (SIL Open Font License), copied to public/fonts from the packages the page itself uses. */
const SHEET_FONTS = [
  { family: "Barlow Condensed", weight: "600", file: "/fonts/barlow-condensed-600.woff2", range: LATIN },
  { family: "JetBrains Mono Variable", weight: "100 800", file: "/fonts/jetbrains-mono.woff2", range: LATIN },
  { family: "JetBrains Mono Variable", weight: "100 800", file: "/fonts/jetbrains-mono-ext.woff2", range: LATIN_EXT },
];
const MONO = "JetBrains Mono Variable, JetBrains Mono, monospace";

let sheetFonts: Promise<string> | undefined;
/** The typefaces as @font-face rules with the files inlined, so a downloaded sheet carries them with it. */
function sheetFontCss(): Promise<string> {
  sheetFonts ??= Promise.all(
    SHEET_FONTS.map(async (f) => {
      const bytes = new Uint8Array(await (await fetch(f.file)).arrayBuffer());
      let binary = "";
      for (const b of bytes) binary += String.fromCharCode(b);
      return `@font-face{font-family:"${f.family}";font-weight:${f.weight};src:url(data:font/woff2;base64,${btoa(binary)}) format("woff2");unicode-range:${f.range};}`;
    }),
  ).then((rules) => rules.join(""));
  return sheetFonts;
}

export function Poster() {
  const { scan, place } = useScan();
  const svgRef = useRef<SVGSVGElement>(null);
  const W = 600;
  const H = 800;
  const pts = useMemo(() => {
    if (!scan) return [];
    const kLat = 111;
    const kLon = 111 * Math.cos((scan.lat * Math.PI) / 180);
    return scan.cameras.map((c) => {
      const x = ((c.lon - scan.lon) * kLon) / scan.radiusKm;
      const y = ((c.lat - scan.lat) * kLat) / scan.radiusKm;
      return [300 + x * 250, 330 - y * 250, c.dir] as const;
    });
  }, [scan]);
  const n = scan?.cameras.length ?? 0;

  async function download(kind: "svg" | "png") {
    const svg = svgRef.current;
    if (!svg) return;
    // The file is a copy of the sheet with its size written out and its typefaces inside, so it opens the same
    // everywhere. Without the typefaces (a failed fetch) it still downloads, in the reader's own fonts.
    const copy = svg.cloneNode(true) as SVGSVGElement;
    copy.removeAttribute("class");
    copy.setAttribute("width", String(W));
    copy.setAttribute("height", String(H));
    const css = await sheetFontCss().catch(() => "");
    if (css) {
      const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
      style.textContent = css;
      copy.insertBefore(style, copy.firstChild);
    }
    const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
    const name = `nexward-${(place || "scan").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const save = (href: string, file: string) => {
      const a = document.createElement("a");
      a.href = href;
      a.download = file;
      a.click();
    };
    if (kind === "svg") return save(src, `${name}.svg`);
    const img = new Image();
    await new Promise((loaded, failed) => {
      img.onload = loaded;
      img.onerror = failed;
      img.src = src;
    });
    const c = document.createElement("canvas");
    c.width = W * 2;
    c.height = H * 2;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    // Some engines lay out inlined typefaces a moment after the image loads; the second drawing is the one kept.
    await new Promise((r) => setTimeout(r, 150));
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    save(c.toDataURL("image/png"), `${name}.png`);
  }

  return (
    <section id="print" className="section">
      <div className="wrap grid items-start gap-12 lg:grid-cols-[5fr_7fr]">
        <div>
          <div className="idx mb-5">09 / 10 · Print</div>
          <h2 className="display h-sec">Print your area&apos;s count. Post it.</h2>
          <p className="lead mt-6">
            The sheet is drawn from your own scan: every mapped plate reader within 10 km as a dot, with the way it faces where
            that is mapped, and the total in large type. Search another place and it redraws, or start from one of these cities.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            <button className="btn btn-ir" disabled={!scan} onClick={() => download("png")}>
              Download PNG
            </button>
            <button className="btn" disabled={!scan} onClick={() => download("svg")}>
              Download SVG
            </button>
          </div>
          <CityWall />
        </div>
        <div className="panel mx-auto w-full max-w-[460px] p-3">
          <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} xmlns="http://www.w3.org/2000/svg" className="block w-full" role="img" aria-label={`Poster: ${n} plate readers near ${place}`}>
            <rect width={W} height={H} fill="#0a0d12" />
            <circle cx="300" cy="330" r="250" fill="none" stroke="#2a3340" strokeDasharray="4 6" />
            <circle cx="300" cy="330" r="125" fill="none" stroke="#1c232e" />
            <line x1="300" y1="70" x2="300" y2="590" stroke="#1c232e" />
            <line x1="40" y1="330" x2="560" y2="330" stroke="#1c232e" />
            {pts.map(([x, y, dir], i) => (
              <g key={i}>
                {/* The way the camera faces, where OpenStreetMap has it. */}
                {dir >= 0 ? <path d="M0 0L-4 -15A15.5 15.5 0 0 1 4 -15Z" transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${dir})`} fill="#ff3346" opacity="0.34" /> : null}
                <circle cx={x} cy={y} r="7" fill="#ff3346" opacity="0.18" />
                <circle cx={x} cy={y} r="2.4" fill="#ff3346" />
              </g>
            ))}
            <text x="40" y="54" fill="#a7b0bc" fontFamily={MONO} fontSize="15" letterSpacing="1.5">
              {`${(place || "YOUR AREA").toUpperCase()} · 10 KM`}
            </text>
            <text x="38" y="690" fill="#e8ecf1" fontFamily="Barlow Condensed, Arial Narrow, sans-serif" fontWeight="600" fontSize="104">
              {n.toLocaleString("en-US")}
            </text>
            <text x="40" y="726" fill="#e8ecf1" fontFamily="Barlow Condensed, Arial Narrow, sans-serif" fontWeight="600" fontSize="32">
              plate readers mapped around you.
            </text>
            <text x="40" y="766" fill="#6b7685" fontFamily={MONO} fontSize="13">
              Data © OpenStreetMap contributors · nexward.tech
            </text>
          </svg>
        </div>
      </div>
    </section>
  );
}
