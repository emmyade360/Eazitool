'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, FilePen, FileUp } from 'lucide-react';
import { FileDropZone } from '@/components/tool/FileDropZone';
import { ErrorBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { filenameFromDisposition } from '@/lib/download';
import { handOff } from '@/lib/handoff';
import { useDownload } from '@/components/tool/DownloadProvider';
import { responseError } from '@/lib/report-problem';
import { DEFAULT_TARGET, DOC_ACCEPT, DOC_FORMATS, DOC_LABELS, detectDocFormat, isDocFormat, type DocFormat } from '../logic/formats';

const DEFAULT_MAX_UPLOAD_MB = 4;
const MAX_UPLOAD_MB = Number.parseFloat(process.env.NEXT_PUBLIC_DOCUMENT_CONVERTER_MAX_MB ?? '') || DEFAULT_MAX_UPLOAD_MB;
const MAX_UPLOAD_BYTES = Math.floor(MAX_UPLOAD_MB * 1024 * 1024);

const SCANNED_NOTE =
  'This PDF is a scan (pictures of pages), so it has no text to edit. Each page was placed in the Word file as an image.';

async function errorMessage(res: Response): Promise<string> {
  const contentType = res.headers.get('Content-Type') ?? '';
  if (contentType.includes('application/json')) {
    const payload = (await res.json()) as { error?: string };
    return payload.error ?? 'Conversion failed';
  }
  const raw = (await res.text()).trim();
  const lower = raw.toLowerCase();
  if (res.status === 413 || lower.includes('request entity too large') || lower.includes('payload too large')) {
    return `This file is too large for the current upload limit. Please use a file smaller than ${MAX_UPLOAD_MB} MB.`;
  }
  if (raw) return raw.length > 180 ? `${raw.slice(0, 177)}...` : raw;
  return `Conversion failed (${res.status})`;
}

export function DocumentConverter() {
  const params = useSearchParams();
  const queryFrom = params.get('from');
  const queryTo = params.get('to');
  const [from, setFrom] = useState<DocFormat>(isDocFormat(queryFrom) ? queryFrom : 'pdf');
  const [to, setTo] = useState<DocFormat>(isDocFormat(queryTo) && queryTo !== from ? queryTo : DEFAULT_TARGET[from]);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [converted, setConverted] = useState<File | null>(null);
  const router = useRouter();
  const [scanned, setScanned] = useState(false);
  const { download: offerDownload } = useDownload();

  function chooseFrom(format: DocFormat) {
    setFrom(format);
    if (format === to) setTo(DEFAULT_TARGET[format]);
    // A file of another type no longer matches.
    if (file && detectDocFormat(file) !== format) setFile(null);
  }

  function pick(next: File) {
    setDone(false);
    if (next.size > MAX_UPLOAD_BYTES) {
      setFile(null);
      setError(`This file is ${Math.ceil(next.size / (1024 * 1024))} MB. The safe upload limit is ${MAX_UPLOAD_MB} MB.`);
      return;
    }
    const detected = detectDocFormat(next);
    if (!detected) {
      setFile(null);
      setError(`"${next.name}" is not a PDF, Word (.docx) or text file.`);
      return;
    }
    if (detected !== from) {
      setFrom(detected);
      if (detected === to) setTo(DEFAULT_TARGET[detected]);
    }
    setFile(next);
    setError('');
  }

  async function convert() {
    if (!file) return;
    setLoading(true);
    setError('');
    setDone(false);
    setScanned(false);
    try {
      await offerDownload({
        tool: 'document-converter',
        prepare: async () => {
          const form = new FormData();
          form.append('file', file);
          form.append('from', from);
          form.append('to', to);
          const res = await fetch('/api/convert/document', { method: 'POST', body: form });
          if (!res.ok) throw responseError(res.status, await errorMessage(res));
          const blob = await res.blob();
          const name = filenameFromDisposition(res.headers.get('Content-Disposition'), `converted.${to}`);
          setConverted(to === 'docx' ? new File([blob], name, { type: blob.type }) : null);
          setScanned(res.headers.get('X-Conversion-Mode') === 'scanned');
          setDone(true);
          return { blob, name };
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  const options = DOC_FORMATS.map((format) => ({ value: format, label: DOC_LABELS[format] }));

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="From">
          <OptionGroup label="Convert from" value={from} onChange={chooseFrom} columns="grid-cols-3" options={options} />
        </Card>
        <Card title="To">
          <OptionGroup
            label="Convert to"
            value={to}
            onChange={setTo}
            columns="grid-cols-3"
            options={options.map((o) => ({ ...o, disabled: o.value === from }))}
          />
        </Card>
      </div>

      <FileDropZone
        accept={DOC_ACCEPT}
        title="Upload your file"
        hint={`PDF, Word (.docx) and text (.txt) files up to ${MAX_UPLOAD_MB} MB.`}
        icon={<FileUp strokeWidth={1.5} />}
        files={file ? [file] : []}
        onFiles={([next]) => pick(next)}
      />

      <ErrorBanner message={error} onDismiss={() => setError('')} />
      {done && (
        <div role="status" className="rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm text-green-700">
          Your converted document is ready.
          {converted && (
            <Button
              variant="secondary"
              size="sm"
              className="mt-2 flex"
              icon={<FilePen className="h-4 w-4" aria-hidden />}
              onClick={() => {
                handOff('doc-editor', converted);
                router.push('/tools/doc-editor');
              }}
            >
              Correct it in the Doc Editor
            </Button>
          )}
        </div>
      )}
      {done && scanned && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {SCANNED_NOTE}
        </div>
      )}

      <Button
        size="lg"
        block
        onClick={convert}
        disabled={!file || from === to}
        loading={loading}
        loadingText="Converting..."
        icon={<ArrowRight className="order-last h-4 w-4" aria-hidden />}
      >
        {`Convert file to ${DOC_LABELS[to]}`}
      </Button>
    </div>
  );
}
