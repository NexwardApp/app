import type { Metadata, Viewport } from "next";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow-condensed/500.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { CAUSE_NAME, X_HANDLE } from "@/lib/config";
import index from "../../public/data/index.json";

const total = (index as { total: number }).total.toLocaleString("en-US");
const title = "Nexward · Open ALPR camera map · Uniswap v4 fee vault";
const description = `An open map of ${total} licence plate readers from OpenStreetMap. The Nexward coin trades in a Uniswap v4 pool on Robinhood Chain, and a vault contract splits its creator fees in code: half to ${CAUSE_NAME}, half to lockers.`;
/** Search engines may list the site only when the build sets NEXT_PUBLIC_INDEXABLE=1. */
const indexable = process.env.NEXT_PUBLIC_INDEXABLE === "1";
/** The share image is drawn from the site's own map by scripts/og.mjs. */
const shareImage = { url: "/og.jpg", width: 1200, height: 630, alt: "Nexward: a night map of licence plate readers around Atlanta, each one a red dot" };

export const metadata: Metadata = {
  title,
  description,
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3270"),
  openGraph: { title, description, type: "website", siteName: "Nexward", images: [shareImage] },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [shareImage],
    site: X_HANDLE,
  },
  icons: { icon: "/icon.svg" },
  robots: { index: indexable, follow: indexable },
};

export const viewport: Viewport = { themeColor: "#0a0d12", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
