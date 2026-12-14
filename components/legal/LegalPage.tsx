import Link from 'next/link';
import { Mail, MapPin, Phone } from 'lucide-react';
import { business, LEGAL_PAGES, LEGAL_UPDATED } from '@/lib/legal';

/** Shared frame for the Privacy, Terms and Refund Policy pages. */
export function LegalPage({
  current,
  title,
  intro,
  summary,
  children,
}: {
  current: (typeof LEGAL_PAGES)[number]['href'];
  title: string;
  intro: string;
  /** The short version, shown in a box above the full text. */
  summary?: React.ReactNode[];
  children: React.ReactNode;
}) {
  return (
    <div className="bg-slate-50 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-3xl space-y-5">
        <nav aria-label="Legal pages" className="flex gap-2">
          {LEGAL_PAGES.map((page) => (
            <Link
              key={page.href}
              href={page.href}
              aria-current={page.href === current ? 'page' : undefined}
              className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors ${
                page.href === current
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              {page.label}
            </Link>
          ))}
        </nav>

        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">Last updated {LEGAL_UPDATED}</p>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">{intro}</p>
        </header>

        {summary && (
          <section aria-labelledby="summary" className="card border-blue-200 bg-blue-50">
            <h2 id="summary" className="text-base font-bold text-slate-900">The short version</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-700">
              {summary.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </section>
        )}

        <article className="card space-y-6 text-sm leading-6 text-slate-600 sm:space-y-8 sm:leading-7">{children}</article>

        <ContactCard />
      </div>
    </div>
  );
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 space-y-3">
      <h2 id={`${id}-title`} className="text-lg font-bold text-slate-900">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Bulleted list styled for legal text. */
export function LegalList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

/** Who runs Eazitool and how to reach them. */
export function ContactCard() {
  const hasDetails = business.email || business.phone || business.address;
  return (
    <section id="contact" aria-labelledby="contact-title" className="card scroll-mt-20">
      <h2 id="contact-title" className="text-lg font-bold text-slate-900">
        Contact us
      </h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">
        {business.operator ? `Eazitool is run by ${business.operator}, in Nigeria.` : 'Eazitool is based in Nigeria.'}
        {hasDetails ? ' Reach us at:' : ' Use “Report an issue” in the menu to reach us.'}
      </p>
      {hasDetails && (
        <ul className="mt-3 space-y-2 text-sm">
          {business.email && (
            <li className="flex items-center gap-3">
              <Mail className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />
              <a href={`mailto:${business.email}`} className="font-semibold text-blue-700 underline-offset-2 hover:underline">
                {business.email}
              </a>
            </li>
          )}
          {business.phone && (
            <li className="flex items-center gap-3">
              <Phone className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />
              <a href={`tel:${business.phone.replace(/[^\d+]/g, '')}`} className="font-semibold text-blue-700 underline-offset-2 hover:underline">
                {business.phone}
              </a>
            </li>
          )}
          {business.address && (
            <li className="flex items-start gap-3 text-slate-700">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden />
              <span>{business.address}</span>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

/** How a reader should reach us inside running text. */
export function contactLine(): string {
  if (business.email) return `email ${business.email}`;
  if (business.phone) return `call ${business.phone}`;
  return 'use “Report an issue” in the menu';
}
