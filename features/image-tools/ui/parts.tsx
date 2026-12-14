'use client';

import { useEffect, useRef, useState } from 'react';
import { ImageIcon, RotateCcw } from 'lucide-react';
import { FileDropZone } from '@/components/tool/FileDropZone';
import { DownloadButton } from '@/components/tool/ResultCard';
import { Button } from '@/components/ui/Button';
import { useTone } from '@/components/ui/ToneProvider';
import { filenameFromDisposition } from '@/lib/download';
import { SERVER_UPLOAD_LIMIT, runImageJob, type ProcessedImage } from '@/lib/image-engine/client';
import { formatBytes, sizeChange } from '@/lib/format';
import {
  IMAGE_INPUT_ACCEPT,
  SOURCE_LABEL,
  detectImageFormat,
  isBrowserReadable,
  isSupportedImage,
  type SourceFormat,
} from '@/lib/image/formats';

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
  const latest = useRef<File | null>(null);

  useEffect(() => {
    const url = picked?.previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [picked?.previewUrl]);

  /**
   * HEIC, TIFF, and photos whose name lies about their format: the image
   * engine draws a small preview and reports the real (upright) size.
   */
  function previewWithEngine(file: File) {
    runImageJob(file, { kind: 'preview', maxEdge: 1200 })
      .then((out) => {
        if (latest.current !== file) return;
        const previewUrl = URL.createObjectURL(new Blob([out.bytes], { type: out.mime }));
        setPicked((current) =>
          current?.file === file ? { ...current, previewUrl, width: out.width, height: out.height } : current,
        );
      })
      // No preview is fine; processing reports any real problem.
      .catch(() => {});
  }

  function pick(file: File) {
    latest.current = file;
    const format = detectImageFormat(file);
    const previewUrl = isBrowserReadable(format) || format === 'svg' ? URL.createObjectURL(file) : null;
    setPicked({ id: ++pickCount, file, format, width: null, height: null, previewUrl });
    if (!previewUrl) {
      previewWithEngine(file);
      return;
    }
    const img = new Image();
    img.onload = () => {
      setPicked((current) =>
        current?.file === file ? { ...current, width: img.naturalWidth, height: img.naturalHeight } : current,
      );
    };
    img.onerror = () => previewWithEngine(file);
    img.src = previewUrl;
  }

  return {
    picked,
    pick,
    clear: () => {
      latest.current = null;
      setPicked(null);
    },
  };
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
      kindLabel="an image this tool can read"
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
  tool,
  downloadLabel = 'Download',
}: {
  picked: PickedImage | null;
  result: ImageResult | null;
  resultUrl: string | null;
  onReset?: () => void;
  /** Runs after the download starts — used to ask for a rating then, not over the button. */
  /** Registry id, for the rating and download count. */
  tool: string;
  downloadLabel?: string;
}) {
  const tone = useTone();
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
          <div className={`rounded-xl p-3 ${result ? tone.result : 'bg-slate-50'}`}>
            <dt className="text-xs font-medium text-slate-500">Result</dt>
            {result ? (
              <>
                <dd className="mt-0.5 font-semibold" data-testid="result-size">
                  {formatBytes(result.blob.size)}{' '}
                  <span className="text-xs font-medium opacity-80">({sizeChange(picked.file.size, result.blob.size)})</span>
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
            <p role="status" className={`rounded-xl px-3 py-2 text-sm ${result.warn ? 'bg-amber-50 text-amber-800' : tone.result}`}>
              {result.note}
            </p>
          )}
          <div className="flex gap-2">
            <DownloadButton url={resultUrl} name={result.name} label={downloadLabel} tool={tool} className="flex-1" />
            {onReset && (
              <Button variant="secondary" onClick={onReset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
                <span className="sr-only sm:not-sr-only">New image</span>
              </Button>
            )}
          </div>
          <p className="truncate text-xs text-slate-500">{result.name}</p>
        </div>
      )}
    </aside>
  );
}

/**
 * The server route that does the same job, for when the device can't: an
 * old browser, or a phone that runs out of memory. Vercel only accepts
 * uploads up to about 4 MB, so larger files have no fallback.
 */
export function serverFallback(url: string, file: File, fields: Record<string, string>, name: string) {
  return {
    maxBytes: SERVER_UPLOAD_LIMIT,
    run: async (): Promise<ProcessedImage> => {
      const form = new FormData();
      form.append('file', file);
      for (const [key, value] of Object.entries(fields)) form.append(key, value);
      const out = await postForImage(url, form, name);
      return { blob: out.blob, width: out.width, height: out.height };
    },
  };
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
