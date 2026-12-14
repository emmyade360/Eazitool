'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Download, FilePen, FileText, Mail, RotateCcw, Target } from 'lucide-react';
import { useDownload } from '@/components/tool/DownloadProvider';
import { NigerianGuide } from '@/components/tool/NigerianGuide';
import { ErrorBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField, inputClass } from '@/components/ui/Field';
import { Spinner } from '@/components/ui/Spinner';
import { useTone } from '@/components/ui/ToneProvider';
import { filenameFromDisposition } from '@/lib/download';
import { handOff } from '@/lib/handoff';
import { readPdfPlainText } from '@/lib/pdf/pdfjs-browser';
import { responseError } from '@/lib/report-problem';
import { cn } from '@/lib/utils';
import { CV_TEMPLATE_META, parseResumeMarkdown } from '@/features/cv/shared/cv-document';
import { CvPdfPreview } from '@/features/cv/shared/CvPdfPreview';
import { matchCvToAdvert, type MatchReport } from '../logic/job-match';
import { MatchReportCard } from './MatchReportCard';

/** What /api/cv/tailor returns. */
interface Tailored {
  markdown: string;
  changes: string[];
  keywordsAdded: string[];
  keywordsSkipped: string[];
  matchBefore: number;
  matchAfter: number;
  matched: string[];
  stillMissing: string[];
}

/** Clean designs an ATS reads well, from the CV Builder's library. */
const DESIGNS = ['quiet-white', 'clean-line', 'minimal-grid', 'simply-serif', 'executive', 'boardroom-blue'] as const;

const STEPS = [
  'Reading the job advert',
  'Matching your experience to what it asks for',
  'Working in the advert’s keywords',
  'Polishing the wording',
] as const;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function readError(res: Response, fallback: string) {
  try {
    return ((await res.json()) as { error?: string }).error || fallback;
  } catch {
    return fallback;
  }
}

/**
 * CV Tailor: the person's CV and one job advert in; the CV rewritten for that
 * advert out, with the advert's keywords worked in wherever the CV backs them
 * up, ready to download as PDF or Word in a clean design.
 */
