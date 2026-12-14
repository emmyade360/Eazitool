'use client';

import { memo, useEffect, useRef, useState, type RefObject } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  FilePlus2,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import { clientToLocal } from '../logic/geometry';
import { loadPdfJs } from '@/lib/pdf/pdfjs-browser';
import { readFormWidgets, readTextRuns, type FieldWidget } from '../logic/pdfjs';
import type { TextRun } from '../logic/text-runs';
import { BASELINE_FACTOR, type PageEntry, type TextObject } from '../model/types';
import { useEditor } from './EditorContext';
import { FieldLayer } from './FieldLayer';
import { ObjectLayer } from './ObjectLayer';
import { caretIndexAt, sampleBackground, sampleInk, stretchToFit } from './measure';

/** Canvas pixels are capped so a zoomed A3 page can't exhaust phone memory. */
const MAX_CANVAS_PIXELS = 16_000_000;

/** True while the element is on screen or within a screen of it. */
function useNearViewport(ref: RefObject<HTMLElement | null>, root: RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      root: root.current,
      rootMargin: '900px 0px',
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, root]);
  return near;
}

type Draft =
  | { kind: 'ink'; points: Array<[number, number]> }
  | { kind: 'rect'; x0: number; y0: number; x1: number; y1: number };

function PageViewInner({
  entry,
  index,
  total,
  scrollRoot,
}: {
  entry: PageEntry;
  index: number;
  total: number;
  scrollRoot: RefObject<HTMLElement | null>;
}) {
  const api = useEditor();
  const { opened, zoom: z, tool, dispatch, style, newId, select, setEditingId, doc, reportForm } = api;
  const slotRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const near = useNearViewport(slotRef, scrollRoot);
  const [rendered, setRendered] = useState<string | null>(null);
  const [runs, setRuns] = useState<TextRun[] | null>(null);
  const [widgets, setWidgets] = useState<FieldWidget[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const draftRef = useRef<Draft | null>(null);
  const lastTap = useRef<{ t: number; cx: number; cy: number } | null>(null);
  const tapHandled = useRef(0);

  const w = entry.width * z;
  const h = entry.height * z;
  const turned = entry.rotation % 180 !== 0;
  const slotW = turned ? h : w;
  const slotH = turned ? w : h;
  const renderKey = `${entry.source}:${z}`;

  // Draw the original page when it comes near the viewport (and on zoom).
  useEffect(() => {
    if (!near || entry.source === null) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    (async () => {
      const page = await opened.pdf.getPage(entry.source! + 1);
      if (cancelled) return;
      const pdfjs = await loadPdfJs();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      let scale = z * dpr;
      const base = page.getViewport({ scale: 1 });
      if (base.width * base.height * scale * scale > MAX_CANVAS_PIXELS) {
        scale = Math.sqrt(MAX_CANVAS_PIXELS / (base.width * base.height));
      }
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      if (!canvas || cancelled) return;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      task = page.render({
        canvas,
        viewport,
        // Form fields are drawn as live inputs on top instead.
        annotationMode: pdfjs.AnnotationMode.ENABLE_FORMS,
      });
      try {
        await task.promise;
        if (!cancelled) setRendered(renderKey);
      } catch {
        // Cancelled by a newer zoom level or scrolling away.
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [near, entry.source, z, opened.pdf, renderKey]);

  // Fillable fields, read once per page.
  useEffect(() => {
    if (!near || entry.source === null) return;
    let cancelled = false;
    opened.pdf
      .getPage(entry.source + 1)
      .then(readFormWidgets)
      .then((list) => {
        if (cancelled) return;
        setWidgets(list);
        if (list.length > 0) reportForm();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [near, entry.source, opened, reportForm]);

  // Existing text lines: outlined by the Edit-text tool, and found under a
  // double-click with any tool so text can be corrected where it is.
  const wantRuns = near && entry.source !== null && runs === null;
  useEffect(() => {
    if (!wantRuns) return;
    let cancelled = false;
    opened.pdf
      .getPage(entry.source! + 1)
      .then(readTextRuns)
      .then((list) => !cancelled && setRuns(list))
      .catch(() => !cancelled && setRuns([]));
    return () => {
      cancelled = true;
    };
  }, [wantRuns, entry.source, opened.pdf]);

  const pointFrom = (event: React.PointerEvent): [number, number] => {
    const rect = slotRef.current!.getBoundingClientRect();
    const [x, y] = clientToLocal(event.clientX, event.clientY, rect, entry.rotation, w, h);
    return [Math.max(0, Math.min(entry.width, x / z)), Math.max(0, Math.min(entry.height, y / z))];
  };

  function addText(x: number, y: number, text: string, size = style.size) {
    const id = newId('text');
    const object: TextObject = {
      id,
      pageId: entry.id,
      type: 'text',
      x,
      y,
      text,
      size,
      font: style.font,
      bold: style.bold,
      italic: style.italic,
      color: style.color,
    };
    dispatch({ type: 'object/add', object });
    select(id);
    return id;
  }

  function onSurfacePointerDown(event: React.PointerEvent) {
    if (event.button !== 0) return;
    const [x, y] = pointFrom(event);
    if (tool === 'select' || tool === 'edit-text') {
      // Phones don't always send dblclick for a double-tap, so detect it here.
      if (event.pointerType === 'touch') {
        const last = lastTap.current;
        const now = performance.now();
        if (last && now - last.t < 350 && Math.hypot(event.clientX - last.cx, event.clientY - last.cy) < 24) {
          lastTap.current = null;
          tapHandled.current = now;
          event.preventDefault();
          startEditingAt(x, y);
          return;
        }
        lastTap.current = { t: now, cx: event.clientX, cy: event.clientY };
      }
      select(null);
      return;
    }
    if (tool === 'text') {
      event.preventDefault();
      const id = addText(x, y - style.size * 0.6, '');
      setEditingId(id);
      return;
    }
    if (tool === 'check' || tool === 'cross') {
      const size = 18;
      addText(x - size * 0.35, y - size * 0.6, tool === 'check' ? '✓' : '✗', size);
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const next: Draft = tool === 'draw' ? { kind: 'ink', points: [[x, y]] } : { kind: 'rect', x0: x, y0: y, x1: x, y1: y };
    draftRef.current = next;
    setDraft(next);
  }

  function onSurfacePointerMove(event: React.PointerEvent) {
    const current = draftRef.current;
    if (!current) return;
    const [x, y] = pointFrom(event);
    let next: Draft;
    if (current.kind === 'ink') {
      const [lx, ly] = current.points[current.points.length - 1];
      if (Math.hypot(x - lx, y - ly) < 0.75) return;
      next = { kind: 'ink', points: [...current.points, [x, y]] };
    } else {
      next = { ...current, x1: x, y1: y };
    }
    draftRef.current = next;
    setDraft(next);
  }

  function onSurfacePointerUp() {
    const current = draftRef.current;
    draftRef.current = null;
    setDraft(null);
    if (!current) return;
    const id = newId(current.kind);
    if (current.kind === 'ink') {
      dispatch({
        type: 'object/add',
        object: { id, pageId: entry.id, type: 'ink', points: current.points, color: style.color, width: style.inkWidth },
      });
      return;
    }
    let x = Math.min(current.x0, current.x1);
    let y = Math.min(current.y0, current.y1);
    let rw = Math.abs(current.x1 - current.x0);
    let rh = Math.abs(current.y1 - current.y0);
    // A click without a drag still makes a usable box.
    if (rw < 4 && rh < 4) {
      rw = tool === 'highlight' ? 120 : 100;
      rh = tool === 'highlight' ? 16 : 40;
      x = Math.min(x, entry.width - rw);
      y = Math.min(y - rh / 2, entry.height - rh);
    }
    const kind = tool === 'highlight' ? 'highlight' : tool === 'whiteout' ? 'whiteout' : 'shape';
    dispatch({
      type: 'object/add',
      object: {
        id,
        pageId: entry.id,
        type: 'rect',
        kind,
        x,
        y,
        w: rw,
        h: rh,
        fill: kind === 'highlight' ? style.highlight : kind === 'whiteout' ? '#ffffff' : null,
        stroke: kind === 'shape' ? style.shapeColor : null,
        strokeWidth: kind === 'shape' ? 2 : 0,
        opacity: kind === 'highlight' ? 0.45 : 1,
      },
    });
    select(id);
  }

  /** The original text line under a point, if it hasn't been replaced yet. */
  function runAt(x: number, y: number): TextRun | null {
    if (!runs) return null;
    const pad = 2;
    let best: TextRun | null = null;
    for (const run of runs) {
      if (replaced.has(run.key)) continue;
      if (x < run.x - pad || x > run.x + run.w + pad || y < run.top - pad || y > run.top + run.h + pad) continue;
      // Overlapping boxes (tight leading): the one whose middle is nearest wins.
      if (!best || Math.abs(y - (run.top + run.h / 2)) < Math.abs(y - (best.top + best.h / 2))) best = run;
    }
    return best;
  }

  /**
   * Double-click (or double-tap) on a page: on existing text, turn that line
   * into an edit box with the cursor where the user pointed; on an empty spot,
   * start typing new text there.
   */
  function startEditingAt(x: number, y: number) {
    const run = runAt(x, y);
    if (run) {
      editRun(run, x);
      return;
    }
    if (tool !== 'select') return;
    const id = addText(x, y - style.size * 0.6, '');
    setEditingId(id);
  }

  function onSurfaceDoubleClick(event: React.MouseEvent) {
    if (tool !== 'select' && tool !== 'edit-text') return;
    if (performance.now() - tapHandled.current < 600) return;
    // Only the page itself: not form fields or items placed on it.
    const target = event.target as HTMLElement;
    if (target.closest('[data-object], input, textarea, select, button:not([data-run])')) return;
    const rect = slotRef.current!.getBoundingClientRect();
    const [lx, ly] = clientToLocal(event.clientX, event.clientY, rect, entry.rotation, w, h);
    startEditingAt(lx / z, ly / z);
  }

  function editRun(run: TextRun, atX?: number) {
    const canvas = canvasRef.current;
    const pxPerPt = canvas && rendered ? canvas.width / entry.width : 0;
    const coverBox = { x: run.x - 1, y: run.top - 1, w: run.w + 2, h: run.h + 2 };
    const size = Math.round(run.size * 10) / 10;
    const scaleX = stretchToFit(run.text, run.w, run.family, size, run.bold, run.italic);
    const caret = atX === undefined ? undefined : caretIndexAt(run.text, atX - run.x, run.family, size, run.bold, run.italic, scaleX);
    const id = newId('text');
    dispatch({
      type: 'object/add',
      object: {
        id,
        pageId: entry.id,
        type: 'text',
        x: run.x,
        y: run.baseline - run.size * BASELINE_FACTOR[run.family],
        text: run.text,
        size,
        scaleX,
        font: run.family,
        bold: run.bold,
        italic: run.italic,
        color: pxPerPt ? sampleInk(canvas, pxPerPt, { x: run.x, y: run.top, w: run.w, h: run.h }) : '#000000',
        cover: { ...coverBox, color: pxPerPt ? sampleBackground(canvas, pxPerPt, coverBox) : '#ffffff' },
        sourceKey: run.key,
      },
    });
    select(id);
    setEditingId(id, caret);
  }

  const replaced = new Set(doc.objects.flatMap((o) => (o.type === 'text' && o.sourceKey ? [o.sourceKey] : [])));
  const drawing = tool === 'draw' || tool === 'highlight' || tool === 'whiteout' || tool === 'rect';
  const cursor =
    tool === 'text' ? 'text' : tool === 'select' || tool === 'edit-text' ? 'default' : 'crosshair';
  const pageLabel = `Page ${index + 1}`;

  return (
    <section
      data-page-id={entry.id}
      data-page-index={index}
      aria-label={pageLabel}
      className="mx-auto mb-6"
      style={{ width: slotW, maxWidth: 'none' }}
    >
      <PageActions entry={entry} index={index} total={total} />
      <div
        ref={slotRef}
        className="relative bg-white shadow-md ring-1 ring-slate-900/10"
        style={{ width: slotW, height: slotH }}
      >
        <div
          className="absolute left-1/2 top-1/2 touch-none select-none"
          style={{
            width: w,
            height: h,
            transform: `translate(-50%, -50%) rotate(${entry.rotation}deg)`,
            cursor,
            touchAction: drawing || tool === 'text' ? 'none' : 'pan-x pan-y pinch-zoom',
          }}
          onPointerDown={onSurfacePointerDown}
          onPointerMove={onSurfacePointerMove}
          onPointerUp={onSurfacePointerUp}
          onPointerCancel={onSurfacePointerUp}
          onDoubleClick={onSurfaceDoubleClick}
          data-page-surface
        >
          {entry.source !== null && (
            <>
              {near && (
                <canvas
                  ref={canvasRef}
                  aria-hidden
                  className="absolute inset-0"
                  style={{ width: w, height: h, visibility: rendered === renderKey ? 'visible' : 'hidden' }}
                />
              )}
              {rendered !== renderKey && <Skeleton className="absolute inset-0 rounded-none" />}
            </>
          )}

          {widgets.length > 0 && <FieldLayer widgets={widgets} interactive={!drawing} />}

          <ObjectLayer pageId={entry.id} rotation={entry.rotation} width={w} height={h} interactive={tool !== 'draw'} />

          {tool === 'edit-text' && runs && (
            <div className="pointer-events-none absolute inset-0 z-30">
              {runs
                .filter((run) => !replaced.has(run.key))
                .map((run) => (
                  <button
                    key={run.key}
                    type="button"
                    data-run
                    title="Click to edit this text"
                    aria-label={`Edit text: ${run.text}`}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      // The cursor goes where the line was clicked (keyboard: at the end).
                      if (event.detail === 0) return editRun(run, run.x + run.w);
                      const rect = slotRef.current!.getBoundingClientRect();
                      const [lx] = clientToLocal(event.clientX, event.clientY, rect, entry.rotation, w, h);
                      editRun(run, lx / z);
                    }}
                    className="pointer-events-auto absolute rounded-sm outline outline-1 outline-blue-400/40 transition-colors hover:bg-blue-400/15 hover:outline-blue-500 focus-visible:bg-blue-400/20 focus-visible:outline-2 focus-visible:outline-blue-600"
                    style={{ left: run.x * z, top: run.top * z, width: run.w * z, height: run.h * z }}
                  />
                ))}
            </div>
          )}

          {draft && (
            <svg className="pointer-events-none absolute inset-0 z-40" width={w} height={h}>
              {draft.kind === 'ink' ? (
                <polyline
                  points={draft.points.map(([x, y]) => `${x * z},${y * z}`).join(' ')}
                  fill="none"
                  stroke={style.color}
                  strokeWidth={style.inkWidth * z}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : (
                <rect
                  x={Math.min(draft.x0, draft.x1) * z}
                  y={Math.min(draft.y0, draft.y1) * z}
                  width={Math.abs(draft.x1 - draft.x0) * z}
                  height={Math.abs(draft.y1 - draft.y0) * z}
                  fill={tool === 'highlight' ? style.highlight : tool === 'whiteout' ? '#ffffff' : 'none'}
                  fillOpacity={tool === 'highlight' ? 0.45 : 1}
                  stroke={tool === 'rect' ? style.shapeColor : '#3b82f6'}
                  strokeDasharray={tool === 'rect' ? undefined : '4 3'}
                  strokeWidth={tool === 'rect' ? 2 * z : 1}
                />
              )}
            </svg>
          )}
        </div>
      </div>
    </section>
  );
}

function PageActions({ entry, index, total }: { entry: PageEntry; index: number; total: number }) {
  const { dispatch, newId } = useEditor();
  const button =
    'flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white hover:text-slate-900 disabled:pointer-events-none disabled:opacity-30';
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <span className="text-xs font-semibold text-slate-500">
        Page {index + 1} <span className="font-normal text-slate-400">of {total}</span>
        {entry.source === null && <span className="ml-1.5 rounded bg-slate-200 px-1.5 py-0.5 text-[10px]">blank</span>}
      </span>
      <div className="flex items-center" role="toolbar" aria-label={`Page ${index + 1} actions`}>
        <button type="button" className={button} title="Rotate left" aria-label={`Rotate page ${index + 1} left`} onClick={() => dispatch({ type: 'page/rotate', pageId: entry.id, delta: -90 })}>
          <RotateCcw className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" className={button} title="Rotate right" aria-label={`Rotate page ${index + 1} right`} onClick={() => dispatch({ type: 'page/rotate', pageId: entry.id, delta: 90 })}>
          <RotateCw className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" className={button} title="Move up" aria-label={`Move page ${index + 1} up`} disabled={index === 0} onClick={() => dispatch({ type: 'page/move', pageId: entry.id, to: index - 1 })}>
          <ArrowUp className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" className={button} title="Move down" aria-label={`Move page ${index + 1} down`} disabled={index === total - 1} onClick={() => dispatch({ type: 'page/move', pageId: entry.id, to: index + 1 })}>
          <ArrowDown className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" className={button} title="Duplicate page" aria-label={`Duplicate page ${index + 1}`} onClick={() => dispatch({ type: 'page/duplicate', pageId: entry.id, id: newId('page'), idFor: () => newId('obj') })}>
          <Copy className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" className={button} title="Insert blank page after" aria-label={`Insert blank page after page ${index + 1}`} onClick={() => dispatch({ type: 'page/insert-blank', afterPageId: entry.id, id: newId('page') })}>
          <FilePlus2 className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" className={`${button} hover:text-red-600`} title="Delete page" aria-label={`Delete page ${index + 1}`} disabled={total <= 1} onClick={() => dispatch({ type: 'page/remove', pageId: entry.id })}>
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export const PageView = memo(PageViewInner);
