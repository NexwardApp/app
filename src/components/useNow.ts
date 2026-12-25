"use client";
import { useCallback, useSyncExternalStore } from "react";

/**
 * This device's clock in seconds, in steps of `everyMs`. It is 0 in the built page and until the page is live, so a time
 * from the build is never shown.
 */
export function useDeviceNow(everyMs = 1000) {
  const step = everyMs / 1000;
  const subscribe = useCallback(
    (run: () => void) => {
      const t = setInterval(run, everyMs);
      return () => clearInterval(t);
    },
    [everyMs],
  );
  return useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / 1000 / step) * step,
    () => 0,
  );
}
