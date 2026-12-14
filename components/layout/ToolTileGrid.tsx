import Link from 'next/link';
import { ToolIcon } from '@/components/icons';
import { TONES } from '@/components/ui/tones';
import { getCategory } from '@/lib/tools/registry';
import type { ToolTile } from '@/lib/tools/types';

/**
 * The launcher grid: one icon tile per tool. Used by the sidebar flyout, the
 * mobile sheet, the hub pages and the home page, so every entry point to a
 * tool looks the same.
 */
export function ToolTileGrid({
  tiles,
  onNavigate,
  size = 'compact',
  activeHref,
}: {
  tiles: ToolTile[];
  onNavigate?: () => void;
  size?: 'compact' | 'card';
  activeHref?: string;
}) {
  if (size === 'card') {
    return (
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => {
          const tone = TONES[getCategory(tile.categoryId).color];
          return (
            <li key={tile.key}>
              <Link
                href={tile.href}
                prefetch={false}
                onClick={onNavigate}
                className="group flex h-full items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
              >
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${tone.tile} shadow-sm transition-transform group-hover:scale-105`}
                >
                  <ToolIcon name={tile.icon} className="h-6 w-6" strokeWidth={1.9} />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{tile.title}</span>
                    {tile.badge && <TileBadge badge={tile.badge} />}
                  </span>
                  <span className="mt-1 block text-sm leading-6 text-slate-500">
                    {tile.description}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <ul className="grid grid-cols-3 gap-1.5 sm:gap-2">
      {tiles.map((tile) => {
        const tone = TONES[getCategory(tile.categoryId).color];
        const active = activeHref === tile.href;
        return (
          <li key={tile.key}>
            <Link
              href={tile.href}
              prefetch={false}
              onClick={onNavigate}
              data-tile
              aria-current={active ? 'page' : undefined}
              title={tile.description}
              className={`group relative flex h-full flex-col items-center gap-2 rounded-2xl px-1.5 py-3 text-center transition-colors hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-500 ${
                active ? 'bg-slate-100' : ''
              }`}
            >
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tone.tile} shadow-sm transition-transform group-hover:scale-105`}
              >
                <ToolIcon name={tile.icon} className="h-6 w-6" strokeWidth={1.9} />
              </span>
              <span className="text-xs font-semibold leading-tight text-slate-700">{tile.title}</span>
              {tile.badge && (
                <span className="absolute right-1 top-1">
                  <TileBadge badge={tile.badge} />
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function TileBadge({ badge }: { badge: string }) {
  const tone =
    badge === 'NEW'
      ? 'bg-emerald-100 text-emerald-700'
      : badge === 'AI'
        ? 'bg-violet-100 text-violet-700'
        : 'bg-orange-100 text-orange-700';
  return (
    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tracking-wide ${tone}`}>
      {badge}
    </span>
  );
}
