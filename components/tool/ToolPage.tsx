import { Suspense, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight, ShieldCheck, type LucideIcon } from 'lucide-react';
import { ToolIcon } from '@/components/icons';
import { ToolBodySkeleton } from '@/components/ui/Skeleton';
import { ToneProvider } from '@/components/ui/ToneProvider';
import { TONES } from '@/components/ui/tones';
import { getCategory, requireTool } from '@/lib/tools/registry';
import { cn } from '@/lib/utils';
import { ToolSeoSections } from './ToolSeoSections';

export type Chip = string | { icon: LucideIcon; label: string };

const WIDTHS = {
  sm: 'max-w-2xl',
  md: 'max-w-3xl',
  lg: 'max-w-4xl',
  xl: 'max-w-6xl',
} as const;

function toneFor(toolId: string) {
  return getCategory(requireTool(toolId).category).color;
}

/**
 * A tool's H1, one-line promise and feature chips, server-rendered so the
 * heading is in the HTML before any script loads. Title, icon and colour come
 * from the registry so they always match the sidebar tile.
 */
export function ToolHeader({ id, subtitle, chips = [] }: { id: string; subtitle?: string; chips?: Chip[] }) {
  const tool = requireTool(id);
  const tone = TONES[toneFor(id)];
  const allChips: Chip[] = tool.onDevice ? [{ icon: ShieldCheck, label: 'Runs on your device · not uploaded' }, ...chips] : chips;
  const category = getCategory(tool.category);
  return (
    <header className="mb-6">
      <nav aria-label="Breadcrumb" className="-mt-2 mb-2 hidden items-center gap-1 text-xs text-slate-500 sm:flex">
        <Link href="/" className="inline-flex min-h-8 items-center hover:text-slate-800">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        <Link href={category.hubHref} className="inline-flex min-h-8 items-center hover:text-slate-800">{category.label}</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        <span className="font-medium text-slate-700" aria-current="page">{tool.title}</span>
      </nav>
      <div className="flex items-center gap-3">
        <span className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm', tone.tile)}>
          <ToolIcon name={tool.icon} className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{tool.title}</h1>
          <p className="text-sm text-slate-500 sm:text-base">{subtitle ?? tool.shortDescription}</p>
        </div>
      </div>
      {allChips.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {allChips.map((chip) => {
            const label = typeof chip === 'string' ? chip : chip.label;
            const Icon = typeof chip === 'string' ? null : chip.icon;
            return (
              <li
                key={label}
                className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 sm:text-sm"
              >
                {Icon && <Icon className={cn('h-4 w-4', tone.text)} aria-hidden />}
                {label}
              </li>
            );
          })}
        </ul>
      )}
    </header>
  );
}

/**
 * Every tool page: header, the interactive tool (lazy, with a skeleton), then
 * the About / FAQ / Related sections. Also sets the colour every control below
 * uses, from the tool's section.
 *
 * `header={false}` is for tools that place `<ToolHeader>` themselves (the PDF
 * editor hides it once a file is open).
 */
export function ToolPage({
  id,
  subtitle,
  chips,
  width = 'lg',
  header = true,
  children,
}: {
  id: string;
  subtitle?: string;
  chips?: Chip[];
  width?: keyof typeof WIDTHS;
  header?: boolean;
  children: ReactNode;
}) {
  return (
    <ToneProvider tone={toneFor(id)}>
      <div className={cn('min-h-[60vh] bg-slate-50', header && 'px-4 py-6 sm:px-6 sm:py-10')}>
        <div className={cn(header && 'mx-auto', header && WIDTHS[width])}>
          {header && <ToolHeader id={id} subtitle={subtitle} chips={chips} />}
          <Suspense fallback={<ToolBodySkeleton />}>{children}</Suspense>
        </div>
      </div>
      <ToolSeoSections toolId={id} />
    </ToneProvider>
  );
}
