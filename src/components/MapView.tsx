"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as MlMap, GeoJSONSource, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { inBox } from "@/lib/cameras";

const STYLE_URL = "https://tiles.openfreemap.org/styles/dark";

/** OpenFreeMap's dark style recoloured to the Night Survey palette (asphalt ground, slate streets, quiet labels). */
async function nightStyle(): Promise<StyleSpecification> {
  const s = (await (await fetch(STYLE_URL)).json()) as StyleSpecification;
  const drop = /^(landcover_|aeroway|road_oneway|water_name|highway_name|railway_.*dash)/;
  s.layers = s.layers
    .filter((l) => !drop.test(l.id))
    .map((l) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const p: any = { ...(l as any).paint };
      const id = l.id;
      if (l.type === "background") p["background-color"] = "#0a0d12";
      else if (id === "water") p["fill-color"] = "#0c1320";
      else if (id === "waterway") p["line-color"] = "#0f1828";
      else if (id === "building") {
        p["fill-color"] = "#10161f";
        p["fill-outline-color"] = "#141b25";
      } else if (l.type === "fill") {
        p["fill-color"] = "#0c1016";
        p["fill-opacity"] = 0.6;
      } else if (id.includes("motorway") && !id.includes("casing")) p["line-color"] = "#3a4655";
      else if (id.includes("casing")) p["line-color"] = "#121821";
      else if (id.startsWith("highway") || id.startsWith("road")) p["line-color"] = "#2a3340";
      else if (id.startsWith("railway")) p["line-color"] = "#1c232e";
      else if (id.startsWith("boundary")) p["line-color"] = "#2f3946";
      else if (l.type === "symbol") {
        p["text-color"] = "#5f6b7a";
        p["text-halo-color"] = "#0a0d12";
        p["text-halo-width"] = 1.2;
      }
      return { ...l, paint: p } as typeof l;
    });
  return s;
}

function ring(lat: number, lon: number, km: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * 2 * Math.PI;
    const dLat = (km / 111) * Math.sin(a);
    const dLon = (km / (111 * Math.cos((lat * Math.PI) / 180))) * Math.cos(a);
    pts.push([lon + dLon, lat + dLat]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: pts } };
}

type Props = { lat: number; lon: number; radiusKm: number; interactive?: boolean; onReady?: () => void };

export default function MapView({ lat, lon, radiusKm, interactive = true, onReady }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let dead = false;
    (async () => {
      const ml = (await import("maplibre-gl")).default;
      const style = await nightStyle();
      if (dead || !el.current) return;
      const m = new ml.Map({
        container: el.current,
        style,
        center: [lon, lat],
        zoom: 10.3,
        attributionControl: { compact: true },
        interactive,
        cooperativeGestures: true,
        fadeDuration: 0,
      });
      map.current = m;
      if (interactive) m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      m.on("load", async () => {
        m.addSource("cams", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addSource("ring", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({
          id: "cams-halo",
          type: "circle",
          source: "cams",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 3, 10, 9, 15, 16],
            "circle-color": "#ff3346",
            "circle-opacity": 0.16,
            "circle-blur": 0.9,
          },
        });
        m.addLayer({
          id: "cams-dot",
          type: "circle",
          source: "cams",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 1, 10, 2.6, 15, 4.5],
            "circle-color": "#ff3346",
            "circle-stroke-color": "#ffd0d4",
            "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 8, 0, 13, 0.8],
          },
        });
        m.addLayer({
          id: "ring",
          type: "line",
          source: "ring",
          paint: { "line-color": "#e8ecf1", "line-width": 1, "line-opacity": 0.55, "line-dasharray": [2, 3] },
        });
        const refresh = async () => {
          const b = m.getBounds();
          const pad = 0.2;
          const list = await inBox(b.getSouth() - pad, b.getWest() - pad, b.getNorth() + pad, b.getEast() + pad, 60_000);
          (m.getSource("cams") as GeoJSONSource | undefined)?.setData({
            type: "FeatureCollection",
            features: list.map((p) => ({
              type: "Feature",
              properties: { id: p.id, brand: p.brand },
              geometry: { type: "Point", coordinates: [p.lon, p.lat] },
            })),
          });
        };
        m.on("moveend", refresh);
        await refresh();
        setReady(true);
        onReady?.();
      });
    })();
    return () => {
      dead = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    (m.getSource("ring") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: [ring(lat, lon, radiusKm)],
    });
    m.flyTo({ center: [lon, lat], zoom: 10.3, duration: 1400, essential: false });
  }, [lat, lon, radiusKm, ready]);

  // MapLibre sets `position: relative` on its container, so the sizing box is a separate outer element.
  return (
    <div className="absolute inset-0">
      <div ref={el} className="h-full w-full" aria-label="Map of plate reader cameras" role="img" />
    </div>
  );
}
