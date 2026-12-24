import type { Metadata } from "next";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-800.css";
import "./globals.css";
import "./atelier.css";
import "./studio.css";
import "./collection.css";
import "@/components/seasign/seasign.css";

export const metadata: Metadata = {
  title: {
    default: "SEASIGN — Textiles of Southeast Asia",
    template: "%s · SEASIGN",
  },
  description:
    "Explore Southeast Asian textiles, try patterns on clothes and learn how artists can earn from their work.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
