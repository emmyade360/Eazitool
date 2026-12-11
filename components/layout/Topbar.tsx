'use client';

import Link from 'next/link';
import { Search } from 'lucide-react';

export function Topbar({ onSearch }: { onSearch: () => void }) {
  return (
    <header className="fixed inset-x-0 top-0 z-50 flex h-[var(--topbar-h)] items-center gap-3 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-md sm:px-4">
      <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-xl px-1 py-1" aria-label="Eazitool home">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 shadow-sm shadow-blue-600/30">
          <span className="text-sm font-black text-white">E</span>
        </span>
        <span className="text-lg font-bold tracking-tight text-slate-900">
          Eazi<span className="text-blue-600">tool</span>
        </span>
      </Link>

      <div className="flex flex-1 justify-end md:justify-center">
        <button
          type="button"
          onClick={onSearch}
          className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 transition-colors hover:border-slate-300 hover:bg-white md:w-full md:max-w-md"
          aria-label="Search tools"
          aria-keyshortcuts="Control+K Meta+K"
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden />
          <span className="hidden md:inline">Search tools…</span>
          <kbd className="ml-auto hidden rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 md:block">
            Ctrl K
          </kbd>
        </button>
      </div>

      <Link
        href="/tools/pdf-editor"
        className="hidden shrink-0 items-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 lg:flex"
      >
        Edit a PDF
      </Link>
    </header>
  );
}
