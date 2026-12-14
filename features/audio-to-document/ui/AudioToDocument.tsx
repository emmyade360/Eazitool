'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AudioLines, Copy, Download, FilePen, FileText, RotateCcw, Share2, Upload, X } from 'lucide-react';
import { FileDropZone } from '@/components/tool/FileDropZone';
import { ErrorBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SelectField } from '@/components/ui/Field';
import { useTone } from '@/components/ui/ToneProvider';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { baseName, formatBytes } from '@/lib/format';
import { handOff } from '@/lib/handoff';
import { useDownload } from '@/components/tool/DownloadProvider';
import { AudioReadError, FALLBACK_MAX_SECONDS, prepareAudio, type PreparedAudio } from '../logic/chunk-audio';
import { DOC_FORMATS, MAX_AUDIO_SECONDS, MAX_FILE_MB, SPOKEN_LANGUAGES, type DocFormat, type SpokenLanguage } from '../logic/formats';
import { blocksToText, documentTitle, parseMarkdown, type Block } from '../logic/markdown';
import { PipelineError, pieceCount, transcribe, writeDocument } from '../logic/pipeline';
import { transcriptParagraphs } from '../logic/split-transcript';
import { formatLength } from '../logic/time';
import { DocumentView } from './DocumentView';
import { Recorder } from './Recorder';

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const ACCEPT = 'audio/*,video/mp4,video/webm,video/quicktime,.mp3,.m4a,.wav,.ogg,.opus,.oga,.webm,.aac,.flac,.mp4,.mov';

type Stage =
  | { kind: 'pick' }
  | { kind: 'ready' }
  | { kind: 'reading' }
  | { kind: 'typing'; done: number; total: number; seconds: number; duration: number }
  | { kind: 'writing'; done: number; total: number }
  | { kind: 'done' };

interface Result {
  format: DocFormat;
  blocks: Block[];
  markdown: string;
}

function readError(error: unknown): string {
  if (error instanceof AudioReadError) {
    if (error.reason === 'too-long') return `This recording is ${formatLength(error.seconds)}. The limit is ${formatLength(MAX_AUDIO_SECONDS)} — trim it or split it into parts.`;
    if (error.reason === 'too-long-fallback')
      return `This browser can only handle recordings up to ${formatLength(FALLBACK_MAX_SECONDS)}. Open this page in Chrome to use longer recordings.`;
    if (error.reason === 'no-audio') return 'No sound was found in this file.';
    return 'This file’s audio couldn’t be read. Try an MP3, M4A, WAV or OGG file, or record on this page.';
  }
  if (error instanceof PipelineError) return error.message;
  return 'Something went wrong. Please try again.';
}

function transcriptMarkdown(pieces: string[], title: string): string {
  return [`# ${title}`, ...transcriptParagraphs(pieces)].join('\n\n');
}

/**
 * Audio to Document: record or upload, choose a document type, and get typed
 * notes, minutes, a summary, Q&A or a transcript. The audio is cut into small
 * pieces on the device; the typed transcript is kept so other formats can be
 * made from the same recording without typing it again.
 */
