'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { Maximize2, Minimize2, Scaling, type LucideIcon } from 'lucide-react';
import { ErrorBanner } from '@/components/tool-ui/ToolStatus';
import { useDownloadResult } from '@/lib/hooks/use-download-result';
import { useReviewPrompt } from '@/lib/hooks/use-review-prompt';
import { ImageDrop, PreviewPanel, usePickedImage, type ImageResult } from './parts';
import { ResizePanel } from './resizer/ResizePanel';
import { EnlargePanel } from './resizer/EnlargePanel';
import { CompressPanel } from './resizer/CompressPanel';

const ReviewModal = dynamic(() => import('@/components/ReviewModal'), { ssr: false });

export type ResizerMode = 'resize' | 'enlarge' | 'compress';

const MODES: { id: ResizerMode; label: string; extra?: string; icon: LucideIcon; blurb: string }[] = [
  { id: 'resize', label: 'Resize', icon: Scaling, blurb: 'Change the width and height in pixels.' },
  { id: 'enlarge', label: 'Enlarge', icon: Maximize2, blurb: 'Make a small image 2×, 3× or 4× bigger.' },
  // "to KB" is hidden on phones so the tab fits on one line.
  { id: 'compress', label: 'Compress', extra: ' to KB', icon: Minimize2, blurb: 'Shrink the file to an exact size like 50 KB.' },
];

export function isResizerMode(value: string | null): value is ResizerMode {
  return MODES.some((m) => m.id === value);
}

/**
 * Resize, enlarge and compress-to-KB in one tool. The mode lives in `?mode=`
 * so the old Image Enlarger and Image Compressor links open the right tab.
 */
export function ImageResizer() {
  const params = useSearchParams();
  const requested = params.get('mode');
  const [mode, setModeState] = useState<ResizerMode>(isResizerMode(requested) ? requested : 'resize');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImageResult | null>(null);
  const download = useDownloadResult();
  const { promptReview, reviewModalProps } = useReviewPrompt();
  const { picked, pick, clear } = usePickedImage();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function resetResult() {
    setResult(null);
    download.clear();
  }

  function setMode(next: ResizerMode) {
    if (busy || next === mode) return;
    setModeState(next);
    setError('');
    resetResult();
    const url = new URL(window.location.href);
    if (next === 'resize') url.searchParams.delete('mode');
    else url.searchParams.set('mode', next);
    window.history.replaceState(window.history.state, '', url);
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const nextIndex = (index + delta + MODES.length) % MODES.length;
    setMode(MODES[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  function onResult(next: ImageResult) {
    download.setResultFromBlob(next.blob, next.name);
    setResult(next);
  }

  const panelProps = picked ? { picked, busy, setBusy, onResult, onError: setError } : null;
  const active = MODES.find((m) => m.id === mode)!;

  return (
    <>
      <div role="tablist" aria-label="What do you want to do?" className="mb-5 grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
        {MODES.map((m, index) => {
          const selected = m.id === mode;
          const Icon = m.icon;
          return (
            <button
              key={m.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`resizer-tab-${m.id}`}
              aria-selected={selected}
              aria-controls="resizer-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => setMode(m.id)}
              onKeyDown={(event) => onTabKey(event, index)}
              className={`flex flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-sm font-semibold transition-colors sm:flex-row sm:justify-center sm:gap-2 ${
                selected ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden />
              <span>
                {m.label}
                {m.extra && <span className="sr-only sm:not-sr-only">{m.extra}</span>}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div id="resizer-panel" role="tabpanel" aria-labelledby={`resizer-tab-${mode}`} className="space-y-4">
          <p className="text-sm text-slate-600">{active.blurb}</p>
          <ImageDrop
            picked={picked}
            onPick={(file) => {
              pick(file);
              resetResult();
            }}
            onError={setError}
          />
          <ErrorBanner message={error} onDismiss={() => setError('')} />
          {panelProps &&
            (mode === 'resize' ? (
              <ResizePanel key={picked!.id} {...panelProps} />
            ) : mode === 'enlarge' ? (
              <EnlargePanel key={picked!.id} {...panelProps} />
            ) : (
              <CompressPanel key={picked!.id} {...panelProps} />
            ))}
        </div>

        <PreviewPanel
          picked={picked}
          result={result}
          resultUrl={download.result?.url ?? null}
          onDownload={() => promptReview(`image-resizer-${mode}`)}
          onReset={() => {
            clear();
            resetResult();
          }}
        />
      </div>
      <ReviewModal {...reviewModalProps} />
    </>
  );
}
