import type { MetadataRoute } from "next";
import { siteConfig } from "./seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // API answers and the admin area are not pages; share images stay crawlable.
      disallow: ["/api/", "/admin", "/jobs/post/status/"],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
