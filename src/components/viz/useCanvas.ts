"use client";
import { useEffect, useRef } from "react";

export type Frame = { ctx: CanvasRenderingContext2D; w: number; h: number; t: number; still: boolean };

/**
 * Draws on a canvas while it is on screen, at the display's density. `t` counts the seconds the drawing has been visible.
 * With reduced motion it draws a single settled frame, again whenever the component renders.
 */
export function useCanvas(draw: (f: Frame) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  const repaint = useRef<() => void>(() => {});

  useEffect(() => {
    latest.current = draw;
    repaint.current();
  });

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let visible = false;
    let t = 0;
    let last = 0;
    let [w, h, density] = [0, 0, 1];

    const paint = () => {
      if (!w || !h) return;
      ctx.setTransform(density, 0, 0, density, 0, 0);
      ctx.clearRect(0, 0, w, h);
      latest.current({ ctx, w, h, t, still: calm.matches });
    };
    const loop = (now: number) => {
      // A pause (another tab, scrolled away) does not count as time.
      t += last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      paint();
      if (visible && !calm.matches) raf = requestAnimationFrame(loop);
      else last = 0;
    };
    const wake = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    };
    repaint.current = () => {
      if (calm.matches) wake();
    };

    const size = new ResizeObserver(([entry]) => {
      w = entry.contentRect.width;
      h = entry.contentRect.height;
      density = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * density);
      canvas.height = Math.round(h * density);
      paint();
    });
    const view = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) wake();
      },
      { rootMargin: "80px" },
    );
    size.observe(canvas);
    view.observe(canvas);
    calm.addEventListener("change", wake);
    void document.fonts.ready.then(wake);
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      view.disconnect();
      calm.removeEventListener("change", wake);
    };
  }, []);

  return ref;
}
