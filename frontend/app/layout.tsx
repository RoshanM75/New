import type { Metadata } from "next";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "./globals.css";
import "./atelier.css";
import "./studio.css";
import "./collection.css";

export const metadata: Metadata = {
  title: {
    default: "BatikFoundation — Original batik designs and textile studio",
    template: "%s · BatikFoundation",
  },
  description:
    "Explore original batik designs for your collection, request a production quote or try a heritage textile in the studio.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
