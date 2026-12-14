'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, FilePen, RotateCcw, Sparkles, WandSparkles } from 'lucide-react';
import { DownloadButton } from '@/components/tool/ResultCard';
import { ErrorBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { Spinner } from '@/components/ui/Spinner';
import { handOff } from '@/lib/handoff';
import { cn } from '@/lib/utils';
import { parseResumeMarkdown } from '@/features/cv/shared/cv-document';
import type { RoastResult } from '../logic/report';
import { IMPROVE_STEPS, type ImproveResponse } from '../logic/improve';

const LOOKS = [
  { value: 'quiet-white', label: 'Classic', hint: 'Clean single column' },
  { value: 'minimal-grid', label: 'Modern', hint: 'Airy, clear sections' },
  { value: 'simply-serif', label: 'Serif', hint: 'Traditional, text-led' },
] as const;
type Look = (typeof LOOKS)[number]['value'];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Resolves with the promise's value, but not sooner than `ms`, so each step is seen. */
async function atLeast<T>(promise: Promise<T>, ms: number): Promise<T> {
  const [value] = await Promise.all([promise, wait(ms)]);
  return value;
}

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    return ((await res.json()) as { error?: string }).error || fallback;
  } catch {
    return fallback;
  }
}

interface Ready {
  improved: ImproveResponse;
  pdf: { url: string; name: string };
  docx: { url: string; name: string; file: File };
}

/**
 * "Fix it for me": the AI rewrites the reviewed CV (stronger bullets, honest
 * keywords, clean formatting), then both files are made before the download
 * buttons appear, with each stage shown as it happens.
 */
export function ImproveCv({ result, targetRole }: { result: RoastResult; targetRole: string }) {
  const router = useRouter();
  const [look, setLook] = useState<Look>('quiet-white');
  const [step, setStep] = useState(-1);
  const [ready, setReady] = useState<Ready | null>(null);
  const [error, setError] = useState('');
  const urls = useRef<string[]>([]);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const working = step >= 0 && !ready;

  async function exportAs(markdown: string, format: 'pdf' | 'docx', baseName: string) {
    const res = await fetch('/api/cv/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: markdown, templateId: look, format, fileBaseName: baseName }),
    });
    if (!res.ok) throw new Error(await readError(res, 'Your CV file couldn’t be made. Please try again.'));
    return res.blob();
  }

  async function run() {
    setError('');
    setReady(null);
    setStep(0);
    window.setTimeout(() => panel.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);

    // Steps 0–3 move on while the AI writes; they wait at step 3 until it's done.
    let writing = true;
    const ticker = (async () => {
      for (let i = 1; i <= 3; i++) {
        await wait(1700);
        if (!writing) return;
        setStep(i);
      }
    })();

    try {
      const res = await fetch('/api/roast-cv/improve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: result.text,
          targetRole: targetRole.trim() || undefined,
          issues: result.atsScore.issues.map((i) => ({ title: i.title, suggestion: i.suggestion })),
          missingKeywords: result.roleAnalysis.missing,
        }),
      });
      if (!res.ok) throw new Error(await readError(res, 'Your CV couldn’t be improved right now. Please try again.'));
      const improved = (await res.json()) as ImproveResponse;
      writing = false;
      await ticker;

      setStep(4);
      const name = parseResumeMarkdown(improved.markdown).header.name || 'My';
      const baseName = `${name} CV`.replace(/[\\/:*?"<>|]+/g, ' ').trim();
      const filesPromise = Promise.all([exportAs(improved.markdown, 'pdf', baseName), exportAs(improved.markdown, 'docx', baseName)]);
      await wait(900);
      setStep(5);
      const [pdf, docx] = await atLeast(filesPromise, 900);
      setStep(6);
      await wait(900);

      const pdfUrl = URL.createObjectURL(pdf);
      const docxUrl = URL.createObjectURL(docx);
      urls.current.push(pdfUrl, docxUrl);
      setReady({
        improved,
        pdf: { url: pdfUrl, name: `${baseName}.pdf` },
        docx: { url: docxUrl, name: `${baseName}.docx`, file: new File([docx], `${baseName}.docx`, { type: docx.type }) },
      });
      setStep(IMPROVE_STEPS.length);
    } catch (err) {
      writing = false;
      setStep(-1);
      setError(err instanceof Error ? err.message : 'Your CV couldn’t be improved right now. Please try again.');
    }
  }

  return (
    <div ref={panel} id="improve-cv" className="scroll-mt-24">
      {!working && !ready && (
        <Card className="border-violet-200 bg-gradient-to-br from-violet-50 via-white to-fuchsia-50">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
              <WandSparkles className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-bold text-slate-900">Let AI fix it for you</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                We’ll rewrite weak bullet points, work in the keywords recruiters search for (only where your experience backs them up), fix
                the issues above and clean up the formatting, then give you the finished CV as PDF and Word.
              </p>
            </div>
          </div>
          <p className="mb-2 mt-4 text-xs font-semibold text-slate-500">Look</p>
          <OptionGroup label="CV look" value={look} onChange={setLook} columns="grid-cols-3" options={LOOKS} />
          <Button size="lg" block className="mt-4" icon={<Sparkles className="h-4 w-4" aria-hidden />} onClick={() => void run()}>
            Improve my CV
          </Button>
          <div className="mt-3">
            <ErrorBanner message={error} onDismiss={() => setError('')} />
          </div>
        </Card>
      )}

      {working && <Preparing step={step} />}

      {ready && (
        <FinalCv
          ready={ready}
          onEdit={() => {
            handOff('doc-editor', ready.docx.file);
            router.push('/tools/doc-editor');
          }}
          onAgain={() => {
            setReady(null);
            setStep(-1);
          }}
        />
      )}
    </div>
  );
}

