'use client';

import type { ReactNode } from 'react';
import { CircleCheck, Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useDownload } from './DownloadProvider';

/**
 * Downloads a finished file through the download popup: "getting your
 * document ready", then a green tick and the link. `tool` is the registry id
 * the rating and download count are recorded under.
 */
export function DownloadButton({
  url,
  name,
  label,
  tool,
  block,
  className,
  variant,
}: {
  url: string;
  name: string;
  label?: ReactNode;
  tool: string;
  block?: boolean;
  className?: string;
  variant?: 'primary' | 'secondary';
}) {
  const { download } = useDownload();
  return (
    <Button
      variant={variant}
      block={block}
      className={className}
      icon={<Download className="h-4 w-4" aria-hidden />}
      onClick={() => void download({ tool, prepare: () => ({ url, name }) }).catch(() => undefined)}
    >
      {label ?? `Download ${name}`}
    </Button>
  );
}

/** The success panel shown when a tool's file is ready. */
export function ResultCard({
  title,
  children,
  download,
  tool,
  actions,
}: {
  title: string;
  /** Summary of what was produced: sizes, page counts, notes. */
  children?: ReactNode;
  download?: { url: string; name: string; label?: ReactNode };
  /** The tool's registry id, for the rating and download count. */
  tool: string;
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
          {download && <DownloadButton {...download} tool={tool} />}
          {actions}
        </div>
      )}
    </div>
  );
}
