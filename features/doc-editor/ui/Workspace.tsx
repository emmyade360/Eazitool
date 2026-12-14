'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Download, FileDown, Printer } from 'lucide-react';
import { DocxEditor, createEmptyDocument, type DocxEditorRef } from '@heyirisai/docx-editor-react';
import '@heyirisai/docx-editor-react/styles.css';
import { Button } from '@/components/ui/Button';
import { useDownload } from '@/components/tool/DownloadProvider';
import { docxFileName } from '../logic/names';
import type { OpenDoc } from './DocEditor';

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** The paged Word editor with Eazitool's own download and print actions. */
export function Workspace({ doc, onClose }: { doc: OpenDoc; onClose: () => void }) {
  const editorRef = useRef<DocxEditorRef>(null);
  const { download: offerDownload } = useDownload();
  const [name, setName] = useState(doc.name);
  const [dirty, setDirty] = useState(doc.buffer === null);
  const [saving, setSaving] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [failed, setFailed] = useState('');
  const blank = useMemo(() => (doc.buffer ? null : createEmptyDocument()), [doc.buffer]);
  // A Letter/A4 page is about 816 CSS px wide; on a phone, start fitted to the screen.
  const [initialZoom] = useState(() => Math.min(1, Math.max(0.4, Math.round(((window.innerWidth - 24) / 816) * 100) / 100)));
  // The editor reports one change while laying out the file it just opened.
  const settled = useRef(false);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      settled.current = true;
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  async function download() {
    const editor = editorRef.current;
    if (!editor) return;
    setSaving(true);
    setFailed('');
    try {
      await offerDownload({
        tool: 'doc-editor',
        prepare: async () => {
          const buffer = await editor.save();
          if (!buffer) throw new Error('Empty document');
          return { blob: new Blob([buffer], { type: DOCX_MIME }), name: docxFileName(name) };
        },
        onDownload: () => {
          setDirty(false);
          setNotice('Word download started');
        },
      });
    } catch {
      setFailed('The document couldn’t be saved. Try again, or copy your text into a new document.');
    } finally {
      setSaving(false);
    }
  }

  async function downloadPdf() {
    const root = document.querySelector<HTMLElement>('[data-doc-editor]');
    if (!root || pdfProgress) return;
    setFailed('');
    setPdfProgress('Preparing…');
    try {
      await offerDownload({
        tool: 'doc-editor',
        prepare: async () => {
          const { pagesToPdf } = await import('@/lib/pdf/pages-to-pdf');
          const title = docxFileName(name).replace(/\.docx$/, '');
          const bytes = await pagesToPdf(root, {
            title,
            onProgress: (step, done, total) =>
              setPdfProgress(step === 'pages' ? `Page ${done} of ${total}…` : step === 'fonts' ? 'Adding fonts…' : 'Writing PDF…'),
          });
          return { blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }), name: `${title}.pdf` };
        },
        onDownload: () => setNotice('PDF download started'),
      });
    } catch (err) {
      console.error('[doc-editor] PDF export failed', err);
      setFailed('The PDF couldn’t be made. Try Print and choose “Save as PDF”, or download it as Word.');
    } finally {
      setPdfProgress(null);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-var(--topbar-h)-4rem)] flex-col bg-slate-100 md:h-[calc(100dvh-var(--topbar-h))]">
      <p role="status" aria-live="polite" className="sr-only">
        {notice}
      </p>
      {failed && (
        <p role="alert" className="border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          {failed}
        </p>
      )}
      <div className="min-h-0 flex-1" data-doc-editor>
        <DocxEditor
          ref={editorRef}
          documentBuffer={doc.buffer}
          document={blank}
          documentName={name}
          onDocumentNameChange={setName}
          showFileOpen={false}
          // One title row: the editor's own, with our back, print and download in it.
          renderLogo={() => (
            <button
              type="button"
              onClick={() => {
                if (!dirty || window.confirm('Open another document? Changes you haven’t downloaded will be lost.')) onClose();
              }}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              title="Open a different document"
              aria-label="Open a different document"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
            </button>
          )}
          renderTitleBarRight={() => (
            <div className="flex items-center gap-2 pr-1">
              {/* Plain classes only: the editor's own stylesheet overrides .hidden inside it. */}
              {dirty && <span className="whitespace-nowrap text-xs text-slate-400">Not downloaded</span>}
              <Button variant="ghost" size="sm" icon={<Printer className="h-4 w-4" aria-hidden />} onClick={() => editorRef.current?.print()} title="Print" aria-label="Print" />
              <Button
                variant="secondary"
                size="sm"
                loading={pdfProgress !== null}
                loadingText={pdfProgress}
                icon={<FileDown className="h-4 w-4" aria-hidden />}
                onClick={() => void downloadPdf()}
                title="Download as PDF"
              >
                <span aria-hidden className="sm:hidden">PDF</span>
                <span className="sr-only sm:not-sr-only">Download PDF</span>
              </Button>
              <Button size="sm" loading={saving} loadingText="Saving…" icon={<Download className="h-4 w-4" aria-hidden />} onClick={() => void download()} title="Download as Word">
                <span aria-hidden className="sm:hidden">Word</span>
                <span className="sr-only sm:not-sr-only">Download Word</span>
              </Button>
            </div>
          )}
          showHelpMenu={false}
          mode="editing"
          initialZoom={initialZoom}
          author="Eazitool user"
          onChange={() => {
            if (settled.current) setDirty(true);
          }}
          onError={() => setFailed('Part of this document couldn’t be shown. You can still edit and download it.')}
          className="h-full"
          style={{ height: '100%' }}
        />
      </div>
    </div>
  );
}
