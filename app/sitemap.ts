import type { MetadataRoute } from "next";
import { siteConfig } from "./seo";
import { getHubSitemapEntries, getSitemapEntries } from "@/lib/tools/registry";
import { postedJobPath } from "@/features/jobs/logic/posted";
import { liveJobsOrNone } from "@/features/jobs/server/live-jobs";

// Rebuilt hourly so newly approved employer jobs reach search engines quickly.
export const revalidate = 3600;

const STATIC_ROUTES = [
  { path: "", priority: 1, changeFrequency: "weekly" as const },
  { path: "/tools", priority: 0.9, changeFrequency: "weekly" as const },
  { path: "/jobs/remote", priority: 0.8, changeFrequency: "daily" as const },
  { path: "/jobs/remote/full-time", priority: 0.7, changeFrequency: "daily" as const },
  { path: "/jobs/remote/part-time", priority: 0.7, changeFrequency: "daily" as const },
  { path: "/jobs/on-site", priority: 0.7, changeFrequency: "daily" as const },
  { path: "/jobs/post", priority: 0.6, changeFrequency: "monthly" as const },
  { path: "/privacy", priority: 0.3, changeFrequency: "monthly" as const },
  { path: "/terms", priority: 0.3, changeFrequency: "monthly" as const },
  { path: "/refunds", priority: 0.3, changeFrequency: "monthly" as const },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Pages without a real change date leave lastmod out: a date that changes on
  // every build teaches search engines to ignore it.
  const pages = [...STATIC_ROUTES, ...getHubSitemapEntries(), ...getSitemapEntries()].map((entry) => ({
    url: `${siteConfig.url}${entry.path}`,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));

  const jobs = (await liveJobsOrNone().catch(() => [])).map((job) => ({
    url: `${siteConfig.url}${postedJobPath(job)}`,
    lastModified: new Date(job.reviewedAt ?? job.createdAt),
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  return [...pages, ...jobs];
}
