'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ArrowRight, X } from 'lucide-react';
import { ToolIcon } from '@/components/icons';
import { TONES } from '@/components/ui/tones';
import { getCategory, getCategoryTiles } from '@/lib/tools/registry';
import type { ToolCategoryId } from '@/lib/tools/types';
import { ToolTileGrid } from './ToolTileGrid';

const FLYOUT_WIDTH = 384;
const MARGIN = 12;

/**
 * The panel of tool icons that pops out beside the sidebar when a section is
 * clicked. Rendered in a portal with fixed positioning so the sidebar's own
 * scroll area never clips it.
 */
export function CategoryFlyout({
  categoryId,
  anchor,
  pathname,
  onClose,
}: {
  categoryId: ToolCategoryId;
  anchor: HTMLElement;
  pathname: string;
  onClose: (restoreFocus: boolean) => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const category = getCategory(categoryId);
  const tiles = getCategoryTiles(categoryId);
  const tone = TONES[category.color];

  useLayoutEffect(() => {
    function place() {
      const panel = panelRef.current;
      const rect = anchor.getBoundingClientRect();
      const height = panel?.offsetHeight ?? 320;
      const maxTop = window.innerHeight - height - MARGIN;
      setPosition({
        left: rect.right + 8,
        top: Math.max(MARGIN + 56, Math.min(rect.top - 8, maxTop)),
      });
    }
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [anchor, categoryId]);

  // Move focus into the panel so keyboard users land on the first tool.
  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>('[data-tile]')?.focus({ preventScroll: true });
  }, [categoryId]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || anchor.contains(target)) return;
      onClose(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose(true);
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [anchor, onClose]);

  function onGridKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 };
    const step = keys[event.key];
    if (!step) return;
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('[data-tile]') ?? []);
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (index === -1) return;
    event.preventDefault();
    items[Math.max(0, Math.min(items.length - 1, index + step))]?.focus();
  }

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label={category.label}
      onKeyDown={onGridKeyDown}
      style={{
        width: FLYOUT_WIDTH,
        top: position?.top ?? -9999,
        left: position?.left ?? -9999,
      }}
      className="animate-fade-in fixed z-[60] max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl shadow-slate-900/15"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tone.soft}`}>
            <ToolIcon name={category.icon} className="h-5 w-5" />
          </span>
          <div>
            <p className="font-bold text-slate-900">{category.label}</p>
            <p className="text-xs text-slate-500">{tiles.length} tools</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onClose(true)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <ToolTileGrid tiles={tiles} activeHref={pathname} onNavigate={() => onClose(false)} />

      <Link
        href={category.hubHref}
        onClick={() => onClose(false)}
        className={`mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-slate-100 ${tone.text}`}
      >
        See all {category.label}
        <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </div>,
    document.body,
  );
}
