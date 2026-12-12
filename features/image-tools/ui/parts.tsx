'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Download, ImageIcon, RotateCcw } from 'lucide-react';
import { FileDropZone } from '@/components/tool-ui/FileDropZone';
import { filenameFromDisposition } from '@/lib/download';
import {
  IMAGE_INPUT_ACCEPT,
  SOURCE_LABEL,
  detectImageFormat,
  formatBytes,
  isBrowserReadable,
  isSupportedImage,
  sizeChange,
  type SourceFormat,
} from '../formats';

export interface PickedImage {
  /** Changes on every pick, so per-image option state can reset. */
  id: number;
  file: File;
  format: SourceFormat | null;
  /** Null until read, and for formats the browser cannot decode (HEIC, TIFF). */
  width: number | null;
  height: number | null;
  /** Object URL for an <img> preview when the browser can show the file. */
  previewUrl: string | null;
}

export interface ImageResult {
  blob: Blob;
  name: string;
  width: number | null;
  height: number | null;
  note?: string;
  warn?: boolean;
}

/**
 * Holds the picked image, its dimensions and preview URL, and revokes the URL
 * when the image changes or the tool unmounts.
 */
let pickCount = 0;

export function usePickedImage() {
  const [picked, setPicked] = useState<PickedImage | null>(null);

  useEffect(() => {
    const url = picked?.previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [picked?.previewUrl]);

  function pick(file: File) {
    const format = detectImageFormat(file);
    const previewUrl = isBrowserReadable(format) || format === 'svg' ? URL.createObjectURL(file) : null;
    setPicked({ id: ++pickCount, file, format, width: null, height: null, previewUrl });
    if (!previewUrl) return;
    const img = new Image();
    img.onload = () => {
      setPicked((current) =>
        current?.file === file ? { ...current, width: img.naturalWidth, height: img.naturalHeight } : current,
      );
    };
    img.src = previewUrl;
  }

  return { picked, pick, clear: () => setPicked(null) };
}

export function ImageDrop({
  picked,
  onPick,
  onError,
  title = 'Choose an image or drop it here',
}: {
  picked: PickedImage | null;
  onPick: (file: File) => void;
  onError: (message: string) => void;
  title?: string;
}) {
  return (
    <FileDropZone
      accept={IMAGE_INPUT_ACCEPT}
      title={title}
      hint="JPG, PNG, WebP, HEIC, AVIF, GIF, TIFF or SVG"
      accent="emerald"
      files={picked ? [picked.file] : []}
      onFiles={([file]) => {
        if (!isSupportedImage(file)) {
          onError(`"${file.name}" is not an image this tool can read.`);
          return;
        }
        onError('');
        onPick(file);
      }}
    />
  );
}

/** A row of mutually exclusive choices, announced as a radio group. */
export function OptionGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  columns = 'grid-cols-3 sm:grid-cols-4',
}: {
  label: string;
  options: readonly { value: T; label: ReactNode; disabled?: boolean; title?: string }[];
  value: T;
  onChange: (value: T) => void;
  columns?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`grid gap-2 ${columns}`}>
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={option.disabled}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={`rounded-xl border px-2 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              checked
                ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function QualitySlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <Section title="Quality" aside={<span className="text-sm font-semibold text-emerald-700">{value}%</span>}>
      <input
        type="range"
        min={10}
        max={100}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-emerald-600"
        aria-label="Quality"
      />
      <div className="mt-1 flex justify-between text-xs text-slate-500">
        <span>Smaller file</span>
        <span>Better quality</span>
      </div>
    </Section>
  );
}

function dims(width: number | null, height: number | null) {
  return width && height ? `${width} × ${height} px` : 'Size shown after processing';
}

/**
 * Right-hand panel: the original before processing, then the result with its
 * size against the original and a download button.
 */
export function PreviewPanel({
  picked,
  result,
  resultUrl,
  onReset,
  onDownload,
  downloadLabel = 'Download',
}: {
  picked: PickedImage | null;
  result: ImageResult | null;
  resultUrl: string | null;
  onReset?: () => void;
  /** Runs after the download starts — used to ask for a rating then, not over the button. */
  onDownload?: () => void;
  downloadLabel?: string;
}) {
  const resultFormat = result ? detectImageFormat({ name: result.name, type: result.blob.type }) : null;
  const showResultImage = !!resultUrl && (isBrowserReadable(resultFormat) || resultFormat === 'svg');
  const src = result ? (showResultImage ? resultUrl : null) : picked?.previewUrl ?? null;

  return (
    <aside aria-label="Preview" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-[calc(var(--topbar-h)+1rem)]">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
        <h2 className="text-sm font-semibold text-slate-800">{result ? 'Result' : 'Preview'}</h2>
        {picked && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
            {result ? (resultFormat ? SOURCE_LABEL[resultFormat] : 'Image') : picked.format ? SOURCE_LABEL[picked.format] : 'Image'}
          </span>
        )}
      </div>
      <div className="flex min-h-64 items-center justify-center bg-[conic-gradient(#f1f5f9_25%,#fff_0_50%,#f1f5f9_0_75%,#fff_0)] bg-[length:20px_20px] p-5">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={result ? 'Processed image' : 'Selected image'} className="max-h-80 max-w-full rounded-lg object-contain shadow-sm" />
        ) : (
          <div className="text-center text-slate-400">
            <ImageIcon className="mx-auto h-12 w-12" aria-hidden />
            <p className="mt-2 text-sm">
              {picked ? 'This format can’t be previewed in the browser, but it can be processed.' : 'Your image will appear here'}
            </p>
          </div>
        )}
      </div>
      {picked && (
        <dl className="grid grid-cols-2 gap-3 border-t border-slate-100 p-4 text-sm">
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs font-medium text-slate-500">Original</dt>
            <dd className="mt-0.5 font-semibold text-slate-800">{formatBytes(picked.file.size)}</dd>
            <dd className="text-xs text-slate-500">{dims(picked.width, picked.height)}</dd>
          </div>
          <div className={`rounded-xl p-3 ${result ? 'bg-emerald-50' : 'bg-slate-50'}`}>
            <dt className="text-xs font-medium text-slate-500">Result</dt>
            {result ? (
              <>
                <dd className="mt-0.5 font-semibold text-emerald-800" data-testid="result-size">
                  {formatBytes(result.blob.size)}{' '}
                  <span className="text-xs font-medium text-emerald-700">({sizeChange(picked.file.size, result.blob.size)})</span>
                </dd>
                <dd className="text-xs text-slate-500">{dims(result.width, result.height)}</dd>
              </>
            ) : (
              <dd className="mt-0.5 text-slate-400">—</dd>
            )}
          </div>
        </dl>
      )}
      {result && resultUrl && (
        <div className="space-y-3 border-t border-slate-100 p-4">
          {result.note && (
            <p role="status" className={`rounded-xl px-3 py-2 text-sm ${result.warn ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
              {result.note}
            </p>
          )}
          <div className="flex gap-2">
            <a
              href={resultUrl}
              download={result.name}
              onClick={() => onDownload && window.setTimeout(onDownload, 600)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
            >
              <Download className="h-4 w-4" aria-hidden />
              {downloadLabel}
            </a>
            {onReset && (
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
                <span className="sr-only sm:not-sr-only">New image</span>
              </button>
            )}
          </div>
          <p className="truncate text-xs text-slate-500">{result.name}</p>
        </div>
      )}
    </aside>
  );
}

/** POSTs a form to an image API route and returns the file it sends back. */
export async function postForImage(
  url: string,
  form: FormData,
  fallbackName: string,
): Promise<{ blob: Blob; name: string; width: number | null; height: number | null }> {
  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', body: form });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  if (!res.ok) {
    let message = `Something went wrong (${res.status}).`;
    if (res.status === 413) message = 'This image is too large to upload. Try a smaller file.';
    try {
      const payload = (await res.json()) as { error?: string };
      if (payload.error) message = payload.error;
    } catch {}
    throw new Error(message);
  }
  const width = Number(res.headers.get('X-Output-Width')) || null;
  const height = Number(res.headers.get('X-Output-Height')) || null;
  return {
    blob: await res.blob(),
    name: filenameFromDisposition(res.headers.get('Content-Disposition'), fallbackName),
    width,
    height,
  };
}
