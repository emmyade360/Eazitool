'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CloudUpload } from 'lucide-react';
import dynamic from 'next/dynamic';
import { FileDropZone } from '@/components/tool/FileDropZone';
import { ErrorBanner } from '@/components/tool/ToolStatus';
import { Skeleton } from '@/components/ui/Skeleton';
import { Spinner } from '@/components/ui/Spinner';
import { PdfPasswordError } from '../logic/open';
import { PdfWrongPasswordError, type OpenedPdf } from '../logic/pdfjs';
import { usePresetParam } from '@/lib/tasks/preset-context';
import { PasswordDialog } from './PasswordDialog';
import type { StartTool } from './Workspace';

const Workspace = dynamic(() => import('./Workspace').then((m) => m.Workspace), {
  ssr: false,
  loading: () => <WorkspaceSkeleton />,
});

export function WorkspaceSkeleton({ label = 'Loading editor…' }: { label?: string }) {
  return (
    <div className="flex h-[calc(100dvh-var(--topbar-h)-4rem)] flex-col bg-slate-100 md:h-[calc(100dvh-var(--topbar-h))]" role="status" aria-live="polite">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
        {Array.from({ length: 9 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-9" />
        ))}
        <Skeleton className="ml-auto h-9 w-28" />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-40 space-y-3 border-r border-slate-200 bg-white p-3 md:block">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="mx-auto h-36 w-28" />
          ))}
        </div>
        <div className="flex flex-1 flex-col items-center gap-4 p-6">
          <p className="flex items-center gap-2 text-sm font-medium text-slate-600">
            <Spinner /> {label}
          </p>
          <Skeleton className="aspect-[1/1.414] w-full max-w-2xl rounded-none" />
        </div>
      </div>
    </div>
  );
}

/** `?tool=` from old links, else the task page's preset. */
function readStartTool(preset: string | null): StartTool {
  const value = new URLSearchParams(window.location.search).get('tool') ?? preset;
  return value === 'sign' || value === 'fill' || value === 'edit' ? value : null;
}

interface Session {
  opened: OpenedPdf;
  bytes: Uint8Array;
  password?: string;
  name: string;
  startTool: StartTool;
}

/**
 * The PDF editor entry point: a drop zone until a file is chosen, then the
 * full-height workspace. `intro` is the server-rendered heading and copy,
 * shown only before a file is open.
 */
export function PdfEditor({ intro }: { intro?: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<{ bytes: Uint8Array; name: string; wrong: boolean } | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const presetTool = usePresetParam('pdf-editor', 'tool');

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  useEffect(() => () => void sessionRef.current?.opened.destroy(), []);

  async function open(bytes: Uint8Array, name: string, password?: string) {
    setOpening(true);
    setError('');
    try {
      const { openPdf } = await import('../logic/pdfjs');
      const opened = await openPdf(bytes, password);
      if (opened.pages.length === 0) throw new Error('empty');
      await session?.opened.destroy();
      setPending(null);
      setSession({ opened, bytes, password, name, startTool: readStartTool(presetTool) });
      window.scrollTo({ top: 0 });
    } catch (err) {
      if (err instanceof PdfPasswordError) {
        setPending({ bytes, name, wrong: err instanceof PdfWrongPasswordError });
      } else {
        setError('This file couldn’t be opened as a PDF. It may be damaged, or not really a PDF.');
      }
    } finally {
      setOpening(false);
    }
  }

  async function handleFile(file: File) {
    setError('');
    const bytes = new Uint8Array(await file.arrayBuffer());
    // Some phones report an empty MIME type; trust the file header instead.
    const header = new TextDecoder().decode(bytes.subarray(0, 1024));
    if (!header.includes('%PDF-')) {
      setError('That doesn’t look like a PDF. Choose a file ending in .pdf.');
      return;
    }
    await open(bytes, file.name);
  }

  if (session) {
    return (
      <Workspace
        key={`${session.name}-${session.opened.pages.length}-${session.bytes.length}`}
        opened={session.opened}
        bytes={session.bytes}
        password={session.password}
        fileName={session.name}
        startTool={session.startTool}
        onOpenAnother={() => {
          void session.opened.destroy();
          setSession(null);
        }}
      />
    );
  }

  if (opening && !pending) return <WorkspaceSkeleton label="Opening your PDF…" />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      {intro}
      <FileDropZone
        accept="application/pdf,.pdf"
        title="Choose a PDF or drop it here"
        hint="Opens instantly in your browser — nothing is uploaded"
        icon={<CloudUpload strokeWidth={1.5} />}
        onFiles={([file]) => void handleFile(file)}
        onReject={() => setError('That doesn’t look like a PDF. Choose a file ending in .pdf.')}
        disabled={opening}
      />
      {/* Kept outside the drop zone so the MIME check can't reject phones that report no type. */}
      <div className="mt-3 min-h-6">
        <ErrorBanner message={error} onDismiss={() => setError('')} />
      </div>
      <PasswordDialog
        open={pending !== null}
        wrong={pending?.wrong ?? false}
        busy={opening}
        onSubmit={(password) => pending && void open(pending.bytes, pending.name, password)}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
