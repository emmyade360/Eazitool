'use client';

import Link from 'next/link';
import {
  Building2,
  ChevronRight,
  Globe2,
  Megaphone,
  LockKeyhole,
  PanelLeftClose,
  PanelLeftOpen,
  TriangleAlert,
} from 'lucide-react';
import { ToolIcon } from '@/components/icons';
import { TONES } from '@/components/ui/tones';
import { getCategoryTiles, getSortedCategories } from '@/lib/tools/registry';
import type { ToolCategoryId } from '@/lib/tools/types';
import { JOB_NAV, type JobNavItem } from '@/lib/jobs/nav';
import { LEGAL_PAGES } from '@/lib/legal';

const LEGAL_PATHS: ReadonlySet<string> = new Set(LEGAL_PAGES.map((page) => page.href));

const JOB_ICONS: Record<JobNavItem['icon'], typeof Globe2> = { remote: Globe2, 'on-site': Building2, post: Megaphone };

const CATEGORIES = getSortedCategories();
const COUNTS = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, getCategoryTiles(c.id).length]),
) as Record<ToolCategoryId, number>;

const itemBase =
  'group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 sidebar-collapsed:justify-center sidebar-collapsed:px-0';

export function Sidebar({
  pathname,
  activeCategory,
  openCategory,
  onToggleCategory,
  collapsed,
  onToggleCollapsed,
  onReport,
}: {
  pathname: string;
  activeCategory: ToolCategoryId | null;
  openCategory: ToolCategoryId | null;
  onToggleCategory: (id: ToolCategoryId, anchor: HTMLElement) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onReport: () => void;
}) {
  const linkClass = (active: boolean) =>
    `${itemBase} ${active ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`;

  return (
    <aside
      aria-label="Tool sections"
      className="fixed bottom-0 left-0 top-[var(--topbar-h)] z-40 hidden w-[var(--sidebar-w)] flex-col border-r border-slate-200 bg-white transition-[width] duration-200 md:flex"
    >
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 sidebar-collapsed:sr-only">
          Tools
        </p>
        <div className="my-4 hidden border-t border-slate-100 sidebar-collapsed:block" />

        <ul className="space-y-1">
          {CATEGORIES.map((category) => {
            const tone = TONES[category.color];
            const isOpen = openCategory === category.id;
            const isActive = activeCategory === category.id;
            return (
              <li key={category.id}>
                <button
                  type="button"
                  data-category={category.id}
                  aria-expanded={isOpen}
                  aria-haspopup="dialog"
                  title={collapsed ? category.label : undefined}
                  onClick={(event) => onToggleCategory(category.id, event.currentTarget)}
                  className={`${itemBase} ${
                    isOpen
                      ? 'bg-slate-900 text-white'
                      : isActive
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      isOpen ? 'bg-white/15 text-white' : tone.soft
                    }`}
                  >
                    <ToolIcon name={category.icon} className="h-[18px] w-[18px]" />
                  </span>
                  <span className="flex-1 text-left sidebar-collapsed:sr-only">{category.label}</span>
                  <span
                    className={`text-xs tabular-nums sidebar-collapsed:hidden ${isOpen ? 'text-white/70' : 'text-slate-400'}`}
                  >
                    {COUNTS[category.id]}
                  </span>
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 transition-transform sidebar-collapsed:hidden ${
                      isOpen ? 'translate-x-0.5 text-white' : 'text-slate-300'
                    }`}
                    aria-hidden
                  />
                </button>
              </li>
            );
          })}
        </ul>

        <p className="mb-2 mt-6 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 sidebar-collapsed:sr-only">
          Jobs
        </p>
        <div className="my-4 hidden border-t border-slate-100 sidebar-collapsed:block" />
        <ul className="space-y-1" aria-label="Jobs">
          {JOB_NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = JOB_ICONS[item.icon];
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  title={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={`${itemBase} ${active ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Icon className="h-[18px] w-[18px]" aria-hidden />
                  </span>
                  <span className="flex-1 text-left sidebar-collapsed:sr-only">{item.label}</span>
                </Link>
                {item.children && (
                  <ul className="ml-[2.375rem] mt-0.5 space-y-0.5 border-l border-slate-200 pl-2 sidebar-collapsed:hidden">
                    {item.children.map((child) => {
                      const childActive = pathname === child.href;
                      return (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            aria-current={childActive ? 'page' : undefined}
                            className={`block rounded-lg px-3 py-1.5 text-sm transition-colors ${
                              childActive ? 'bg-indigo-50 font-semibold text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                          >
                            {child.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="space-y-1 border-t border-slate-100 p-3">
        <Link href="/privacy" className={linkClass(LEGAL_PATHS.has(pathname))} title="Privacy, terms and refunds">
          <LockKeyhole className="h-5 w-5 shrink-0" aria-hidden />
          <span className="sidebar-collapsed:sr-only">Privacy &amp; terms</span>
        </Link>
        <button
          type="button"
          onClick={onReport}
          className={`${itemBase} text-slate-600 hover:bg-red-50 hover:text-red-600`}
          title="Report an issue"
        >
          <TriangleAlert className="h-5 w-5 shrink-0" aria-hidden />
          <span className="sidebar-collapsed:sr-only">Report an issue</span>
        </button>
        <button
          type="button"
          onClick={onToggleCollapsed}
          className={`${itemBase} text-slate-500 hover:bg-slate-100 hover:text-slate-900`}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-5 w-5 shrink-0" aria-hidden />
          ) : (
            <PanelLeftClose className="h-5 w-5 shrink-0" aria-hidden />
          )}
          <span className="sidebar-collapsed:sr-only">Collapse</span>
        </button>
      </div>
    </aside>
  );
}
