import { Suspense, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ToolSkeleton } from '@/components/ui/Skeleton';

/** Server-rendered heading and intro, with the interactive tool below. */
export function ImageToolPage({
  icon: Icon,
  title,
  subtitle,
  chips,
  children,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  chips: string[];
  children: ReactNode;
}) {
  return (
    <div className="min-h-[60vh] bg-slate-50 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-sm">
              <Icon className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{title}</h1>
              <p className="text-sm text-slate-500 sm:text-base">{subtitle}</p>
            </div>
          </div>
          <ul className="mt-4 flex flex-wrap gap-2">
            {chips.map((chip) => (
              <li key={chip} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 sm:text-sm">
                {chip}
              </li>
            ))}
          </ul>
        </header>
        <Suspense fallback={<ToolSkeleton />}>{children}</Suspense>
      </div>
    </div>
  );
}
