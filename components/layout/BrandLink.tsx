import Link from 'next/link';

export function BrandLink() {
  return (
    <Link href="/" aria-label="Eazitool home" className="ez-brand inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
      {/* A vector mark also used for the browser icon and the document handoff. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/eazitool-mark.svg" alt="" width="34" height="34" className="ez-brand-mark" />
      <span aria-hidden="true" className="text-xl font-bold tracking-[-0.055em] text-slate-900">Eazi<span className="text-blue-700">tool</span></span>
    </Link>
  );
}
