import Link from "next/link";
import { Star } from "lucide-react";
import { FaqList } from "@/components/ui/Faq";
import { absoluteUrl, buildBreadcrumbSchema, buildFaqSchema, shareImagePath, siteConfig } from "@/app/seo";
import { getCategory, getRelatedTools, requireTool } from "@/lib/tools/registry";
import { toolRating } from "@/lib/tools/ratings";
import type { ToolCategoryId } from "@/lib/tools/types";

const APP_CATEGORY: Record<ToolCategoryId, string> = {
  pdf: "BusinessApplication",
  images: "MultimediaApplication",
  cv: "BusinessApplication",
};

/** Structured data for a tool page: the app itself, its place in the site, and its FAQs. */
export function toolSchemas(toolId: string, rating: { count: number; average: number } | null) {
  const tool = requireTool(toolId);
  const category = getCategory(tool.category);
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: tool.title,
      url: absoluteUrl(tool.href),
      description: tool.seo.metaDescription,
      applicationCategory: APP_CATEGORY[tool.category],
      operatingSystem: "Any (web browser, including Android and iPhone)",
      browserRequirements: "Requires JavaScript and a modern web browser",
      image: absoluteUrl(shareImagePath(tool.id)),
      inLanguage: "en-NG",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "NGN" },
      publisher: { "@type": "Organization", name: siteConfig.name, url: siteConfig.url },
      ...(rating
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: rating.average,
              ratingCount: rating.count,
              bestRating: 5,
              worstRating: 1,
            },
          }
        : {}),
    },
    buildBreadcrumbSchema([
      { name: category.label, path: category.hubHref },
      { name: tool.title, path: tool.href },
    ]),
    ...(tool.seo.faqs.length > 0 ? [buildFaqSchema(tool.href, tool.seo.faqs)] : []),
  ];
}

/** Below every tool: how to use it, about it, its rating, FAQs and related tools. */
export async function ToolSeoSections({ toolId }: { toolId: string }) {
  const tool = requireTool(toolId);
  const { overview, faqs, steps } = tool.seo;
  const relatedTools = getRelatedTools(toolId);
  const rating = await toolRating(toolId);

  return (
    <>
      {toolSchemas(toolId, rating).map((schema, index) => (
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}

      <section className="mx-auto mt-10 max-w-4xl space-y-8 px-4 pb-16 sm:px-6">
        {steps.length > 0 && (
          <div className="card">
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">How to use {tool.title}</h2>
            <ol className="mt-4 space-y-3">
              {steps.map((step, index) => (
                <li key={step} className="flex gap-3 text-sm leading-6 text-slate-700">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white"
                    aria-hidden
                  >
                    {index + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className="card">
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">About {tool.title}</h2>
          {rating && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden />
              <span>
                Rated <strong className="text-slate-900">{rating.average.toFixed(1)}</strong> out of 5 by {rating.count} users
              </span>
            </p>
          )}
          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">{overview}</p>
        </div>

        {faqs.length > 0 && (
          <div>
            <h2 className="mb-3 text-xl font-bold text-slate-900 sm:text-2xl">Frequently asked questions</h2>
            <FaqList faqs={faqs} />
          </div>
        )}

        {relatedTools.length > 0 && (
          <div>
            <h2 className="mb-3 text-xl font-bold text-slate-900 sm:text-2xl">Related tools</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {relatedTools.map((related) => (
                <Link key={related.href} href={related.href} className="card transition-colors hover:border-slate-300">
                  <p className="text-base font-semibold text-slate-900">{related.title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{related.description}</p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
