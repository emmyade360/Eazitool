'use client';

import { useEffect, useRef, useState } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import type { PageEntry } from '../model/types';
import { useEditor } from './EditorContext';

const THUMB_WIDTH = 112;

/** Small rendered previews, cached per original page. */
const thumbCache = new WeakMap<object, Map<number, string>>();

function cacheFor(pdf: object) {
  let cache = thumbCache.get(pdf);
  if (!cache) {
    cache = new Map();
    thumbCache.set(pdf, cache);
  }
  return cache;
}

function Thumb({ entry, index, active, onPick, root }: {
  entry: PageEntry;
  index: number;
  active: boolean;
  onPick: () => void;
  root: React.RefObject<HTMLElement | null>;
}) {
  const { opened, dispatch } = useEditor();
  const ref = useRef<HTMLButtonElement>(null);
  const [url, setUrl] = useState<string | null>(
    entry.source === null ? null : cacheFor(opened.pdf).get(entry.source) ?? null,
  );
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (entry.source === null || url) return;
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    const observer = new IntersectionObserver(
      async ([hit]) => {
        if (!hit.isIntersecting) return;
        observer.disconnect();
        const page = await opened.pdf.getPage(entry.source! + 1);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: (THUMB_WIDTH * 2) / base.width });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        try {
          await page.render({ canvas, viewport }).promise;
        } catch {
          return;
        }
        const data = canvas.toDataURL('image/jpeg', 0.7);
        cacheFor(opened.pdf).set(entry.source!, data);
        if (!cancelled) setUrl(data);
      },
      { root: root.current, rootMargin: '400px 0px' },
    );
    observer.observe(el);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [entry.source, url, opened.pdf, root]);

  const aspect = entry.height / entry.width;
  const turned = entry.rotation % 180 !== 0;
  const boxH = THUMB_WIDTH * (turned ? 1 / aspect : aspect);

  return (
    <li>
      <button
        ref={ref}
        type="button"
        draggable
        onDragStart={(event) => {
          event.dataTransfer.setData('text/x-page-id', entry.id);
          event.dataTransfer.effectAllowed = 'move';
        }}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes('text/x-page-id')) return;
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          const id = event.dataTransfer.getData('text/x-page-id');
          if (id && id !== entry.id) dispatch({ type: 'page/move', pageId: id, to: index });
        }}
        onClick={onPick}
        aria-current={active ? 'page' : undefined}
        aria-label={`Go to page ${index + 1}`}
        className={`group flex w-full flex-col items-center gap-1.5 rounded-xl p-2 transition-colors ${
          active ? 'bg-blue-50' : 'hover:bg-slate-100'
        } ${dragOver ? 'outline-2 outline-dashed outline-blue-500' : ''}`}
      >
        <span
          className={`relative flex items-center justify-center overflow-hidden bg-white shadow-sm ring-1 ${active ? 'ring-2 ring-blue-500' : 'ring-slate-200'}`}
          style={{ width: THUMB_WIDTH, height: boxH }}
        >
          {entry.source === null ? null : url ? (
            // eslint-disable-next-line @next/next/no-img-element -- in-memory preview
            <img
              src={url}
              alt=""
              draggable={false}
              className="max-w-none"
              style={{
                width: turned ? boxH : THUMB_WIDTH,
                height: turned ? THUMB_WIDTH : boxH,
                transform: `rotate(${entry.rotation}deg)`,
              }}
            />
          ) : (
            <Skeleton className="absolute inset-0 rounded-none" />
          )}
        </span>
        <span className={`text-xs font-semibold ${active ? 'text-blue-700' : 'text-slate-500'}`}>{index + 1}</span>
      </button>
    </li>
  );
}

export function Thumbnails({ current, onPick }: { current: number; onPick: (index: number) => void }) {
  const { doc } = useEditor();
  const root = useRef<HTMLElement>(null);
  return (
    <nav
      ref={root}
      aria-label="Pages"
      className="hidden w-40 shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-2 md:block"
    >
      <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        Pages · drag to reorder
      </p>
      <ol className="space-y-1">
        {doc.pages.map((entry, index) => (
          <Thumb
            key={entry.id}
            entry={entry}
            index={index}
            active={index === current}
            onPick={() => onPick(index)}
            root={root}
          />
        ))}
      </ol>
    </nav>
  );
}
