import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { absoluteUrl, buildFaqSchema } from '@/app/seo';
import { ToolIcon } from '@/components/icons';
import { TONES } from '@/components/ui/tones';
import { HUB_COPY } from '@/lib/tools/hubs';
import { getCategory, getCategoryTiles, getLiveTools, getSortedCategories } from '@/lib/tools/registry';
import type { ToolCategoryId } from '@/lib/tools/types';
import { ToolTileGrid } from './ToolTileGrid';
import { FaqList } from '@/components/ui/Faq';

/** Indexable landing page for one sidebar section. */
export function CategoryHub({ id }: { id: ToolCategoryId }) {
  const category = getCategory(id);
  const copy = HUB_COPY[id];
  const tiles = getCategoryTiles(id);
  const tone = TONES[category.color];
  const others = getSortedCategories().filter((c) => c.id !== id);

  const schemas = [
    buildFaqSchema(category.hubHref, copy.faqs),
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
        { '@type': 'ListItem', position: 2, name: category.label, item: absoluteUrl(category.hubHref) },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: category.label,
      itemListElement: tiles.map((tile, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: tile.title,
        url: absoluteUrl(tile.href),
      })),
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {schemas.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1 text-sm text-slate-500">
          <Link href="/" className="-mx-1 inline-flex min-h-10 items-center px-1 hover:text-slate-800">Home</Link>
          <ChevronRight className="h-4 w-4" aria-hidden />
          <span className="font-medium text-slate-800" aria-current="page">{category.label}</span>
        </nav>

        <header className="mb-8">
          <div className="flex items-center gap-3 sm:gap-4">
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl sm:h-14 sm:w-14 ${tone.tile} shadow-sm`}>
              <ToolIcon name={category.icon} className="h-6 w-6 sm:h-7 sm:w-7" />
            </span>
            <h1 className="text-[1.7rem] font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">{copy.heading}</h1>
          </div>
          <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">{copy.intro}</p>
        </header>

        <ToolTileGrid tiles={tiles} size="card" />

        <section className="mt-12">
          <h2 className="mb-3 text-xl font-bold text-slate-900">Frequently asked questions</h2>
          <FaqList faqs={copy.faqs} />
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-400">More tools</h2>
          <div className="flex flex-wrap gap-2">
            {others.map((other) => (
              <Link
                key={other.id}
                href={other.hubHref}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900"
              >
                <ToolIcon name={other.icon} className={`h-4 w-4 ${TONES[other.color].text}`} />
                {other.label}
              </Link>
            ))}
          </div>
        </section>

        <p className="mt-6 text-sm text-slate-600">
          Looking for a different tool?{' '}
          <Link href="/tools" className="font-semibold text-blue-700 underline-offset-4 hover:underline">
            Browse all {getLiveTools().length} free tools
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