function Preparing({ step }: { step: number }) {
  const fraction = Math.min(1, (step + 1) / IMPROVE_STEPS.length);
  return (
    <Card className="animate-rise border-violet-200">
      <div role="status" aria-live="polite" aria-label={IMPROVE_STEPS[step]?.label}>
        <p className="text-sm font-bold text-slate-900">Improving your CV</p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-violet-100" aria-hidden>
          <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-[width] duration-700 ease-out" style={{ width: `${fraction * 100}%` }} />
        </div>
        <ol className="mt-4 space-y-2.5">
          {IMPROVE_STEPS.slice(0, step + 1).map((s, i) => {
            const done = i < step;
            return (
              <li key={s.id} className="animate-slide-up flex items-center gap-3 text-sm">
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                    done ? 'bg-emerald-500 text-white' : 'bg-violet-100 text-violet-600',
                  )}
                >
                  {done ? <Check key="done" className="animate-pop h-3.5 w-3.5" aria-hidden /> : <Spinner className="h-3.5 w-3.5" />}
                </span>
                <span className={cn(done ? 'text-slate-500' : 'text-sweep font-semibold')}>
                  {s.label}
                  {done ? '' : '…'}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}

function useCountUp(from: number, to: number, ms = 1100) {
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

function FinalCv({ ready, onEdit, onAgain }: { ready: Ready; onEdit: () => void; onAgain: () => void }) {
  const { improved } = ready;
  const score = useCountUp(improved.scoreBefore, improved.scoreAfter);
  const resume = useMemo(() => parseResumeMarkdown(improved.markdown), [improved.markdown]);
  return (
    <Card className="animate-rise border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-baseline gap-2" aria-label={`ATS score went from ${improved.scoreBefore} to ${improved.scoreAfter}`}>
          <span className="text-lg font-semibold text-slate-400 line-through decoration-2">{improved.scoreBefore}</span>
          <span className="text-4xl font-black tabular-nums text-emerald-600">{score}</span>
          <span className="text-sm font-semibold text-slate-500">/100 ATS score</span>
        </div>
        <p className="font-bold text-slate-900">Your improved CV is ready.</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <DownloadButton url={ready.pdf.url} name={ready.pdf.name} label="Download PDF" />
        <DownloadButton url={ready.docx.url} name={ready.docx.name} label="Download Word" variant="secondary" />
        <Button variant="secondary" icon={<FilePen className="h-4 w-4" aria-hidden />} onClick={onEdit}>
          Edit in Doc Editor
        </Button>
      </div>

      {improved.changes.length > 0 && (
        <div className="animate-rise mt-5" style={{ animationDelay: '200ms' }}>
          <h3 className="text-sm font-bold text-slate-800">What we changed</h3>
          <ul className="mt-2 space-y-1.5">
            {improved.changes.map((change, i) => (
              <li key={i} className="flex gap-2 text-sm text-slate-700">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                {change}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(improved.keywordsAdded.length > 0 || improved.keywordsSkipped.length > 0) && (
        <div className="animate-rise mt-5 space-y-2" style={{ animationDelay: '300ms' }}>
          {improved.keywordsAdded.length > 0 && (
            <p className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="font-semibold text-slate-800">Keywords added:</span>
              {improved.keywordsAdded.map((k) => (
                <span key={k} className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  {k}
                </span>
              ))}
            </p>
          )}
          {improved.keywordsSkipped.length > 0 && (
            <p className="text-xs text-slate-500">
              Left out because your CV doesn’t show them yet: {improved.keywordsSkipped.join(', ')}. Add them yourself if they’re true.
            </p>
          )}
        </div>
      )}

      <details className="animate-rise mt-5 rounded-xl border border-slate-200 bg-white" style={{ animationDelay: '400ms' }}>
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-800">Preview the new CV</summary>
        <div className="max-h-[28rem] overflow-y-auto border-t border-slate-100 px-5 py-4 text-sm leading-6 text-slate-700">
          <p className="text-lg font-bold text-slate-900">{resume.header.name}</p>
          {resume.header.tagline && <p className="text-slate-600">{resume.header.tagline}</p>}
          {resume.header.contacts.length > 0 && <p className="text-xs text-slate-500">{resume.header.contacts.join(' · ')}</p>}
          {resume.sections.map((section) => (
            <section key={section.title} className="mt-4">
              <h4 className="border-b border-slate-200 pb-1 text-xs font-bold uppercase tracking-wide text-violet-700">{section.title}</h4>
              {section.paragraphs.map((p, i) => (
                <p key={i} className="mt-1.5">
                  {p}
                </p>
              ))}
              {section.bullets.length > 0 && (
                <ul className="mt-1.5 list-disc pl-5">
                  {section.bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              )}
              {section.entries.map((entry, i) => (
                <div key={i} className="mt-2">
                  <p className="font-semibold text-slate-900">{entry.heading}</p>
                  {entry.meta && <p className="text-xs text-slate-500">{entry.meta}</p>}
                  <ul className="mt-1 list-disc pl-5">
                    {entry.bullets.map((b, j) => (
                      <li key={j}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ))}
        </div>
      </details>

      <p className="mt-4 text-xs text-slate-500">Written by AI from your CV. Read it through before you send it: you know your experience best.</p>
      <Button variant="ghost" size="sm" className="mt-2" icon={<RotateCcw className="h-4 w-4" aria-hidden />} onClick={onAgain}>
        Try a different look
      </Button>
    </Card>
  );
}
