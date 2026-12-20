"use client";
import { useEffect, useState } from "react";

/** This device's clock in seconds. It ticks on an interval, so a render never reads the clock itself. */
export function useDeviceNow(everyMs = 1000) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}
