'use client';

import Link from 'next/link';
import { Globe2, Menu } from 'lucide-react';
import { isJobsPath } from '@/lib/jobs/nav';
import { ToolIcon } from '@/components/icons';
import { getSortedCategories } from '@/lib/tools/registry';
import type { ToolCategoryId } from '@/lib/tools/types';

/** First three sections get their own tab; the rest live under More. */
export const TAB_CATEGORIES = getSortedCategories().slice(0, 3);

export function MobileTabBar({
  pathname,
  activeCategory,
  openSheet,
  onOpenCategory,
  onOpenMore,
}: {
  pathname: string;
  activeCategory: ToolCategoryId | null;
  openSheet: ToolCategoryId | 'more' | null;
  onOpenCategory: (id: ToolCategoryId) => void;
  onOpenMore: () => void;
}) {
  const tabClass = (active: boolean) =>
    `flex flex-1 flex-col items-center gap-0.5 pb-1.5 pt-2 text-[11px] font-semibold min-[360px]:text-xs transition-colors ${
      active ? 'text-blue-600' : 'text-slate-500'
    }`;
  const inTabs = TAB_CATEGORIES.some((c) => c.id === activeCategory);

  return (
    <nav
      aria-label="Tool sections"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="flex">
        {TAB_CATEGORIES.map((category) => {
          const active = openSheet === category.id || (openSheet === null && activeCategory === category.id);
          return (
            <button
              key={category.id}
              type="button"
              onClick={() => onOpenCategory(category.id)}
              aria-haspopup="dialog"
              aria-expanded={openSheet === category.id}
              className={tabClass(active)}
            >
              <ToolIcon name={category.icon} className="h-5 w-5" />
              {category.shortLabel}
            </button>
          );
        })}
        <Link href="/jobs/remote" className={tabClass(openSheet === null && isJobsPath(pathname))} aria-current={isJobsPath(pathname) ? 'page' : undefined}>
          <Globe2 className="h-5 w-5" aria-hidden />
          Jobs
        </Link>
        <button
          type="button"
          onClick={onOpenMore}
          aria-haspopup="dialog"
          aria-expanded={openSheet === 'more'}
          className={tabClass(openSheet === 'more' || (openSheet === null && activeCategory !== null && !inTabs))}
        >
          <Menu className="h-5 w-5" aria-hidden />
          More
        </button>
      </div>
    </nav>
  );
}
