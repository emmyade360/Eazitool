'use client';

import { useState } from 'react';
import { FILE_KINDS, FileDropZone } from '@/components/tool/FileDropZone';
import { ResultCard } from '@/components/tool/ResultCard';
import { ErrorBanner, LoadingBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/Field';
import { useTone } from '@/components/ui/ToneProvider';
import { baseName } from '@/lib/format';
import { useDownloadResult } from '@/lib/hooks/use-download-result';
import { useReviewPrompt } from '@/lib/hooks/use-review-prompt';

export function PdfSplit() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [ranges, setRanges] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [extractedCount, setExtractedCount] = useState(0);
  const { result, setResultFromBlob, clear: clearResult } = useDownloadResult();
  const { promptReview, reviewModal } = useReviewPrompt();
  const tone = useTone();

  async function handleFile(picked: File) {
    setFile(picked);
    setError('');
    setPageCount(null);
    setRanges('');
    clearResult();
    try {
      const { getPdfPageCount } = await import('../logic/merge');
      setPageCount(await getPdfPageCount(new Uint8Array(await picked.arrayBuffer())));
    } catch {
      setError('Could not read this PDF — it may be corrupted or password-protected.');
      setFile(null);
    }
  }

  async function split() {
    if (!file || !pageCount) return;
    setLoading(true);
    setError('');
    clearResult();
    try {
      const { parsePageRanges, extractPages } = await import('../logic/split');
      const indices = parsePageRanges(ranges, pageCount);
      const bytes = await extractPages(new Uint8Array(await file.arrayBuffer()), indices);
      setExtractedCount(indices.length);
      setResultFromBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `${baseName(file.name, 'document')}_pages.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Splitting failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <FileDropZone
        {...FILE_KINDS.pdf}
        title="Upload the PDF to split"
        hint="Processed entirely on your device"
        files={file ? [file] : []}
        onFiles={(picked) => handleFile(picked[0])}
        onError={setError}
      />

      {file && pageCount !== null && (
        <Card
          title="Pages to extract"
          aside={<span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tone.soft}`}>{pageCount} {pageCount === 1 ? 'page' : 'pages'} total</span>}
        >
          <TextField
            id="page-ranges"
            label="Page numbers"
            value={ranges}
            onChange={(event) => setRanges(event.target.value)}
            placeholder={`e.g. 1-3, 5 (out of ${pageCount})`}
          />
          <p className="mt-2 text-xs text-slate-500">
            Use commas for separate pages and dashes for ranges: <code>1-3, 5, 8-10</code>. Pages are extracted in the order you list them.
          </p>
        </Card>
      )}

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {result && (
        <ResultCard title="Pages extracted." download={result} onDownload={() => promptReview('pdf-split')}>
          <p>
            {extractedCount} page{extractedCount === 1 ? '' : 's'} saved to a new PDF.
          </p>
        </ResultCard>
      )}

      {loading && <LoadingBanner messages={['Extracting your pages...']} />}

      <Button size="lg" block onClick={split} disabled={!file || !pageCount || !ranges.trim()} loading={loading} loadingText="Splitting...">
        Extract pages
      </Button>
      {reviewModal}
    </div>
  );
}
