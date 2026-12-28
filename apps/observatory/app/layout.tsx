import type { ReactNode } from "react";
import type { Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Syne } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const display = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
  display: "swap",
});

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-mono",
  display: "swap",
});

export const metadata = {
  title: "JAPAC Open Directory of Cyber Incidents",
  description: "Real cyber incidents in Japan and Asia-Pacific, with cited sources.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={`dark ${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <TooltipProvider delayDuration={180}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
