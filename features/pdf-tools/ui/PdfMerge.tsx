'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, FilePlus2, X } from 'lucide-react';
import { FILE_KINDS, FileDropZone } from '@/components/tool/FileDropZone';
import { ResultCard } from '@/components/tool/ResultCard';
import { ErrorBanner, LoadingBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatBytes } from '@/lib/format';
import { useDownloadResult } from '@/lib/hooks/use-download-result';
import { useReviewPrompt } from '@/lib/hooks/use-review-prompt';

const MAX_FILES = 20;

function IconButton({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors disabled:opacity-30 ${
        danger ? 'hover:bg-red-50 hover:text-red-500' : 'hover:bg-slate-200'
      }`}
    >
      {children}
    </button>
  );
}

export function PdfMerge() {
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { result, setResultFromBlob, clear: clearResult } = useDownloadResult();
  const { promptReview, reviewModal } = useReviewPrompt();

  function addFiles(picked: File[]) {
    setError('');
    clearResult();
    setFiles((prev) => [...prev, ...picked].slice(0, MAX_FILES));
  }

  function move(index: number, delta: -1 | 1) {
    setFiles((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    clearResult();
  }

  function remove(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    clearResult();
  }

  async function merge() {
    if (files.length < 2) {
      setError('Add at least two PDF files to merge.');
      return;
    }
    setLoading(true);
    setError('');
    clearResult();
    try {
      const { mergePdfs } = await import('../logic/merge');
      const inputs = await Promise.all(files.map(async (f) => new Uint8Array(await f.arrayBuffer())));
      const merged = await mergePdfs(inputs);
      setResultFromBlob(new Blob([merged as BlobPart], { type: 'application/pdf' }), 'merged.pdf');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Merging failed — one file may be corrupted or password-protected.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <FileDropZone
        {...FILE_KINDS.pdf}
        multiple
        maxFiles={MAX_FILES}
        title="Add PDF files"
        hint={`Up to ${MAX_FILES} PDFs — merged entirely in your browser`}
        icon={<FilePlus2 strokeWidth={1.5} />}
        files={files}
        onFiles={addFiles}
        onError={setError}
      />

      {files.length > 0 && (
        <Card title="Merge order" aside={<span className="text-xs text-slate-500">{files.length} files</span>}>
          <ul className="space-y-1.5">
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`} className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5">
                <span className="w-6 text-center text-xs font-bold text-slate-400">{index + 1}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700">{file.name}</span>
                <span className="text-xs text-slate-400">{formatBytes(file.size)}</span>
                <IconButton label={`Move ${file.name} up`} onClick={() => move(index, -1)} disabled={index === 0}>
                  <ChevronUp className="h-4 w-4" aria-hidden />
                </IconButton>
                <IconButton label={`Move ${file.name} down`} onClick={() => move(index, 1)} disabled={index === files.length - 1}>
                  <ChevronDown className="h-4 w-4" aria-hidden />
                </IconButton>
                <IconButton label={`Remove ${file.name}`} onClick={() => remove(index)} danger>
                  <X className="h-4 w-4" aria-hidden />
                </IconButton>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {result && (
        <ResultCard title="Merged PDF ready." download={result} onDownload={() => promptReview('pdf-merge')}>
          <p>
            {files.length} files combined{result.sizeBytes ? ` — ${formatBytes(result.sizeBytes)}` : ''}.
          </p>
        </ResultCard>
      )}

      {loading && <LoadingBanner messages={['Combining your PDFs...']} />}

      <Button size="lg" block onClick={merge} disabled={files.length < 2} loading={loading} loadingText="Merging...">
        {`Merge ${files.length || ''} PDFs`}
      </Button>
      {reviewModal}
    </div>
  );
}
