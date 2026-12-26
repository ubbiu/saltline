import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const display = localFont({
  src: "./fonts/anybody.woff2",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "50% 150%" }],
  variable: "--font-display",
});

const reading = localFont({
  src: "./fonts/atkinson.woff2",
  weight: "200 800",
  variable: "--font-reading",
});

export const metadata: Metadata = {
  title: "Saltline",
  description: "One night, one parcel and a neon city on the coast. An interactive portfolio piece.",
};

export const viewport: Viewport = { themeColor: "#14161F", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${reading.variable}`}>
      <body>{children}</body>
    </html>
  );
}
