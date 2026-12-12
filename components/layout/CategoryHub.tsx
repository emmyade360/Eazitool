import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { absoluteUrl, buildFaqSchema } from '@/app/seo';
import { ToolIcon } from '@/components/icons';
import { TONES } from '@/components/ui/tones';
import { HUB_COPY } from '@/lib/tools/hubs';
import { getCategory, getCategoryTiles, getSortedCategories } from '@/lib/tools/registry';
import type { ToolCategoryId } from '@/lib/tools/types';
import { ToolTileGrid } from './ToolTileGrid';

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
          <Link href="/" className="hover:text-slate-800">Home</Link>
          <ChevronRight className="h-4 w-4" aria-hidden />
          <span className="font-medium text-slate-800" aria-current="page">{category.label}</span>
        </nav>

        <header className="mb-8 flex items-start gap-4">
          <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${tone.tile} shadow-sm`}>
            <ToolIcon name={category.icon} className="h-7 w-7" />
          </span>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{copy.heading}</h1>
            <p className="mt-2 max-w-2xl text-base leading-7 text-slate-600">{copy.intro}</p>
          </div>
        </header>

        <ToolTileGrid tiles={tiles} size="card" />

        <section className="mt-12 rounded-3xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-slate-900">Frequently asked questions</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {copy.faqs.map((faq) => (
              <article key={faq.question} className="py-4">
                <h3 className="font-semibold text-slate-900">{faq.question}</h3>
                <p className="mt-1.5 text-sm leading-7 text-slate-600">{faq.answer}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-400">More tools</h2>
          <div className="flex flex-wrap gap-2">
            {others.map((other) => (
              <Link
                key={other.id}
                href={other.hubHref}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900"
              >
                <ToolIcon name={other.icon} className={`h-4 w-4 ${TONES[other.color].text}`} />
                {other.label}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
