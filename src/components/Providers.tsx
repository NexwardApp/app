"use client";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { WagmiProvider } from "wagmi";
import { wagmiConfig } from "@/lib/wagmi";
import { readSnapshot, type Snapshot } from "@/lib/chain";
import { scan as runScan, type Scan } from "@/lib/cameras";
import { geocode } from "@/lib/geocode";

type ScanState = {
  place: string;
  scan: Scan | null;
  busy: boolean;
  error: string;
  search: (q: string) => Promise<void>;
  scanAt: (lat: number, lon: number, name: string) => Promise<void>;
};

const ScanCtx = createContext<ScanState | null>(null);
export const useScan = () => useContext(ScanCtx)!;

function ScanProvider({ children }: { children: ReactNode }) {
  const [place, setPlace] = useState("");
  const [scan, setScan] = useState<Scan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const scanAt = useCallback(async (lat: number, lon: number, name: string) => {
    setBusy(true);
    setError("");
    try {
      setScan(await runScan(lat, lon, 10));
      setPlace(name);
    } finally {
      setBusy(false);
    }
  }, []);

  const search = useCallback(
    async (q: string) => {
      setBusy(true);
      setError("");
      try {
        const p = await geocode(q);
        if (!p) {
          setError("No place found by that name. Try a city, a postcode, or coordinates.");
          return;
        }
        await scanAt(p.lat, p.lon, p.name);
        document.getElementById("map")?.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch {
        setError("Search is busy for a moment. Try again in a few seconds.");
      } finally {
        setBusy(false);
      }
    },
    [scanAt],
  );

  return <ScanCtx.Provider value={{ place, scan, busy, error, search, scanAt }}>{children}</ScanCtx.Provider>;
}

export function useSnapshot() {
  return useQuery<Snapshot>({ queryKey: ["snapshot"], queryFn: readSnapshot, refetchInterval: 15_000, staleTime: 10_000 });
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1 } } }));
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={client}>
        <ScanProvider>
          <MotionConfig reducedMotion="user">{children}</MotionConfig>
        </ScanProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
