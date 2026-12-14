'use client';

import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { AssemblyLoader } from '@/components/ui/AssemblyLoader';
import { getPdfDocument } from '@/lib/pdf/pdfjs-browser';
import { cn } from '@/lib/utils';

/**
 * The CV exactly as it will download: the real PDF from /api/cv/preview (the
 * same generator as the download), drawn with pdf.js. `pages="first"` is for
 * design thumbnails; `lazy` waits until the card scrolls into view, so a page
 * of 12 designs only draws what's on screen.
 */

const cache = new Map<string, Promise<ArrayBuffer>>();
const MAX_CACHED = 60;

function fingerprint(text: string): string {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(31, hash) + text.charCodeAt(i)) | 0;
  return `${text.length}:${hash >>> 0}`;
}

function loadPdf(content: string, templateId: string, passportPhoto?: string): Promise<ArrayBuffer> {
  const key = `${templateId}|${fingerprint(content)}|${passportPhoto ? fingerprint(passportPhoto) : ''}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = fetch('/api/cv/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, templateId, passportPhoto }),
    }).then(async (res) => {
      if (!res.ok) throw new Error(`Preview failed (${res.status})`);
      return res.arrayBuffer();
    });
    pending.catch(() => cache.delete(key));
    cache.set(key, pending);
    if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
  }
  return pending;
}

export function CvPdfPreview({
  content,
  templateId,
  passportPhoto,
  pages = 'all',
  lazy = false,
  label,
  className,
}: {
  content: string;
  templateId: string;
  passportPhoto?: string;
  pages?: 'first' | 'all';
  lazy?: boolean;
  /** What a screen reader hears, e.g. "Your CV in Quiet White". */
  label: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(!lazy);
  const [attempt, setAttempt] = useState(0);
  // Which request finished, and how: anything else on screen is still loading.
  const requestKey = `${templateId}|${pages}|${attempt}|${fingerprint(content)}|${passportPhoto ? fingerprint(passportPhoto) : ''}`;
  const [finished, setFinished] = useState<{ key: string; ok: boolean } | null>(null);
  const state = finished?.key === requestKey ? (finished.ok ? 'ready' : 'failed') : 'loading';

  useEffect(() => {
    if (visible || !box.current) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), { rootMargin: '200px' });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible || !content.trim()) return;
    let cancelled = false;
    const host = box.current!;
    (async () => {
      try {
        const bytes = await loadPdf(content, templateId, passportPhoto);
        if (cancelled) return;
        const task = await getPdfDocument({ data: new Uint8Array(bytes.slice(0)) });
        const doc = await task.promise;
        const count = pages === 'first' ? 1 : doc.numPages;
        const canvases: HTMLCanvasElement[] = [];
        const cssWidth = host.clientWidth || 300;
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        for (let n = 1; n <= count; n++) {
          const page = await doc.getPage(n);
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: (cssWidth / base.width) * ratio });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(viewport.width);
          canvas.height = Math.round(viewport.height);
          canvas.className = 'block h-auto w-full rounded-sm bg-white shadow-sm ring-1 ring-slate-200';
          await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise;
          canvases.push(canvas);
        }
        await task.destroy();
        if (cancelled) return;
        const pagesHost = host.querySelector('[data-pages]')!;
        pagesHost.replaceChildren(...canvases);
        setFinished({ key: requestKey, ok: true });
      } catch {
        if (!cancelled) setFinished({ key: requestKey, ok: false });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, content, templateId, passportPhoto, pages, requestKey]);

  return (
    <div ref={box} role="img" aria-label={label} className={cn('relative', className)}>
      <div data-pages className={cn('space-y-4', state !== 'ready' && 'hidden')} />
      {state !== 'ready' && (
        <div className="flex aspect-[1/1.414] w-full items-center justify-center rounded-sm bg-white ring-1 ring-slate-200">
          {state === 'loading' ? (
            <AssemblyLoader tone="brand" className="h-10 w-10" />
          ) : (
            <button
              type="button"
              onClick={() => setAttempt((a) => a + 1)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="h-4 w-4" aria-hidden /> Show preview
            </button>
          )}
        </div>
      )}
    </div>
  );
}
