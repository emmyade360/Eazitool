'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { Check, Download } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { formatBytes } from '@/lib/format';
import { submitReview } from '@/lib/reviews';
import { UserFixableError, errorMessage, reportProblem } from '@/lib/report-problem';
import { trackDownload } from '@/lib/track';

const ReviewModal = dynamic(() => import('./ReviewModal').then((m) => m.ReviewModal), { ssr: false });

/** A finished file: bytes made in the browser, or an address that already holds them. */
export type DownloadFile = { blob: Blob; name: string } | { url: string; name: string };

export interface DownloadRequest {
  /** The tool's registry id: names the rating and the download count. */
  tool: string;
  /** Called when the user starts the browser download. */
  onDownload?: () => void;
  prepare: () => Promise<DownloadFile> | DownloadFile;
}

interface DownloadApi {
  /**
   * Shows the loader while `prepare` runs (at least a few seconds), then a
   * green tick and the download link. Rating is asked for only after the
   * person taps that link. Resolves with the file once it's ready; rejects,
   * closing the loader, if `prepare` fails, so the tool shows its own error.
   */
  download: (request: DownloadRequest) => Promise<DownloadFile>;
}

const DownloadContext = createContext<DownloadApi | null>(null);

export function useDownload(): DownloadApi {
  const api = useContext(DownloadContext);
  if (!api) throw new Error('useDownload must be used inside <DownloadProvider>.');
  return api;
}

/** How long the loader shows at the least: 3 to 5 seconds, so it reads as a step rather than a flicker. */
function loaderTime(): number {
  return Math.round(3000 + Math.random() * 2000);
}

type State =
  | { phase: 'idle' }
  | { phase: 'preparing'; tool: string; minMs: number }
  | { phase: 'ready'; tool: string; name: string; href: string; size: number | null; onDownload?: () => void }
  | { phase: 'done'; tool: string; name: string };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function DownloadProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ phase: 'idle' });
  const [reviewTool, setReviewTool] = useState<string | null>(null);
  /** Object URLs this provider made, revoked once their dialog is gone. */
  const ownUrl = useRef<string | null>(null);
  const run = useRef(0);

  const releaseUrl = useCallback(() => {
    const url = ownUrl.current;
    ownUrl.current = null;
    // Late: revoking straight after the click can cancel the download.
    if (url) setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }, []);

  useEffect(() => () => {
    run.current++;
    releaseUrl();
  }, [releaseUrl]);

  const download = useCallback(
    async ({ tool, prepare, onDownload }: DownloadRequest) => {
      const id = ++run.current;
      releaseUrl();
      const minMs = loaderTime();
      setState({ phase: 'preparing', tool, minMs });
      try {
        const [file] = await Promise.all([Promise.resolve().then(prepare), wait(minMs)]);
        if (id === run.current) {
          const href = 'blob' in file ? URL.createObjectURL(file.blob) : file.url;
          if ('blob' in file) ownUrl.current = href;
          setState({ phase: 'ready', tool, onDownload, name: file.name, href, size: 'blob' in file ? file.blob.size : null });
        }
        return file;
      } catch (error) {
        if (id === run.current) setState({ phase: 'idle' });
        // The admin's Problems page lists exports that broke, by tool.
        if (!(error instanceof UserFixableError)) reportProblem({ source: 'export', tool, where: 'download', message: errorMessage(error) });
        throw error;
      }
    },
    [releaseUrl],
  );

  const close = useCallback(() => {
    run.current++;
    setState({ phase: 'idle' });
    releaseUrl();
  }, [releaseUrl]);

  // After the tap on Download: a moment to see it started, then the rating.
  useEffect(() => {
    if (state.phase !== 'done') return;
    const timer = setTimeout(() => {
      setReviewTool(state.tool);
      close();
    }, 1600);
    return () => clearTimeout(timer);
  }, [state, close]);

  const closeReview = useCallback(() => setReviewTool(null), []);
  const sendReview = useCallback(async (review: { rating: number; comment: string; documentType: string }) => {
    await submitReview({ document_type: review.documentType, rating: review.rating, comment: review.comment || undefined });
    setReviewTool(null);
  }, []);

  const api = useMemo(() => ({ download }), [download]);

  return (
    <DownloadContext.Provider value={api}>
      {children}
      <Dialog
        open={state.phase !== 'idle'}
        onClose={close}
        title={state.phase === 'preparing' ? 'Getting your document ready' : 'Your document is ready'}
        hideTitle
        className="max-w-sm"
      >
        {state.phase === 'preparing' && <Preparing minMs={state.minMs} />}
        {state.phase === 'ready' && (
          <Ready
            name={state.name}
            href={state.href}
            size={state.size}
            onDownload={() => {
              state.onDownload?.();
              trackDownload(state.tool);
              setState({ phase: 'done', tool: state.tool, name: state.name });
            }}
            onClose={close}
          />
        )}
        {state.phase === 'done' && <Started name={state.name} />}
      </Dialog>
      {reviewTool && <ReviewModal isOpen onClose={closeReview} onSubmit={sendReview} documentType={reviewTool} />}
    </DownloadContext.Provider>
  );
}

function Preparing({ minMs }: { minMs: number }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center px-6 py-9 text-center">
      <span className="relative flex h-20 w-20 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" aria-hidden />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/eazitool-mark.svg" alt="" width="40" height="40" className="ez-preparing-mark" />
      </span>
      <p className="mt-6 text-lg font-bold text-slate-900">We’re getting your document ready…</p>
      <p className="mt-1 text-sm text-slate-500">The download link will appear here.</p>
      <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden>
        <div className="ez-fill h-full rounded-full bg-blue-600" style={{ animationDuration: `${minMs}ms` }} />
      </div>
    </div>
  );
}

function Ready({ name, href, size, onDownload, onClose }: { name: string; href: string; size: number | null; onDownload: () => void; onClose: () => void }) {
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => { link.current?.focus(); }, []);
  return (
    <div className="flex flex-col items-center px-6 py-8 text-center">
      <span className="animate-pop flex h-20 w-20 items-center justify-center rounded-full bg-green-500 text-white shadow-lg shadow-green-200">
        <Check className="ez-ready-check h-10 w-10" strokeWidth={3} aria-hidden />
      </span>
      <h2 className="mt-5 text-lg font-bold text-slate-900">Your document is ready</h2>
      <p className="mt-1 max-w-full break-all text-sm text-slate-500">
        {name}
        {size !== null && <> · {formatBytes(size)}</>}
      </p>
      <a
        ref={link}
        href={href}
        download={name}
        onClick={onDownload}
        className="ez-download-action animate-rise mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-green-600 px-5 py-3.5 text-base font-bold text-white shadow-sm transition-colors hover:bg-green-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
      >
        <Download className="h-5 w-5" aria-hidden /> Download
      </a>
      <button type="button" onClick={onClose} className="mt-3 text-sm font-semibold text-slate-500 hover:text-slate-800">
        Close
      </button>
    </div>
  );
}

function Started({ name }: { name: string }) {
  return (
    <div role="status" className="flex flex-col items-center px-6 py-10 text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-green-50 text-green-600">
        <Check className="ez-ready-check h-10 w-10" strokeWidth={3} aria-hidden />
      </span>
      <p className="mt-5 text-lg font-bold text-slate-900">Download started</p>
      <p className="mt-1 max-w-full break-all text-sm text-slate-500">Look for {name} in your Downloads.</p>
    </div>
  );
}
