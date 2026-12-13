'use client';

import { useState } from 'react';
import { FILE_KINDS, FileDropZone } from '@/components/tool/FileDropZone';
import { ResultCard } from '@/components/tool/ResultCard';
import { ErrorBanner, LoadingBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { baseName, formatBytes, sizeChange } from '@/lib/format';
import { useDownloadResult } from '@/lib/hooks/use-download-result';
import { useReviewPrompt } from '@/lib/hooks/use-review-prompt';
import { usePresetParam } from '@/lib/tasks/preset-context';
import type { CompressMode } from '../logic/compress';

const TARGETS = [
  { id: null, label: 'No target', bytes: undefined },
  { id: '500kb', label: 'Under 500KB', bytes: 500 * 1024 },
  { id: '1mb', label: 'Under 1MB', bytes: 1024 * 1024 },
  { id: '2mb', label: 'Under 2MB', bytes: 2 * 1024 * 1024 },
] as const;

const MODES = [
  { value: 'lossless', label: 'Safe (keeps text)', hint: 'Text stays selectable — ATS systems can still read your CV. Modest savings.' },
  { value: 'rasterize', label: 'Strong (pages become images)', hint: 'Big savings and can hit a target size — best for scanned documents.' },
] as const;

interface Outcome {
  before: number;
  after: number;
  textPreserved: boolean;
  warning?: string;
}

export function PdfCompress() {
  const [file, setFile] = useState<File | null>(null);
  const [hasText, setHasText] = useState<boolean | null>(null);
  const [mode, setMode] = useState<CompressMode>('lossless');
  const [confirmedRasterize, setConfirmedRasterize] = useState(false);
  // A task page may preset the target (?target=1mb).
  const askedTarget = usePresetParam('pdf-compress', 'target');
  const [targetIndex, setTargetIndex] = useState(() => Math.max(0, TARGETS.findIndex((t) => t.id === askedTarget)));
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const { result, setResultFromBlob, clear: clearResult } = useDownloadResult();
  const { promptReview, reviewModal } = useReviewPrompt();

  async function handleFile(picked: File) {
    setFile(picked);
    setError('');
    setOutcome(null);
    setConfirmedRasterize(false);
    setHasText(null);
    clearResult();
    try {
      const { pdfHasText } = await import('../logic/compress');
      const textual = await pdfHasText(new Uint8Array(await picked.arrayBuffer()));
      setHasText(textual);
      // Scans rasterize for free; text documents default to the safe mode.
      setMode(textual ? 'lossless' : 'rasterize');
    } catch {
      setError('Could not read this PDF — it may be corrupted or password-protected.');
      setFile(null);
    }
  }

  const rasterizeBlocked = mode === 'rasterize' && hasText === true && !confirmedRasterize;

  async function compress() {
    if (!file || rasterizeBlocked) return;
    setLoading(true);
    setError('');
    setOutcome(null);
    clearResult();
    try {
      const { compressPdf } = await import('../logic/compress');
      const output = await compressPdf(new Uint8Array(await file.arrayBuffer()), {
        mode,
        targetBytes: mode === 'rasterize' ? TARGETS[targetIndex].bytes : undefined,
        onProgress: (page, total) => setProgress(`Processing page ${page} of ${total}...`),
      });
      setResultFromBlob(new Blob([output.bytes as BlobPart], { type: 'application/pdf' }), `${baseName(file.name, 'document')}_compressed.pdf`);
      setOutcome({ before: output.inputBytes, after: output.outputBytes, textPreserved: output.textPreserved, warning: output.warning });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Compression failed.');
    } finally {
      setLoading(false);
      setProgress('');
    }
  }

  return (
    <div className="space-y-5">
      <FileDropZone
        {...FILE_KINDS.pdf}
        title="Upload the PDF to compress"
        hint="Processed entirely on your device"
        files={file ? [file] : []}
        onFiles={(picked) => handleFile(picked[0])}
        onError={setError}
      />

      {file && hasText !== null && (
        <Card title="Compression mode">
          <OptionGroup label="Compression mode" value={mode} onChange={setMode} columns="sm:grid-cols-2" options={MODES} className="text-left" />

          {hasText === false && (
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
              This looks like a scanned document, so Strong mode costs nothing extra.
            </p>
          )}

          {mode === 'rasterize' && hasText === true && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-semibold text-amber-800">This PDF contains real text — strong compression will turn it into images.</p>
              <p className="mt-1 text-xs leading-5 text-amber-700">
                Employers&apos; ATS software will no longer be able to read the text. Do not do this to a CV you plan to submit.
              </p>
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-semibold text-amber-800">
                <input
                  type="checkbox"
                  name="confirm-rasterize"
                  checked={confirmedRasterize}
                  onChange={(event) => setConfirmedRasterize(event.target.checked)}
                  className="h-4 w-4 accent-amber-600"
                />
                I understand — convert the pages to images anyway
              </label>
            </div>
          )}

          {mode === 'rasterize' && (
            <div className="mt-4">
              <h3 className="mb-2 text-xs font-semibold text-slate-500">Target size</h3>
              <OptionGroup
                label="Target size"
                value={targetIndex}
                onChange={setTargetIndex}
                columns="grid-cols-2 sm:grid-cols-4"
                options={TARGETS.map((target, index) => ({ value: index, label: target.label }))}
              />
            </div>
          )}
        </Card>
      )}

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {outcome && result && (
        <ResultCard title="Compressed PDF ready." download={result} onDownload={() => promptReview('pdf-compress')}>
          <p>
            {formatBytes(outcome.before)} → <strong>{formatBytes(outcome.after)}</strong> ({sizeChange(outcome.before, outcome.after)}) ·{' '}
            {outcome.textPreserved ? 'text still selectable' : 'pages converted to images'}
          </p>
          {outcome.warning && <p className="mt-1 text-xs">{outcome.warning}</p>}
        </ResultCard>
      )}

      {loading && <LoadingBanner messages={[progress || 'Compressing your PDF...']} />}

      <Button size="lg" block onClick={compress} disabled={!file || hasText === null || rasterizeBlocked} loading={loading} loadingText="Compressing...">
        Compress PDF
      </Button>
      {reviewModal}
    </div>
  );
}
