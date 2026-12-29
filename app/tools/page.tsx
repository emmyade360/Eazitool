import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ToolTileGrid } from '@/components/layout/ToolTileGrid';
import { absoluteUrl, buildBreadcrumbSchema, buildMetadata } from '@/app/seo';
import { getCategoryTiles, getSortedCategories, getLiveTools } from '@/lib/tools/registry';

const TITLE = 'Free Online Tools: PDF, Image, Document & CV | Eazitool';
const DESCRIPTION =
  'Browse Eazitool’s free online tools: edit and convert PDF or Word documents, resize and convert images, build and improve a CV, and more. No signup.';

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: '/tools',
  imageAlt: 'Eazitool free online tools directory',
});

export default function ToolsDirectoryPage() {
  const categories = getSortedCategories();
  const schemas = [
    buildBreadcrumbSchema([{ name: 'All tools', path: '/tools' }]),
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Eazitool online tools',
      numberOfItems: getLiveTools().length,
      itemListElement: getLiveTools().map((tool, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: tool.title,
        url: absoluteUrl(tool.href),
      })),
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      {schemas.map((schema, index) => (
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mb-8">
          <p className="text-sm font-semibold text-blue-700">Eazitool directory</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Free online tools for files and job applications
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">
            Choose a tool to edit or convert documents, work with images, or prepare your CV. Each tool opens
            directly in your browser and is free to use without an account.
          </p>
          <nav aria-label="Tool categories" className="mt-5 flex flex-wrap gap-2">
            {categories.map((category) => (
              <a
                key={category.id}
                href={`#${category.id}`}
                className="inline-flex min-h-10 items-center rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:border-slate-300"
              >
                {category.label}
              </a>
            ))}
          </nav>
        </header>

        <div className="space-y-10">
          {categories.map((category) => (
            <section key={category.id} id={category.id} aria-labelledby={`${category.id}-heading`}>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 id={`${category.id}-heading`} className="text-2xl font-bold text-slate-900">
                    {category.label}
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{category.description}</p>
                </div>
                <Link href={category.hubHref} className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-blue-700 hover:text-blue-900">
                  Browse category <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
              <ToolTileGrid tiles={getCategoryTiles(category.id)} size="card" />
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
