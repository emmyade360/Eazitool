'use client';

import type { ReactNode } from 'react';
import { ChevronLeft, Download, Printer } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { OptionGroup } from '@/components/ui/OptionGroup';

export type ExportFormat = 'pdf' | 'docx';

/** The chosen design at full size, with the download bar under it. */
export function PreviewStep({
  onPrint,
  badge,
  title,
  blurb,
  note,
  frameLabel,
  preview,
  format,
  onFormat,
  formatHint,
  exporting,
  onDownload,
  onBack,
  backLabel,
}: {
  onPrint?: () => void;
  badge: string;
  title: string;
  blurb?: string;
  note?: string;
  frameLabel: string;
  preview: ReactNode;
  format: ExportFormat;
  onFormat: (format: ExportFormat) => void;
  formatHint: string;
  exporting: boolean;
  onDownload: () => void;
  onBack: () => void;
  backLabel: string;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700">{badge}</span>
          <div>
            <h2 className="text-xl font-bold text-slate-800">{title}</h2>
            {blurb && <p className="text-xs text-slate-500">{blurb}</p>}
            {note && <p className="mt-1 text-xs font-medium text-slate-500">{note}</p>}
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onBack} icon={<ChevronLeft className="h-4 w-4" aria-hidden />}>
          {backLabel}
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
        <p className="border-b border-slate-200 bg-white px-5 py-3 text-xs font-semibold text-slate-600">{frameLabel}</p>
        <div className="max-h-[75vh] overflow-y-auto bg-slate-100 p-4 sm:p-8">{preview}</div>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-semibold text-slate-800">Choose your download format</p>
          <p className="text-xs text-slate-500">{formatHint}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {onPrint && <Button variant="secondary" onClick={onPrint} icon={<Printer className="h-4 w-4" aria-hidden />}>Print this design</Button>}
          <OptionGroup
            label="Download format"
            value={format}
            onChange={onFormat}
            columns="grid-cols-2"
            options={[
              { value: 'pdf', label: 'PDF' },
              { value: 'docx', label: 'DOCX' },
            ]}
            className="w-40"
          />
          <Button onClick={onDownload} loading={exporting} loadingText={`Exporting ${format.toUpperCase()}...`} icon={<Download className="h-4 w-4" aria-hidden />}>
            {`Download ${format.toUpperCase()}`}
          </Button>
        </div>
      </Card>
    </div>
  );
}
