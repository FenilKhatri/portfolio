import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { person, site } from "@/content/site";
import "./globals.css";

/** League Gothic: condensed for his name across the first screen, regular for every other heading. */
const giant = localFont({ src: "./fonts/league-gothic-condensed.woff2", variable: "--font-giant", weight: "400", display: "swap", fallback: ["Impact", "Haettenschweiler", "Arial Narrow", "sans-serif"], adjustFontFallback: false });
const display = localFont({ src: "./fonts/league-gothic-regular.woff2", variable: "--font-display", weight: "400", display: "swap", fallback: ["Impact", "Haettenschweiler", "Arial Narrow", "sans-serif"], adjustFontFallback: false });
const text = localFont({ src: "./fonts/geist.woff2", variable: "--font-text", weight: "100 900", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: site.title,
  description: site.description,
  authors: [{ name: person.name, url: site.url }],
  creator: person.name,
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: site.url, siteName: person.name, title: site.title, description: site.description },
  twitter: { card: "summary_large_image", title: site.title, description: site.description },
};

export const viewport: Viewport = { themeColor: "#07080f", viewportFit: "cover" };

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: person.name,
  jobTitle: person.role,
  url: site.url,
  email: `mailto:${person.email}`,
  worksFor: { "@type": "Organization", name: "Upmetrics Solution" },
  address: { "@type": "PostalAddress", addressLocality: "Surat", addressRegion: "Gujarat", addressCountry: "IN" },
  sameAs: [person.github, person.linkedin, person.instagram],
};

/** Without scripts there is no opening to wait for and nothing that draws. CSS shows the page as it is. */
const plain = `.curtain,.cursor,.swarm canvas,.dots-button{display:none!important}.top-button{opacity:1!important;visibility:visible!important;translate:none!important}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-mode="pending" data-scene="curtain" className={`${giant.variable} ${display.variable} ${text.variable}`} suppressHydrationWarning>
      <body>
        <noscript>
          <style>{plain}</style>
        </noscript>
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </body>
    </html>
  );
}
