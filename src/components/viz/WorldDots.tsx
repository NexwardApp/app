"use client";
import { useEffect, useRef, useState } from "react";
import { C, clamp } from "./draw";
import { useCanvas } from "./useCanvas";

type Cell = [lat: number, lon: number, cameras: number];
/** The latitudes and longitudes the drawing covers: every mapped camera lies inside. */
const VIEW = { west: -128, east: 156, north: 66, south: -48 };

/** Every camera of the dataset by half-degree cell, brightening as a survey pass crosses the map. */
export function WorldDots() {
  const [cells, setCells] = useState<Cell[]>([]);
  const still = useRef<{ key: string; image: HTMLCanvasElement } | null>(null);
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        void fetch("/data/density.json").then(async (r) => r.ok && setCells(await r.json()));
      },
      { rootMargin: "600px" },
    );
    near.observe(el);
    return () => near.disconnect();
  }, []);

  const ref = useCanvas(({ ctx, w, h, t, still: calm }) => {
    if (!cells.length) return;
    const k = Math.max(w / (VIEW.east - VIEW.west), h / (VIEW.north - VIEW.south));
    const at = (lat: number, lon: number): [number, number] => [(lon - VIEW.west) * k, (VIEW.north - lat) * k];
    const dot = (g: CanvasRenderingContext2D, [lat, lon, n]: Cell, gain: number) => {
      const [x, y] = at(lat, lon);
      if (x > w + 4 || y > h + 4) return;
      const s = clamp(Math.log10(n + 1) / 3.2);
      g.globalAlpha = clamp((0.22 + s * 0.6) * gain);
      const r = Math.max(0.9, k * 0.24) * (0.7 + s * 1.1);
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    };
    const key = `${w}x${h}`;
    if (still.current?.key !== key) {
      const image = document.createElement("canvas");
      image.width = w * 2;
      image.height = h * 2;
      const g = image.getContext("2d")!;
      g.scale(2, 2);
      g.fillStyle = C.ir;
      for (const c of cells) dot(g, c, 0.75);
      still.current = { key, image };
    }
    ctx.drawImage(still.current.image, 0, 0, w, h);
    if (calm) return;
    const line = ((t * 0.085) % 1.15) * w;
    const g = ctx.createLinearGradient(line - 190, 0, line, 0);
    g.addColorStop(0, "transparent");
    g.addColorStop(1, "rgba(255,51,70,.1)");
    ctx.fillStyle = g;
    ctx.fillRect(line - 190, 0, 190, h);
    ctx.fillStyle = "rgba(255,107,120,.55)";
    ctx.fillRect(line, 0, 1, h);
    ctx.fillStyle = "#ffc9ce";
    for (const c of cells) {
      const [x] = at(c[0], c[1]);
      const behind = line - x;
      if (behind < 0 || behind > 190) continue;
      dot(ctx, c, 1.5 * (1 - behind / 190));
    }
    ctx.globalAlpha = 1;
  });
  return (
    <div ref={holder} className="absolute inset-0" aria-hidden>
      <canvas ref={ref} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
