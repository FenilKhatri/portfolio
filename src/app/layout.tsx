import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { person, site } from "@/content/site";
import "./globals.css";

/** Headlines and key lettering: rounded squares, like the keys themselves. */
const anybody = localFont({
  src: "./fonts/anybody.woff2",
  variable: "--font-anybody",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "50% 150%" }],
  display: "swap",
  adjustFontFallback: false,
});

const gothic = localFont({ src: "./fonts/special-gothic.woff2", variable: "--font-gothic", weight: "400 700", display: "swap" });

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

export const viewport: Viewport = { themeColor: "#0b1040", viewportFit: "cover" };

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

/** Without scripts nothing can pin, wave or fade, so the sections simply follow one another. */
const plain = `
.stage-canvas,.the-key,.frame,.curtain,.cursor,.top-key{display:none!important}
.pinned{height:auto!important;margin:0!important;padding:3rem 0}
.panel{position:relative;height:auto;margin:0;overflow:visible}
.text{position:relative;inset:auto!important;width:auto!important;transform:none!important;padding:0 var(--pad)}
.wave{opacity:1!important;grid-row:auto!important;pointer-events:auto!important;margin-bottom:3rem}
[data-open]{grid-template-rows:1fr!important}
`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-stage="pending" data-scene="curtain" className={`${anybody.variable} ${gothic.variable}`} suppressHydrationWarning>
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
