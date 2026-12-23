import type { Metadata, Viewport } from "next";
import { Playfair_Display, Source_Serif_4, Inter, IBM_Plex_Serif } from "next/font/google";
import "@/styles/themes.css";
import "@/styles/newspaper.css";
import { BOOT_SCRIPT, PrefsProvider } from "@/components/reader/prefs";

const display = Playfair_Display({ subsets: ["latin"], weight: ["500", "700", "800", "900"], style: ["normal", "italic"], variable: "--font-display", display: "swap" });
const body = Source_Serif_4({ subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"], variable: "--font-body", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap", preload: false });
const plex = IBM_Plex_Serif({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-plex", display: "swap", preload: false });

export const metadata: Metadata = {
  title: "IVY HUTS Daily Edition",
  description: "Private daily edition for the IvyHuts team.",
  robots: { index: false, follow: false, nocache: true },
};
export const viewport: Viewport = { themeColor: "#d9cfbf" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${display.variable} ${body.variable} ${inter.variable} ${plex.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} /></head>
      <body><PrefsProvider>{children}</PrefsProvider></body>
    </html>
  );
}