export function CvTailor() {
  const router = useRouter();
  const tone = useTone();
  const { download } = useDownload();
  const [cvText, setCvText] = useState('');
  const [advert, setAdvert] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [report, setReport] = useState<MatchReport | null>(null);
  const [step, setStep] = useState(-1);
  const [tailored, setTailored] = useState<Tailored | null>(null);
  const [design, setDesign] = useState<(typeof DESIGNS)[number]>('quiet-white');
  const [error, setError] = useState('');
  const resultRef = useRef<HTMLDivElement>(null);
  const working = step >= 0 && !tailored;

  async function readPdf(file: File) {
    setExtracting(true);
    setError('');
    try {
      const text = await readPdfPlainText(await file.arrayBuffer());
      if (text.length < 150) setError('Could not read text from this PDF: it may be a scan. Paste your CV text instead.');
      else setCvText(text);
    } catch {
      setError('Could not read this PDF. Paste your CV text instead.');
    } finally {
      setExtracting(false);
    }
  }

  async function tailor() {
    if (cvText.trim().length < 150 || advert.trim().length < 80) {
      setError('Paste your full CV and the full job advert first.');
      return;
    }
    setError('');
    setTailored(null);
    setReport(matchCvToAdvert(cvText, advert));
    setStep(0);
    window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);

    let writing = true;
    const ticker = (async () => {
      for (let i = 1; i < STEPS.length; i++) {
        await wait(1600);
        if (!writing) return;
        setStep(i);
      }
    })();
    try {
      const res = await fetch('/api/cv/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cvText, advert, jobTitle: jobTitle.trim() || undefined }),
      });
      if (!res.ok) throw new Error(await readError(res, 'Your CV couldn’t be tailored right now. Please try again.'));
      const result = (await res.json()) as Tailored;
      writing = false;
      await ticker;
      setStep(STEPS.length);
      setTailored(result);
    } catch (err) {
      writing = false;
      setStep(-1);
      setError(err instanceof Error ? err.message : 'Your CV couldn’t be tailored right now. Please try again.');
    }
  }

  const name = useMemo(() => (tailored ? parseResumeMarkdown(tailored.markdown).header.name || 'My' : 'My'), [tailored]);
  const baseName = `${name} CV ${jobTitle.trim() || 'tailored'}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();

  async function exportFile(format: 'pdf' | 'docx') {
    const res = await fetch('/api/cv/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: tailored!.markdown, templateId: design, format, fileBaseName: baseName }),
    });
    if (!res.ok) throw responseError(res.status, await readError(res, 'Your CV file couldn’t be made. Please try again.'));
    const blob = await res.blob();
    return { blob, name: filenameFromDisposition(res.headers.get('Content-Disposition'), `${baseName}.${format}`) };
  }

  function offer(format: 'pdf' | 'docx') {
    setError('');
    download({ tool: 'cv-tailor', prepare: () => exportFile(format) }).catch((err) =>
      setError(err instanceof Error ? err.message : 'Your CV file couldn’t be made. Please try again.'),
    );
  }

  async function editInDocEditor() {
    try {
      const { blob, name: file } = await exportFile('docx');
      handOff('doc-editor', new File([blob], file, { type: blob.type }));
      router.push('/tools/doc-editor');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The Word file couldn’t be made.');
    }
  }

  return (
    <div className="space-y-5">
      <NigerianGuide
        title="Why tailoring matters"
        english="Recruiters and ATS software compare your CV against each advert. One generic CV for 20 applications is the main reason strong candidates never hear back."
        pidgin="Recruiter dey compare your CV with the advert. If you dey send the same CV everywhere, na why dem no dey reply you."
      />

      <Card
        title={<label htmlFor="cv-text">1. Your CV</label>}
        aside={
          <label className={cn('inline-flex min-h-10 cursor-pointer items-center text-sm font-semibold hover:underline', tone.text)}>
            {extracting ? 'Reading PDF…' : 'Upload a PDF instead'}
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void readPdf(file);
                event.target.value = '';
              }}
            />
          </label>
        }
      >
        <textarea
          id="cv-text"
          rows={7}
          value={cvText}
          onChange={(event) => setCvText(event.target.value)}
          placeholder="Paste the full text of your CV here…"
          className={cn(inputClass, 'leading-6')}
        />
      </Card>

      <Card title={<label htmlFor="advert-text">2. The job advert</label>}>
        <textarea
          id="advert-text"
          rows={7}
          value={advert}
          onChange={(event) => setAdvert(event.target.value)}
          placeholder="Paste the whole advert: the role, responsibilities and requirements…"
          className={cn(inputClass, 'leading-6')}
        />
        <TextField
          className="mt-3"
          label="Job title"
          hint="Optional, used in the file name"
          value={jobTitle}
          onChange={(event) => setJobTitle(event.target.value)}
          placeholder="e.g. Sales Executive"
        />
      </Card>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <Button size="lg" block onClick={() => void tailor()} disabled={!cvText.trim() || !advert.trim() || extracting || working} icon={<Target className="h-4 w-4" aria-hidden />}>
        Tailor my CV to this job
      </Button>

      <div ref={resultRef} className="scroll-mt-24 space-y-5">
        {/* The instant keyword check shows while the CV is rewritten; the result then shows the before and after. */}
        {report && !tailored && <MatchReportCard report={report} />}

        {working && (
          <Card>
            <div role="status" aria-live="polite">
              <p className="text-sm font-bold text-slate-900">Tailoring your CV</p>
              <ol className="mt-3 space-y-2.5">
                {STEPS.slice(0, step + 1).map((label, i) => {
                  const done = i < step;
                  return (
                    <li key={label} className="animate-slide-up flex items-center gap-3 text-sm">
                      <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', done ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-700')}>
                        {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Spinner className="h-3.5 w-3.5" />}
                      </span>
                      <span className={done ? 'text-slate-500' : 'font-semibold text-slate-900'}>
                        {label}
                        {done ? '' : '…'}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </Card>
        )}

        {tailored && (
          <TailoredResult
            tailored={tailored}
            design={design}
            onDesign={setDesign}
            onDownload={offer}
            onEdit={() => void editInDocEditor()}
            onAgain={() => {
              setTailored(null);
              setStep(-1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </div>
    </div>
  );
}

function useCountUp(from: number, to: number, ms = 1000) {
  const [value, setValue] = useState(from);
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      setValue(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [from, to, ms]);
  return value;
}

function TailoredResult({
  tailored,
  design,
  onDesign,
  onDownload,
  onEdit,
  onAgain,
}: {
  tailored: Tailored;
  design: (typeof DESIGNS)[number];
  onDesign: (id: (typeof DESIGNS)[number]) => void;
  onDownload: (format: 'pdf' | 'docx') => void;
  onEdit: () => void;
  onAgain: () => void;
}) {
  const match = useCountUp(tailored.matchBefore, tailored.matchAfter);

  return (
    <div className="animate-rise space-y-5">
      <Card>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <div aria-label={`Keyword match went from ${tailored.matchBefore}% to ${tailored.matchAfter}%`}>
            <p className="text-sm font-semibold text-slate-500">Keyword match with the advert</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-lg font-semibold text-slate-400 line-through decoration-2">{tailored.matchBefore}%</span>
              <ArrowRight className="h-4 w-4 self-center text-slate-400" aria-hidden />
              <span className="text-4xl font-black tabular-nums text-emerald-600">{match}%</span>
            </p>
          </div>
          <p className="max-w-sm text-sm text-slate-600">Your CV now speaks the advert’s language. Read it through, then download it below.</p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
          <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-700" style={{ width: `${match}%` }} />
        </div>

        {tailored.keywordsAdded.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-semibold text-slate-800">Keywords worked in</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {tailored.keywordsAdded.map((k) => (
                <li key={k} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-100">
                  {k}
                </li>
              ))}
            </ul>
          </div>
        )}
        {tailored.keywordsSkipped.length > 0 && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
            <strong>Left out honestly:</strong> {tailored.keywordsSkipped.join(', ')}. Your CV doesn’t show these yet, so we didn’t claim them. Add them
            yourself only if they’re true.
          </p>
        )}
        {tailored.changes.length > 0 && (
          <details className="group mt-4">
            <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
              What we changed ({tailored.changes.length})
            </summary>
            <ul className="mt-1 space-y-1.5">
              {tailored.changes.map((change, i) => (
                <li key={i} className="flex gap-2 text-sm text-slate-700">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                  {change}
                </li>
              ))}
            </ul>
          </details>
        )}
      </Card>

      <Card title="3. Pick a design">
        <div role="radiogroup" aria-label="CV design" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {DESIGNS.map((id) => {
            const meta = CV_TEMPLATE_META[id];
            const chosen = design === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={chosen}
                onClick={() => onDesign(id)}
                className={cn(
                  'overflow-hidden rounded-xl border-2 bg-white text-left transition-colors',
                  chosen ? 'border-emerald-500' : 'border-slate-200 hover:border-slate-300',
                )}
              >
                <span className="block bg-slate-100 p-2">
                  <CvPdfPreview content={tailored.markdown} templateId={id} pages="first" lazy label={`Your tailored CV in ${meta.label}`} />
                </span>
                <span className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2 text-xs font-semibold text-slate-800">
                  {meta.label}
                  {chosen && <Check className="h-4 w-4 text-emerald-600" aria-hidden />}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
        <p className="border-b border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">Your tailored CV · {CV_TEMPLATE_META[design].label}, exactly as it will download</p>
        <div className="max-h-[70vh] overflow-y-auto bg-slate-100 p-3 sm:p-6">
          <CvPdfPreview content={tailored.markdown} templateId={design} label={`Your tailored CV in ${CV_TEMPLATE_META[design].label}`} className="mx-auto max-w-[820px]" />
        </div>
      </div>

      <Card title="4. Download">
        <div className="grid gap-2 sm:grid-cols-2">
          <Button size="lg" icon={<Download className="h-4 w-4" aria-hidden />} onClick={() => onDownload('pdf')}>
            Download PDF
          </Button>
          <Button size="lg" variant="secondary" icon={<FileText className="h-4 w-4" aria-hidden />} onClick={() => onDownload('docx')}>
            Download Word
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <Button variant="ghost" size="sm" icon={<FilePen className="h-4 w-4" aria-hidden />} onClick={onEdit}>
            Edit in Doc Editor
          </Button>
          <Link href="/tools/cover-letter-generator" className="inline-flex min-h-10 items-center gap-1.5 px-2 text-sm font-semibold text-slate-700 hover:text-slate-900">
            <Mail className="h-4 w-4" aria-hidden /> Write the cover letter
          </Link>
          <Button variant="ghost" size="sm" icon={<RotateCcw className="h-4 w-4" aria-hidden />} onClick={onAgain}>
            Tailor for another job
          </Button>
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-500">Rewritten by AI from your own CV. Read it before you send it: keep only what’s true of your experience.</p>
      </Card>
    </div>
  );
}
