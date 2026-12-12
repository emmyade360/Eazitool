'use client';

import { Suspense, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
const ReviewModal = dynamic(() => import('@/components/ReviewModal'), { ssr: false });
import { submitReview } from '@/lib/reviews';
import { filenameFromDisposition, saveBlob } from '@/lib/download';
import { ErrorBanner } from '@/components/tool-ui/ToolStatus';

const FORMATS = ['pdf', 'docx', 'txt'] as const;
type Format = typeof FORMATS[number];

const LABELS: Record<Format, string> = {
  pdf: 'PDF',
  docx: 'Word',
  txt: 'Text',
};

const ACCEPT_ALL = '.pdf,.docx,.txt';

/** The format of a picked file, so users can drop anything and just choose the target. */
function detectFormat(file: File): Format | null {
  const name = file.name.toLowerCase();
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (name.endsWith('.docx') || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
  if (file.type === 'text/plain' || name.endsWith('.txt')) return 'txt';
  return null;
}

/** What a file of each format is most often converted to. */
const DEFAULT_TARGET: Record<Format, Format> = { pdf: 'docx', docx: 'pdf', txt: 'pdf' };

const DEFAULT_MAX_UPLOAD_MB = 4;
const MAX_UPLOAD_MB = Number.parseFloat(process.env.NEXT_PUBLIC_DOCUMENT_CONVERTER_MAX_MB ?? '') || DEFAULT_MAX_UPLOAD_MB;
const MAX_UPLOAD_BYTES = Math.floor(MAX_UPLOAD_MB * 1024 * 1024);

const copy = {
  title: 'Document Converter',
  subtitle: 'Convert between PDF, Word and text in any direction.',
  from: 'From',
  to: 'To',
  upload: 'Upload your file',
  accepted: 'PDF, Word (.docx) and text (.txt) files are supported',
  change: 'Click to change',
  button: 'Convert file',
  loading: 'Converting...',
  preview: 'Selected conversion',
  done: 'Your converted document is downloading.',
  scanned:
    'This PDF is a scan (pictures of pages), so it has no text to edit. Each page was placed in the Word file as an image.',
  safeLimit: `Safe upload limit: ${MAX_UPLOAD_MB} MB per file.`,
  acceptedWithLimit: `PDF, Word (.docx) and text (.txt) files up to ${MAX_UPLOAD_MB} MB.`,
} as const;

function DocumentConverterInner() {
  const params = useSearchParams();
  const initialFrom = (params.get('from') ?? 'pdf') as Format;
  const initialTo = (params.get('to') ?? 'docx') as Format;
  const [from, setFrom] = useState<Format>(FORMATS.includes(initialFrom) ? initialFrom : 'pdf');
  const [to, setTo] = useState<Format>(FORMATS.includes(initialTo) ? initialTo : 'docx');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewDocType, setReviewDocType] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const isOversized = !!file && file.size > MAX_UPLOAD_BYTES;

  async function getErrorMessage(res: Response): Promise<string> {
    const contentType = res.headers.get('Content-Type') ?? '';

    if (contentType.includes('application/json')) {
      const payload = (await res.json()) as { error?: string };
      return payload.error ?? 'Conversion failed';
    }

    const raw = (await res.text()).trim();
    const lower = raw.toLowerCase();

    if (res.status === 413 || lower.includes('request entity too large') || lower.includes('payload too large')) {
      return `This file is too large for the current upload limit. Please use a file smaller than ${MAX_UPLOAD_MB} MB.`;
    }

    if (raw) {
      return raw.length > 180 ? `${raw.slice(0, 177)}...` : raw;
    }

    return `Conversion failed (${res.status})`;
  }

  async function convert() {
    if (!file) return;

    if (file.size > MAX_UPLOAD_BYTES) {
      setError(`This file is ${Math.ceil(file.size / (1024 * 1024))} MB. The current upload limit is ${MAX_UPLOAD_MB} MB.`);
      return;
    }

    setLoading(true);
    setError('');
    setDone(false);
    setScanned(false);

    try {
      const form = new FormData();
      form.append('file', file);
      form.append('from', from);
      form.append('to', to);

      const res = await fetch('/api/convert/document', { method: 'POST', body: form });
      if (!res.ok) {
        throw new Error(await getErrorMessage(res));
      }

      const blob = await res.blob();
      saveBlob(blob, filenameFromDisposition(res.headers.get('Content-Disposition'), `converted.${to}`));
      setScanned(res.headers.get('X-Conversion-Mode') === 'scanned');
      setDone(true);
      setReviewDocType(`document-${to}`);
      setShowReviewModal(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  async function handleReviewSubmit(review: { rating: number; comment: string; documentType: string }) {
    await submitReview({ document_type: review.documentType, rating: review.rating, comment: review.comment || undefined });
    setShowReviewModal(false);
  }

  return (
    <>
    <div className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8">
          <div className="mb-2 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600">
              <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-800">{copy.title}</h1>
              <p className="text-sm text-slate-500">{copy.subtitle}</p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-slate-700">{copy.from}</h2>
                  <div className="grid grid-cols-3 gap-2">
                    {FORMATS.map((format) => (
                      <button
                        key={format}
                        type="button"
                        aria-pressed={from === format}
                        onClick={() => {
                          setFrom(format);
                          if (format === to) setTo(DEFAULT_TARGET[format]);
                          // A file of another type no longer matches.
                          if (file && detectFormat(file) !== format) {
                            setFile(null);
                            if (inputRef.current) inputRef.current.value = '';
                          }
                        }}
                        className={`rounded-xl border py-2.5 text-sm font-bold transition-all ${
                          from === format
                            ? 'border-violet-600 bg-violet-600 text-white shadow-sm'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700'
                        }`}
                      >
                        {LABELS[format]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-slate-700">{copy.to}</h2>
                  <div className="grid grid-cols-3 gap-2">
                    {FORMATS.map((format) => (
                      <button
                        key={format}
                        type="button"
                        disabled={format === from}
                        aria-pressed={to === format}
                        onClick={() => setTo(format)}
                        className={`rounded-xl border py-2.5 text-sm font-bold transition-all ${
                          to === format
                            ? 'border-violet-600 bg-violet-600 text-white shadow-sm'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700'
                        } disabled:cursor-not-allowed disabled:opacity-40`}
                      >
                        {LABELS[format]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div
              className="cursor-pointer rounded-2xl border-2 border-dashed border-violet-200 bg-violet-50 p-10 text-center transition-colors hover:bg-violet-100"
              onClick={() => inputRef.current?.click()}
            >
              <input
                ref={inputRef}
                id="document-file-upload"
                name="document-file-upload"
                type="file"
                accept={ACCEPT_ALL}
                className="hidden"
                aria-label="Upload document"
                onChange={(event) => {
                  const nextFile = event.target.files?.[0];
                  if (nextFile) {
                    if (nextFile.size > MAX_UPLOAD_BYTES) {
                      setFile(null);
                      setDone(false);
                      setError(`This file is ${Math.ceil(nextFile.size / (1024 * 1024))} MB. The safe upload limit is ${MAX_UPLOAD_MB} MB.`);
                      event.target.value = '';
                      return;
                    }
                    const detected = detectFormat(nextFile);
                    if (!detected) {
                      setFile(null);
                      setDone(false);
                      setError(`"${nextFile.name}" is not a PDF, Word (.docx) or text file.`);
                      event.target.value = '';
                      return;
                    }
                    if (detected !== from) {
                      setFrom(detected);
                      if (detected === to) setTo(DEFAULT_TARGET[detected]);
                    }
                    setFile(nextFile);
                    setDone(false);
                    setError('');
                  }
                }}
              />
              <svg className="mx-auto mb-3 h-10 w-10 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
              </svg>
              {file ? (
                <div>
                  <p className="text-sm font-bold text-violet-700">{file.name}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {(file.size / 1024).toFixed(1)} KB - {copy.change}
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-semibold text-violet-700">{copy.upload}</p>
                  <p className="mt-1 text-xs text-slate-400">{copy.acceptedWithLimit}</p>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {copy.safeLimit}
            </div>

            <ErrorBanner message={error} onDismiss={() => setError('')} />
            {done && <div role="status" className="rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm text-green-700">{copy.done}</div>}
            {done && scanned && (
              <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{copy.scanned}</div>
            )}

            <button
              type="button"
              onClick={convert}
              disabled={!file || loading || from === to || isOversized}
              className="w-full rounded-xl bg-violet-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-200 transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? copy.loading : `${copy.button} ->`}
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-sm font-bold text-slate-700">{copy.preview}</h2>
            </div>
            <div className="flex min-h-[380px] items-center justify-center p-6">
              <div className="w-full rounded-2xl border border-slate-100 bg-slate-50 p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-violet-100 bg-white p-4">
                    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">{copy.from}</p>
                    <p className="mt-2 text-xl font-bold text-slate-800">{LABELS[from]}</p>
                  </div>
                  <div className="rounded-xl border border-violet-100 bg-white p-4">
                    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">{copy.to}</p>
                    <p className="mt-2 text-xl font-bold text-slate-800">{LABELS[to]}</p>
                  </div>
                </div>
                <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-white p-4">
                  <p className="text-sm text-slate-500">
                    {file ? file.name : copy.acceptedWithLimit}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">{copy.safeLimit}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ReviewModal
      isOpen={showReviewModal}
      onClose={() => setShowReviewModal(false)}
      onSubmit={handleReviewSubmit}
      documentType={reviewDocType}
    />
    </>
  );
}

export default function DocumentConverterPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-slate-400">Loading...</div>}>
      <DocumentConverterInner />
    </Suspense>
  );
}
