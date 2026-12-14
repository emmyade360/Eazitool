import type { NextConfig } from "next";

// Tools retired in the sidebar restructure. Old links and search results land
// on the closest live section instead of a 404.
const RETIRED_TOOLS: Record<string, string> = {
  "salary-calculator": "/",
  "cgpa-calculator": "/",
  "aptitude-practice": "/cv-tools",
  "sop-writer": "/cv-tools",
  "application-pack": "/pdf-tools",
  "tenancy-agreement": "/pdf-tools",
  "affidavit-generator": "/pdf-tools",
  "employment-letter": "/pdf-tools",
  "invoice-generator": "/pdf-tools",
  "receipt-generator": "/pdf-tools",
  "quotation-generator": "/pdf-tools",
  "flyer-maker": "/image-tools",
  // Merged into the PDF editor, which opens with its signature tool.
  "sign-pdf": "/tools/pdf-editor?tool=sign",
  // Merged into the Image Resizer, which opens on the matching tab.
  "image-upscaler": "/tools/image-resizer?mode=enlarge",
  "image-compressor": "/tools/image-resizer?mode=compress",
  // Retired: drawn signatures live in the PDF editor's Sign tool, photo sizing
  // in the Image Resizer.
  "signature-maker": "/tools/pdf-editor?tool=sign",
  "passport-photo": "/tools/image-resizer",
  // The Job Safety section was removed.
  "job-offer-checklist": "/",
  "scam-checker": "/",
  "verify-employer": "/",
};

// Pages that moved or were retired outside /tools/*.
const MOVED_PAGES: Record<string, string> = {
  "/job-safety-tools": "/",
  "/roast-cv": "/tools/roast-cv",
  // The All tools page was removed: the sidebar lists every tool.
  "/tools": "/",
  // PDF Tools and Document Tools became one "PDF & Documents" section.
  "/document-tools": "/pdf-tools",
};

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,

  serverExternalPackages: [
    "sharp",
    "pdfkit",
    "mammoth",
    "docx",
    "pdfjs-dist",
    "pdf-to-img",
    "pdf2json",
  ],

  // Fonts read from disk at runtime by the PDF renderers; file tracing cannot
  // see process.cwd() joins, so include them in the serverless bundle.
  outputFileTracingIncludes: {
    "/api/convert/document": ["./public/fonts/**/*"],
  },

  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 86400,
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
  },

  experimental: {
    optimizePackageImports: ["groq-sdk", "lucide-react"],
  },

  redirects: async () => [
    ...Object.entries(RETIRED_TOOLS).map(([slug, destination]) => ({
      source: `/tools/${slug}`,
      destination,
      permanent: true,
    })),
    ...Object.entries(MOVED_PAGES).map(([source, destination]) => ({
      source,
      destination,
      permanent: true,
    })),
  ],

  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
    {
      // Not /api/font: font files are the same for the same query, so they cache.
      source: "/api/((?!font$).*)",
      headers: [
        { key: "Cache-Control", value: "no-store" },
      ],
    },
    // Only apply immutable caching in production — dev bundles reuse the same
    // filename (module-ID hash, not content hash), so immutable caching in dev
    // causes the browser to serve stale JS after source changes.
    ...(process.env.NODE_ENV === "production"
      ? [
          {
            source: "/_next/static/(.*)",
            headers: [
              { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
            ],
          },
        ]
      : []),
  ],
};

export default nextConfig;
