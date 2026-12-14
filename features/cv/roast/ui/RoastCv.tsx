'use client';

import { useState } from 'react';
import { Flame, Upload } from 'lucide-react';
import { FileDropZone } from '@/components/tool/FileDropZone';
import { ErrorBanner, LoadingBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/Field';
import { useDownload } from '@/components/tool/DownloadProvider';
import { buildRoastReport, type RoastResult } from '../logic/report';
import { ImproveCv } from './ImproveCv';
import { RoastResults } from './RoastResults';

const MAX_MB = 10;
const CV_TYPES = new Set(['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']);

export function RoastCv() {
  const [file, setFile] = useState<File | null>(null);
  const [targetRole, setTargetRole] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<RoastResult | null>(null);
  const { download: offerDownload } = useDownload();

  async function roast() {
    if (!file) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (targetRole.trim()) formData.append('targetRole', targetRole.trim());
      const response = await fetch('/api/roast-cv/analyze', { method: 'POST', body: formData, cache: 'no-store' });
      const raw = await response.text();
      const payload = (raw ? JSON.parse(raw) : {}) as { error?: string; data?: RoastResult };
      if (!response.ok || !payload.data) throw new Error(payload.error ?? 'Failed to analyze CV');
      setResult(payload.data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to analyze CV';
      setError(message === 'Failed to fetch' ? 'Could not reach the roast service. Check your connection and try again.' : message);
    } finally {
      setLoading(false);
    }
  }

  function downloadReport() {
    if (!result) return;
    void offerDownload({
      tool: 'roast-cv',
      prepare: () => ({
        blob: new Blob([buildRoastReport(result)], { type: 'text/plain;charset=utf-8' }),
        name: 'cv-roast-report.txt',
      }),
    }).catch(() => setError('Could not prepare the report. Try again.'));
  }

  return (
    <div className="space-y-5">
      <Card title="Step 1: Upload your CV">
        <FileDropZone
          accept=".pdf,.docx"
          allowedTypes={CV_TYPES}
          maxSizeMB={MAX_MB}
          kindLabel="a PDF or Word (.docx) file"
          title="Drop your CV here or click to upload"
          hint={`PDF or DOCX • Max ${MAX_MB}MB`}
          icon={<Upload strokeWidth={1.5} />}
          files={file ? [file] : []}
          onFiles={([picked]) => {
            setFile(picked);
            setError('');
            setResult(null);
          }}
          onError={setError}
        />
        <TextField
          id="target-role"
          className="mt-5"
          label="Target role (optional)"
          value={targetRole}
          onChange={(e) => setTargetRole(e.target.value)}
          placeholder="e.g. Senior Software Engineer, Product Manager"
        />
        <p className="mt-1 text-xs text-slate-500">Helps us tailor feedback to your target role.</p>
      </Card>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <Button size="lg" block onClick={roast} disabled={!file} loading={loading} loadingText="Analyzing CV..." icon={<Flame className="h-4 w-4" aria-hidden />}>
        Roast my CV
      </Button>

      {loading && <LoadingBanner messages={['Reading your CV...', 'Scoring it like an ATS would...', 'Writing your roast...']} />}

      {result && (
        <RoastResults
          result={result}
          targetRole={targetRole}
          onDownloadReport={downloadReport}
          improve={<ImproveCv key={result.text.length} result={result} targetRole={targetRole} />}
        />
      )}
    </div>
  );
}
