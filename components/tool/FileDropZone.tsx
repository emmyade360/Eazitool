'use client';

import { useEffect, useId, useRef, type DragEvent, type ReactNode } from 'react';
import { FileUp, ImageUp } from 'lucide-react';
import { useTone } from '@/components/ui/ToneProvider';
import { formatBytes } from '@/lib/format';

export type FileRejection = 'type' | 'size' | 'count';

interface FileDropZoneProps {
  accept: string;
  title: string;
  hint: string;
  onFiles: (files: File[]) => void;
  files?: File[];
  multiple?: boolean;
  maxFiles?: number;
  maxSizeMB?: number;
  /** MIME allow-list. Omit to accept anything matching `accept`. */
  allowedTypes?: ReadonlySet<string>;
  /** Opens the rear camera directly on mobile — used by the document scanner. */
  capture?: 'environment' | 'user';
  disabled?: boolean;
  icon?: ReactNode;
  /**
   * Gets a plain-language message for a rejected file. `kindLabel` names what
   * the tool takes ("a PDF", "an image") for the wrong-type message.
   */
  onError?: (message: string) => void;
  kindLabel?: string;
  /** Lower-level hook when a tool needs its own wording. */
  onReject?: (reason: FileRejection, file: File) => void;
}

/** Ready-made settings for the file kinds tools take. Spread into <FileDropZone>. */
export const FILE_KINDS = {
  pdf: { accept: '.pdf,application/pdf', allowedTypes: new Set(['application/pdf']), kindLabel: 'a PDF' },
} as const;

/**
 * Some phones report an empty MIME type. Then the extension decides, checked
 * against the `accept` list.
 */
function typeAllowed(file: File, allowedTypes: ReadonlySet<string>, accept: string): boolean {
  if (allowedTypes.has(file.type)) return true;
  if (file.type) return false;
  const ext = file.name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0];
  return !!ext && accept.toLowerCase().split(',').map((a) => a.trim()).includes(ext);
}

/** The standard wording for a rejected file. */
export function rejectionMessage(reason: FileRejection, file: File, { kindLabel = 'a supported file', maxSizeMB, maxFiles }: { kindLabel?: string; maxSizeMB?: number; maxFiles?: number } = {}) {
  if (reason === 'type') return `"${file.name}" is not ${kindLabel}.`;
  if (reason === 'size') return `"${file.name}" is too large — the limit is ${maxSizeMB} MB.`;
  return `Too many files — the limit is ${maxFiles}.`;
}

export function FileDropZone({
  accept,
  title,
  hint,
  onFiles,
  files = [],
  multiple = false,
  maxFiles,
  maxSizeMB,
  allowedTypes,
  capture,
  disabled = false,
  icon,
  onError,
  kindLabel,
  onReject,
}: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const tone = useTone();

  function reject(reason: FileRejection, file: File) {
    onReject?.(reason, file);
    onError?.(rejectionMessage(reason, file, { kindLabel, maxSizeMB, maxFiles }));
  }

  function accepts(incoming: File[]): File[] {
    const limit = maxFiles ?? (multiple ? Infinity : 1);
    const kept: File[] = [];

    for (const file of incoming) {
      if (allowedTypes && !typeAllowed(file, allowedTypes, accept)) {
        reject('type', file);
        continue;
      }
      if (maxSizeMB && file.size > maxSizeMB * 1024 * 1024) {
        reject('size', file);
        continue;
      }
      if (kept.length >= limit) {
        reject('count', file);
        continue;
      }
      kept.push(file);
    }

    return kept;
  }

  function handle(incoming: FileList | null) {
    if (!incoming || incoming.length === 0) return;
    const kept = accepts(Array.from(incoming));
    if (kept.length > 0) onFiles(kept);
  }

  // On a slow connection someone can pick a file before the page's script has
  // loaded; the browser keeps it on the input but no change handler saw it.
  const handleRef = useRef(handle);
  useEffect(() => {
    handleRef.current = handle;
  });
  useEffect(() => {
    const input = inputRef.current;
    if (input?.files?.length) {
      handleRef.current(input.files);
      input.value = '';
    }
  }, []);

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (disabled) return;
    handle(event.dataTransfer.files);
  }

  const summary =
    files.length === 1
      ? `${files[0].name} — ${formatBytes(files[0].size)}`
      : files.length > 1
        ? `${files.length} files selected`
        : null;

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      className={`rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${tone.drop} ${
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      }`}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(event) => {
        if (disabled) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
    >
      <input
        ref={inputRef}
        id={inputId}
        name={inputId}
        type="file"
        className="hidden"
        aria-label={title}
        accept={accept}
        multiple={multiple}
        capture={capture}
        disabled={disabled}
        onChange={(event) => {
          handle(event.target.files);
          // Allow re-selecting the same file after a reset.
          event.target.value = '';
        }}
      />

      <span className="mx-auto mb-3 flex h-10 w-10 items-center justify-center opacity-70 [&>svg]:h-10 [&>svg]:w-10" aria-hidden>
        {icon ?? (/pdf/i.test(accept) ? <FileUp strokeWidth={1.5} /> : <ImageUp strokeWidth={1.5} />)}
      </span>

      {summary ? (
        <div>
          <p className="text-sm font-bold">{summary}</p>
          <p className="mt-1 text-xs text-slate-400">Click to change</p>
        </div>
      ) : (
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-1 text-xs text-slate-400">{hint}</p>
        </div>
      )}
    </div>
  );
}
