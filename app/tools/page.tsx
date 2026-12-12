import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ToolIcon } from "@/components/icons";
import { TONES } from "@/components/ui/tones";
import { ToolTileGrid } from "@/components/layout/ToolTileGrid";
import { getCategoryTiles, getSortedCategories } from "@/lib/tools/registry";

export default function ToolsPage() {
  const categories = getSortedCategories();

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">All tools</h1>
          <p className="mt-2 max-w-2xl text-base text-slate-600">
            Free PDF, image, document and CV tools. No signup, no watermark — and most run entirely in
            your browser.
          </p>
          <nav aria-label="Sections" className="mt-5 flex flex-wrap gap-2">
            {categories.map((category) => (
              <a
                key={category.id}
                href={`#${category.id}`}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300"
              >
                <ToolIcon name={category.icon} className={`h-4 w-4 ${TONES[category.color].text}`} />
                {category.label}
              </a>
            ))}
          </nav>
        </header>

        <div className="space-y-12">
          {categories.map((category) => (
            <section key={category.id} id={category.id} aria-labelledby={`${category.id}-title`} className="scroll-mt-20">
              <div className="mb-4 flex items-end justify-between gap-4">
                <div>
                  <h2 id={`${category.id}-title`} className="text-xl font-bold text-slate-900">
                    {category.label}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">{category.description}</p>
                </div>
                <Link
                  href={category.hubHref}
                  className={`hidden shrink-0 items-center gap-1 text-sm font-semibold sm:flex ${TONES[category.color].text}`}
                >
                  Section page <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
              <ToolTileGrid tiles={getCategoryTiles(category.id)} size="card" />
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
