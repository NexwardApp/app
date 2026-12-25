"use client";
import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 720px)";
const watch = (done: () => void) => {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", done);
  return () => mq.removeEventListener("change", done);
};
/** True on phone widths, where the drawings use their upright plans. */
export const useNarrow = () =>
  useSyncExternalStore(
    watch,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
