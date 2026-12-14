'use client';

import type { ReactNode } from 'react';
import { CircleCheck, Download } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';

/**
 * A download link for a finished file. `onDownload` runs just after the
 * download starts, which is when a tool asks for a rating.
 */
export function DownloadButton({
  url,
  name,
  label,
  onDownload,
  block,
  className,
  variant,
}: {
  url: string;
  name: string;
  label?: ReactNode;
  onDownload?: () => void;
  block?: boolean;
  className?: string;
  variant?: 'primary' | 'secondary';
}) {
  return (
    <ButtonLink
      variant={variant}
      href={url}
      download={name}
      block={block}
      className={className}
      icon={<Download className="h-4 w-4" aria-hidden />}
      onClick={() => onDownload && window.setTimeout(onDownload, 600)}
    >
      {label ?? `Download ${name}`}
    </ButtonLink>
  );
}

/** The success panel shown when a tool's file is ready. */
export function ResultCard({
  title,
  children,
  download,
  onDownload,
  actions,
}: {
  title: string;
  /** Summary of what was produced: sizes, page counts, notes. */
  children?: ReactNode;
  download?: { url: string; name: string; label?: ReactNode };
  onDownload?: () => void;
  /** Extra buttons beside the download (start over, copy text…). */
  actions?: ReactNode;
}) {
  return (
    <div role="status" className="rounded-2xl border border-green-100 bg-green-50 px-4 py-4 text-sm text-green-800">
      <p className="mb-1 flex items-center gap-2 font-semibold">
        <CircleCheck className="h-4 w-4 shrink-0" aria-hidden />
        {title}
      </p>
      {children && <div className="text-green-700">{children}</div>}
      {(download || actions) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {download && <DownloadButton {...download} onDownload={onDownload} />}
          {actions}
        </div>
      )}
    </div>
  );
}
