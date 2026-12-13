'use client';

import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, LayoutGrid, ListChecks, LockKeyhole, TriangleAlert } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { ToolIcon } from '@/components/icons';
import { TONES } from '@/components/ui/tones';
import {
  getCategory,
  getCategoryIdForPath,
  getCategoryTiles,
  getSortedCategories,
} from '@/lib/tools/registry';
import type { ToolCategoryId } from '@/lib/tools/types';
import { CategoryFlyout } from './CategoryFlyout';
import { MobileTabBar, TAB_CATEGORIES } from './MobileTabBar';
import { SearchDialog } from './SearchDialog';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { ToolTileGrid } from './ToolTileGrid';

const ReportIssueModal = dynamic(() => import('./ReportIssueModal').then((m) => m.ReportIssueModal), { ssr: false });

import { SIDEBAR_STORAGE_KEY } from '@/components/layout/sidebar-key';
const MORE_CATEGORIES = getSortedCategories().filter(
  (category) => !TAB_CATEGORIES.some((tab) => tab.id === category.id),
);

/** Sidebar collapse lives on <html data-sidebar> so CSS can apply it before hydration. */
function subscribeSidebar(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-sidebar'] });
  return () => observer.disconnect();
}
const readCollapsed = () => document.documentElement.dataset.sidebar === 'collapsed';

/**
 * Site chrome: top bar, desktop sidebar with per-section tool launchers,
 * mobile tab bar with bottom sheets, search and issue reporting.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const activeCategory = getCategoryIdForPath(pathname);

  // Overlays remember the route they were opened on, so navigating closes
  // them without a state-syncing effect.
  const [flyout, setFlyout] = useState<{ id: ToolCategoryId; anchor: HTMLElement; on: string } | null>(null);
  const [sheet, setSheet] = useState<{ id: ToolCategoryId | 'more'; on: string } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const openFlyout = flyout?.on === pathname ? flyout : null;
  const openSheet = sheet?.on === pathname ? sheet.id : null;

  const collapsed = useSyncExternalStore(subscribeSidebar, readCollapsed, () => false);

  const toggleCollapsed = useCallback(() => {
    const next = !readCollapsed();
    if (next) document.documentElement.dataset.sidebar = 'collapsed';
    else delete document.documentElement.dataset.sidebar;
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? 'collapsed' : 'expanded');
    } catch {
      // Private mode: the choice just won't persist.
    }
  }, []);

  const flyoutAnchor = openFlyout?.anchor ?? null;
  const closeFlyout = useCallback(
    (restoreFocus: boolean) => {
      if (restoreFocus) flyoutAnchor?.focus();
      setFlyout(null);
    },
    [flyoutAnchor],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setFlyout(null);
        setSearchOpen((open) => !open);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const sheetCategory = openSheet && openSheet !== 'more' ? getCategory(openSheet) : null;

  return (
    <>
      <Topbar onSearch={() => setSearchOpen(true)} />
      <Sidebar
        pathname={pathname}
        activeCategory={activeCategory}
        openCategory={openFlyout?.id ?? null}
        onToggleCategory={(id, anchor) =>
          setFlyout((current) =>
            current?.id === id && current.on === pathname ? null : { id, anchor, on: pathname },
          )
        }
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        onReport={() => setReportOpen(true)}
      />
      {openFlyout && (
        <CategoryFlyout
          key={openFlyout.id}
          categoryId={openFlyout.id}
          anchor={openFlyout.anchor}
          pathname={pathname}
          onClose={closeFlyout}
        />
      )}

      <main
        id="main"
        className="min-h-[100dvh] pb-[calc(4rem+env(safe-area-inset-bottom))] pt-[var(--topbar-h)] transition-[padding] duration-200 md:pb-0 md:pl-[var(--sidebar-w)]"
      >
        {children}
      </main>

      <MobileTabBar
        pathname={pathname}
        activeCategory={activeCategory}
        openSheet={openSheet}
        onOpenCategory={(id) => setSheet({ id, on: pathname })}
        onOpenMore={() => setSheet({ id: 'more', on: pathname })}
      />

      <Dialog
        variant="sheet"
        open={sheetCategory !== null}
        onClose={() => setSheet(null)}
        title={sheetCategory?.label ?? ''}
        description={sheetCategory?.description}
      >
        {sheetCategory && (
          <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <ToolTileGrid
              tiles={getCategoryTiles(sheetCategory.id)}
              activeHref={pathname}
              onNavigate={() => setSheet(null)}
            />
            <Link
              href={sheetCategory.hubHref}
              onClick={() => setSheet(null)}
              className={`mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold ${
                TONES[sheetCategory.color].text
              }`}
            >
              See all {sheetCategory.label}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        )}
      </Dialog>

      <Dialog variant="sheet" open={openSheet === 'more'} onClose={() => setSheet(null)} title="More">
        <div className="space-y-5 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {MORE_CATEGORIES.map((category) => (
            <section key={category.id} aria-label={category.label}>
              <h3 className="mb-1 flex items-center gap-2 px-1 text-sm font-bold text-slate-900">
                <ToolIcon name={category.icon} className={`h-4 w-4 ${TONES[category.color].text}`} />
                {category.label}
              </h3>
              <ToolTileGrid
                tiles={getCategoryTiles(category.id)}
                activeHref={pathname}
                onNavigate={() => setSheet(null)}
              />
            </section>
          ))}
          <div className="grid gap-1 border-t border-slate-100 pt-3">
            <Link
              href="/tools"
              onClick={() => setSheet(null)}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LayoutGrid className="h-5 w-5" aria-hidden /> All tools
            </Link>
            <Link
              href="/do"
              onClick={() => setSheet(null)}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ListChecks className="h-5 w-5" aria-hidden /> Popular jobs
            </Link>
            <Link
              href="/privacy"
              onClick={() => setSheet(null)}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LockKeyhole className="h-5 w-5" aria-hidden /> Privacy
            </Link>
            <button
              type="button"
              onClick={() => {
                setSheet(null);
                setReportOpen(true);
              }}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-red-600 hover:bg-red-50"
            >
              <TriangleAlert className="h-5 w-5" aria-hidden /> Report an issue
            </button>
          </div>
        </div>
      </Dialog>

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
      {reportOpen && <ReportIssueModal open={reportOpen} onClose={() => setReportOpen(false)} />}
    </>
  );
}
