import type { MetadataRoute } from "next";
import { siteConfig } from "./seo";
import { getHubSitemapEntries, getSitemapEntries } from "@/lib/tools/registry";

const STATIC_ROUTES = [
  { path: "", priority: 1, changeFrequency: "weekly" as const },
  { path: "/jobs/remote", priority: 0.8, changeFrequency: "daily" as const },
  { path: "/jobs/remote/full-time", priority: 0.7, changeFrequency: "daily" as const },
  { path: "/jobs/remote/part-time", priority: 0.7, changeFrequency: "daily" as const },
  { path: "/jobs/on-site", priority: 0.7, changeFrequency: "daily" as const },
  { path: "/jobs/post", priority: 0.6, changeFrequency: "monthly" as const },
  { path: "/privacy", priority: 0.3, changeFrequency: "monthly" as const },
  { path: "/terms", priority: 0.3, changeFrequency: "monthly" as const },
  { path: "/refunds", priority: 0.3, changeFrequency: "monthly" as const },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return [...STATIC_ROUTES, ...getHubSitemapEntries(), ...getSitemapEntries()].map((entry) => ({
    url: `${siteConfig.url}${entry.path}`,
    lastModified,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));
}