export function AudioToDocument() {
  const router = useRouter();
  const tone = useTone();
  const { download: offerDownload } = useDownload();
  const [source, setSource] = useState<'record' | 'upload'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<DocFormat>('notes');
  const [language, setLanguage] = useState<SpokenLanguage>('');
  const [stage, setStage] = useState<Stage>({ kind: 'pick' });
  const [error, setError] = useState('');
  const [waiting, setWaiting] = useState(0);
  const [pieces, setPieces] = useState<string[] | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [view, setView] = useState<'document' | 'transcript'>('document');
  const [notice, setNotice] = useState('');
  const abort = useRef<AbortController | null>(null);
  const audio = useRef<PreparedAudio | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const busy = stage.kind === 'reading' || stage.kind === 'typing' || stage.kind === 'writing';

  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  useEffect(() => () => {
    abort.current?.abort();
    audio.current?.dispose();
  }, []);

  const title = file ? baseName(file.name, 'Recording') : 'Recording';
  const transcriptBlocks = useMemo(() => (pieces ? parseMarkdown(transcriptMarkdown(pieces, `${title} — transcript`)) : []), [pieces, title]);

  function chooseFile(next: File) {
    setError('');
    setFile(next);
    setPieces(null);
    setResult(null);
    audio.current?.dispose();
    audio.current = null;
    setStage({ kind: 'ready' });
  }

  function reset() {
    abort.current?.abort();
    audio.current?.dispose();
    audio.current = null;
    setFile(null);
    setPieces(null);
    setResult(null);
    setError('');
    setStage({ kind: 'pick' });
  }

  async function run(targetFormat: DocFormat) {
    if (!file) return;
    setError('');
    setNotice('');
    const controller = new AbortController();
    abort.current = controller;
    const onWait = (seconds: number) => {
      setWaiting(seconds);
      window.setTimeout(() => setWaiting(0), seconds * 1000);
    };
    try {
      let typed = pieces;
      if (!typed) {
        setStage({ kind: 'reading' });
        const prepared = audio.current ?? (await prepareAudio(file, MAX_AUDIO_SECONDS));
        audio.current = prepared;
        const total = pieceCount(prepared.duration, prepared.encoding);
        typed = await transcribe(prepared, language, {
          total,
          signal: controller.signal,
          onWait,
          onProgress: (p) => setStage({ kind: 'typing', ...p, duration: prepared.duration }),
        });
        if (!typed.join(' ').trim()) throw new PipelineError('No speech was found in this recording. Check that it has someone talking and try again.');
        setPieces(typed);
        prepared.dispose();
        audio.current = null;
      }

      let markdown: string;
      if (targetFormat === 'transcript') {
        markdown = transcriptMarkdown(typed, `${title} — transcript`);
      } else {
        setStage({ kind: 'writing', done: 0, total: 1 });
        markdown = await writeDocument(typed.join('\n\n'), targetFormat, {
          signal: controller.signal,
          onWait,
          onProgress: (done, total) => setStage({ kind: 'writing', done, total }),
        });
      }
      setResult({ format: targetFormat, blocks: parseMarkdown(markdown), markdown });
      setFormat(targetFormat);
      setView('document');
      setStage({ kind: 'done' });
      top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      if (controller.signal.aborted) {
        setStage({ kind: pieces ? 'done' : 'ready' });
        return;
      }
      setError(readError(err));
      setStage({ kind: result ? 'done' : 'ready' });
    } finally {
      abort.current = null;
      setWaiting(0);
    }
  }

  const shown = view === 'transcript' ? transcriptBlocks : result?.blocks ?? [];
  const shownTitle = (view === 'transcript' ? `${title} — transcript` : documentTitle(shown)) || title;

  async function wordFile(): Promise<File> {
    const { blocksToDocx } = await import('../logic/to-docx');
    const blob = await blocksToDocx(shown, {
      title: shownTitle,
      note: view === 'transcript' ? undefined : 'Written from a recording with Eazitool. Check names, figures and dates before sharing.',
    });
    return new File([blob], `${baseName(shownTitle, 'Document').slice(0, 80)}.docx`, { type: DOCX_MIME });
  }

  async function downloadWord() {
    try {
      await offerDownload({
        tool: 'audio-to-document',
        prepare: async () => {
          const doc = await wordFile();
          return { blob: doc, name: doc.name };
        },
        onDownload: () => setNotice('Word download started'),
      });
    } catch {
      setError('Could not prepare the Word file. Try again.');
    }
  }

  async function downloadPdf() {
    try {
      await offerDownload({
        tool: 'audio-to-document',
        prepare: async () => {
          const { blocksToPdf } = await import('../logic/to-pdf');
          const bytes = await blocksToPdf(shown, {
            title: shownTitle,
            note: view === 'transcript' ? undefined : 'Written from a recording with Eazitool. Check names, figures and dates before sharing.',
          });
          return { blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }), name: `${baseName(shownTitle, 'Document').slice(0, 80)}.pdf` };
        },
        onDownload: () => setNotice('PDF download started'),
      });
    } catch {
      setError('Could not prepare the PDF. Try again, or download it as Word.');
    }
  }

  async function editInDocEditor() {
    handOff('doc-editor', await wordFile());
    router.push('/tools/doc-editor');
  }

  async function copyText() {
    await navigator.clipboard.writeText(blocksToText(shown));
    setNotice('Copied. Paste it into WhatsApp, an email or a document.');
  }

  async function share() {
    const text = blocksToText(shown);
    try {
      const doc = await wordFile();
      if (navigator.canShare?.({ files: [doc] })) {
        await navigator.share({ files: [doc], title: shownTitle });
        return;
      }
      await navigator.share({ title: shownTitle, text });
    } catch {
      // Cancelled by the user.
    }
  }

  if (stage.kind === 'done' && result) {
    const canShare = typeof navigator !== 'undefined' && 'share' in navigator;
    return (
      <div ref={top} className="space-y-4 scroll-mt-20">
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Show" className="flex rounded-xl border border-slate-200 bg-white p-1">
            {(['document', 'transcript'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={view === tab}
                onClick={() => setView(tab)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${view === tab ? tone.selected : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {tab === 'document' ? DOC_FORMATS.find((f) => f.id === result.format)!.label : 'Transcript'}
              </button>
            ))}
          </div>
          <Button variant="ghost" size="sm" icon={<RotateCcw className="h-4 w-4" aria-hidden />} onClick={reset} className="ml-auto">
            New recording
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button icon={<Download className="h-4 w-4" aria-hidden />} onClick={() => void downloadWord()}>
            Download Word
          </Button>
          <Button icon={<Download className="h-4 w-4" aria-hidden />} onClick={() => void downloadPdf()}>
            Download PDF
          </Button>
          <Button variant="secondary" icon={<FilePen className="h-4 w-4" aria-hidden />} onClick={() => void editInDocEditor()}>
            Edit in Doc Editor
          </Button>
          <Button variant="secondary" icon={<Copy className="h-4 w-4" aria-hidden />} onClick={() => void copyText()}>
            Copy text
          </Button>
          {canShare && (
            <Button variant="secondary" icon={<Share2 className="h-4 w-4" aria-hidden />} onClick={() => void share()}>
              Share
            </Button>
          )}
        </div>
        <p role="status" aria-live="polite" className="min-h-5 text-sm text-emerald-700">
          {notice}
        </p>
        <ErrorBanner message={error} onDismiss={() => setError('')} />

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-8">
          <DocumentView blocks={shown} />
        </div>
        {view === 'document' && result.format !== 'transcript' && (
          <p className="text-xs text-slate-500">Written by AI from the recording. Check names, figures and dates before you share it.</p>
        )}

          <Card title="Make something else from this recording">
          <p className="mb-3 text-sm text-slate-500">The recording is already typed, so this only takes a few seconds.</p>
          <OptionGroup
            label="Make instead"
            columns="grid-cols-2 sm:grid-cols-3"
            options={DOC_FORMATS.filter((f) => f.id !== result.format).map((f) => ({ value: f.id, label: f.label }))}
            value={'' as DocFormat}
            onChange={(next) => void run(next)}
          />
        </Card>
      </div>
    );
  }

  return (
    <div ref={top} className="space-y-4 scroll-mt-20">
      {!file && (
        <Card>
          <div role="tablist" aria-label="Audio source" className="mb-4 grid grid-cols-2 gap-2">
            {(
              [
                ['upload', 'Upload a recording', Upload],
                ['record', 'Record now', AudioLines],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={source === id}
                onClick={() => setSource(id)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold ${
                  source === id ? tone.selected : `border-slate-200 bg-white text-slate-700 ${tone.hover}`
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden /> {label}
              </button>
            ))}
          </div>
          {source === 'upload' ? (
            <FileDropZone
              accept={ACCEPT}
              title="Choose a recording or drop it here"
              hint="MP3, M4A, WAV, OGG, WhatsApp voice notes or a video — up to 2 hours"
              icon={<AudioLines strokeWidth={1.5} />}
              maxSizeMB={MAX_FILE_MB}
              kindLabel="an audio file"
              onError={setError}
              onFiles={([next]) => chooseFile(next)}
            />
          ) : (
            <Recorder onDone={chooseFile} onError={setError} />
          )}
        </Card>
      )}

      {file && (
        <Card
          title="Your recording"
          aside={
            !busy && (
              <button type="button" onClick={reset} className="flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
                <X className="h-4 w-4" aria-hidden /> Change
              </button>
            )
          }
        >
          <div className="flex items-center gap-3">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone.soft}`}>
              <FileText className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800">{file.name}</p>
              <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
            </div>
          </div>
          {/* Lets the user hear that it is the right file before typing it. */}
          <AudioPreview file={file} />
        </Card>
      )}

      {file && !busy && (
        <Card title="What should we make?">
          <OptionGroup
            label="Document type"
            columns="grid-cols-1 sm:grid-cols-2"
            options={DOC_FORMATS.map((f) => ({ value: f.id, label: f.label, hint: f.hint }))}
            value={format}
            onChange={setFormat}
          />
          <SelectField
            label="Language spoken"
            className="mt-4"
            value={language}
            onChange={(event) => setLanguage(event.target.value as SpokenLanguage)}
            hint="The document is written in English."
          >
            {SPOKEN_LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </SelectField>
          <Button size="lg" block className="mt-5" onClick={() => void run(format)}>
            Make my document
          </Button>
          <p className="mt-2 text-xs text-slate-500">
            The audio is cut into small pieces on your phone and sent only to be typed out. Nothing is stored.
          </p>
        </Card>
      )}

      {busy && <Progress stage={stage} waiting={waiting} onCancel={() => abort.current?.abort()} />}

      <ErrorBanner message={error} onDismiss={() => setError('')} />
    </div>
  );
}

function AudioPreview({ file }: { file: File }) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <audio controls preload="metadata" src={url} className="mt-3 w-full" aria-label="Play the recording" />;
}

function Progress({ stage, waiting, onCancel }: { stage: Stage; waiting: number; onCancel: () => void }) {
  const tone = useTone();
  let label = 'Reading the recording…';
  let fraction = 0.02;
  if (stage.kind === 'typing') {
    label =
      stage.total > 1
        ? `Typing the recording… ${formatLength(stage.seconds)} of ${formatLength(stage.duration)}`
        : 'Typing the recording…';
    fraction = 0.05 + 0.65 * (stage.done / stage.total);
  } else if (stage.kind === 'writing') {
    label = stage.total > 1 ? `Writing your document… part ${Math.min(stage.done + 1, stage.total)} of ${stage.total}` : 'Writing your document…';
    fraction = 0.72 + 0.26 * (stage.done / stage.total);
  }
  return (
    <Card>
      <div role="status" aria-live="polite">
        <p className="text-sm font-semibold text-slate-800">{label}</p>
        {waiting > 0 && <p className="mt-1 text-xs text-amber-700">The service is busy — trying again in {waiting} seconds…</p>}
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-label="Progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fraction * 100)}
      >
        <div className={`h-full rounded-full bg-current transition-[width] duration-500 ${tone.text}`} style={{ width: `${Math.round(fraction * 100)}%` }} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500">Keep this page open. Long recordings take a few minutes.</p>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </Card>
  );
}
