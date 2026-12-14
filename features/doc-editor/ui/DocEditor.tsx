'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { FilePlus2, FileText } from 'lucide-react';
import dynamic from 'next/dynamic';
import { FileDropZone } from '@/components/tool/FileDropZone';
import { ErrorBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { Spinner } from '@/components/ui/Spinner';
import { useTone } from '@/components/ui/ToneProvider';
import { takeHandoff } from '@/lib/handoff';
import { checkDocx, type DocxCheck } from '../logic/check-docx';

const Workspace = dynamic(() => import('./Workspace').then((m) => m.Workspace), {
  ssr: false,
  loading: () => <WorkspaceSkeleton />,
});

function WorkspaceSkeleton() {
  return (
    <div className="flex h-[calc(100dvh-var(--topbar-h)-4rem)] flex-col bg-slate-100 md:h-[calc(100dvh-var(--topbar-h))]" role="status" aria-live="polite">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
        {Array.from({ length: 10 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-9" />
        ))}
        <Skeleton className="ml-auto h-9 w-28" />
      </div>
      <div className="flex flex-1 flex-col items-center gap-4 p-6">
        <p className="flex items-center gap-2 text-sm font-medium text-slate-600">
          <Spinner /> Opening the editor…
        </p>
        <Skeleton className="aspect-[1/1.414] w-full max-w-2xl rounded-none" />
      </div>
    </div>
  );
}

export interface OpenDoc {
  /** null starts a blank document. */
  buffer: ArrayBuffer | null;
  name: string;
}

const MESSAGES: Record<Exclude<DocxCheck, 'docx'>, string> = {
  pdf: 'That’s a PDF. Open it in the PDF Editor to correct its text, or convert it to Word first.',
  doc: 'Old .doc files can’t be opened. In Word or Google Docs, save it as .docx, then try again.',
  other: 'That doesn’t look like a Word document. Choose a file ending in .docx.',
};

/**
 * Word document editor: a drop zone (or a blank page) until a document is
 * open, then a full-height, paged editor. Everything runs in the browser.
 */
export function DocEditor({ intro }: { intro?: ReactNode }) {
  const tone = useTone();
  const [doc, setDoc] = useState<OpenDoc | null>(null);
  const [error, setError] = useState<DocxCheck | 'read' | null>(null);

  async function handleFile(file: File) {
    setError(null);
    let buffer: ArrayBuffer;
    try {
      buffer = await file.arrayBuffer();
    } catch {
      setError('read');
      return;
    }
    const kind = checkDocx(new Uint8Array(buffer), file.name);
    if (kind !== 'docx') {
      setError(kind);
      return;
    }
    setDoc({ buffer, name: file.name });
    window.scrollTo({ top: 0 });
  }

  // A document sent from another tool (e.g. notes from Audio to Document).
  useEffect(() => {
    const file = takeHandoff('doc-editor');
    if (file) queueMicrotask(() => void handleFile(file));
  }, []);

  if (doc) {
    return <Workspace key={doc.name + (doc.buffer?.byteLength ?? 0)} doc={doc} onClose={() => setDoc(null)} />;
  }

  const message =
    error === 'read' ? 'This file couldn’t be read. Try choosing it again.' : error && error !== 'docx' ? MESSAGES[error] : '';

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      {intro}
      <FileDropZone
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        title="Choose a Word document or drop it here"
        hint=".docx files open instantly in your browser — nothing is uploaded"
        icon={<FileText strokeWidth={1.5} />}
        onFiles={([file]) => void handleFile(file)}
        onReject={(_, file) => void handleFile(file)}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button variant="secondary" icon={<FilePlus2 className="h-4 w-4" aria-hidden />} onClick={() => setDoc({ buffer: null, name: 'Document.docx' })}>
          Start a blank document
        </Button>
        <span className="text-sm text-slate-500">
          Have a PDF instead? Use the{' '}
          <Link href="/tools/pdf-editor" className={`font-semibold underline-offset-2 hover:underline ${tone.text}`}>
            PDF Editor
          </Link>{' '}
          or{' '}
          <Link href="/tools/document-converter?from=pdf&to=docx" className={`font-semibold underline-offset-2 hover:underline ${tone.text}`}>
            convert it to Word
          </Link>
          .
        </span>
      </div>
      <div className="mt-3 min-h-6">
        <ErrorBanner message={message} onDismiss={() => setError(null)} />
      </div>
    </div>
  );
}
