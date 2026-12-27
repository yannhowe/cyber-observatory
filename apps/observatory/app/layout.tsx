import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "SENA Cyber Observatory",
  description: "Static intelligence observatory of public cyber disclosures.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark">
      <body>{children}</body>
    </html>
  );
}
