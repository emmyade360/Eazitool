import type { Metadata } from "next";

const DEFAULT_SITE_URL = "https://eazitool.com";

// Until a custom domain is set in NEXT_PUBLIC_SITE_URL, use the address Vercel
// gives the production deployment, so links never point at a domain we don't own.
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || (vercelUrl ? `https://${vercelUrl}` : DEFAULT_SITE_URL);

export const siteConfig = {
  name: "Eazitool",
  shortName: "Eazitool",
  description:
    "Free PDF, Word, image and CV tools made in Nigeria. Edit and sign PDFs, compress photos to 20KB, build an ATS CV. No signup, no watermark.",
  url: siteUrl,
  host: new URL(siteUrl).host,
  keywords: [
    "free pdf editor",
    "pdf to word",
    "compress image to 20kb",
    "ats cv builder",
    "online tools nigeria",
    "edit pdf on phone",
  ],
};

export interface FaqItem {
  question: string;
  answer: string;
}

export function absoluteUrl(path = "/") {
  return new URL(path, siteConfig.url).toString();
}

/** The site-wide share image, used where a page has no image of its own. */
export const DEFAULT_SHARE_IMAGE = "/og-image.png";

/** A page's generated share image (WhatsApp, X, LinkedIn previews). */
export function shareImagePath(key: string) {
  return `/og/${key}.png`;
}

export function buildMetadata({
  title,
  description,
  path = "/",
  keywords = [],
  image = DEFAULT_SHARE_IMAGE,
  imageAlt = title,
}: {
  title: string;
  description: string;
  path?: string;
  keywords?: string[];
  /** Share image path; defaults to the site-wide image. */
  image?: string;
  imageAlt?: string;
}): Metadata {
  const url = absoluteUrl(path);

  return {
    // Absolute so the root layout's "%s | Eazitool" template is not appended —
    // these titles already carry the brand suffix.
    title: { absolute: title },
    description,
    keywords: [...siteConfig.keywords, ...keywords],
    alternates: {
      canonical: path,
      // One English edition, written for Nigeria and readable everywhere.
      languages: { "en-NG": path, "x-default": path },
    },
    openGraph: {
      title,
      description,
      url,
      siteName: siteConfig.name,
      type: "website",
      locale: "en_NG",
      images: [{ url: image, width: 1200, height: 630, alt: imageAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image, alt: imageAlt }],
    },
  };
}

/** BreadcrumbList schema for a trail of [name, path] pairs, starting at Home. */
export function buildBreadcrumbSchema(trail: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...trail].map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

export function buildFaqSchema(path: string, faqs: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url: absoluteUrl(path),
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}
