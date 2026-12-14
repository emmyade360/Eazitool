import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";
import { SIDEBAR_STORAGE_KEY } from "@/components/layout/sidebar-key";
import { PageViewTracker } from "@/components/layout/PageViewTracker";
import { absoluteUrl, shareImagePath, siteConfig } from "./seo";
import { business } from "@/lib/legal";

const HOME_TITLE = "Eazitool: Free PDF, Word, Image & CV Tools Online";
const HOME_IMAGE = { url: shareImagePath("home"), width: 1200, height: 630, alt: "Eazitool: fix any file on your phone" };
const SOCIAL_PROFILES = (process.env.SOCIAL_PROFILES ?? "").split(",").map((url) => url.trim()).filter(Boolean);

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#2563eb",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: HOME_TITLE,
    template: "%s | Eazitool",
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  keywords: siteConfig.keywords,
  authors: [{ name: siteConfig.name }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  category: "productivity",
  alternates: {
    canonical: "/",
    languages: { "en-NG": "/", "x-default": "/" },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  // Search Console and Bing Webmaster Tools ownership checks, set per deployment.
  verification: {
    ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
    ...(process.env.BING_SITE_VERIFICATION ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } } : {}),
  },
  openGraph: {
    title: HOME_TITLE,
    description: siteConfig.description,
    url: siteConfig.url,
    siteName: siteConfig.name,
    type: "website",
    locale: "en_NG",
    images: [HOME_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: siteConfig.description,
    images: [HOME_IMAGE],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": absoluteUrl("/#website"),
    name: siteConfig.name,
    url: siteConfig.url,
    description: siteConfig.description,
    inLanguage: "en-NG",
    publisher: { "@id": absoluteUrl("/#organization") },
  };

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": absoluteUrl("/#organization"),
    name: siteConfig.name,
    ...(business.operator ? { legalName: business.operator } : {}),
    url: siteConfig.url,
    logo: { "@type": "ImageObject", url: absoluteUrl("/logo-512.png"), width: 512, height: 512 },
    areaServed: [{ "@type": "Country", name: "Nigeria" }, "Africa"],
    ...(business.address ? { address: { "@type": "PostalAddress", streetAddress: business.address, addressCountry: "NG" } } : {}),
    ...(business.email || business.phone
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer support",
            areaServed: "NG",
            availableLanguage: "English",
            ...(business.email ? { email: business.email } : {}),
            ...(business.phone ? { telephone: business.phone } : {}),
          },
        }
      : {}),
    ...(SOCIAL_PROFILES.length > 0 ? { sameAs: SOCIAL_PROFILES } : {}),
  };

  return (
    <html lang="en-NG" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Applies the saved sidebar width before first paint, so it never jumps. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem(${JSON.stringify(SIDEBAR_STORAGE_KEY)})==="collapsed")document.documentElement.dataset.sidebar="collapsed"}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-screen bg-white">
        <a
          href="#main"
          className="sr-only z-[100] rounded-lg bg-blue-600 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Skip to content
        </a>
        <PageViewTracker />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
