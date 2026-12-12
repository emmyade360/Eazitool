'use client';

import { useState } from 'react';
import { Copy } from 'lucide-react';
import { NigerianGuide } from '@/components/tool/NigerianGuide';
import { ErrorBanner, LoadingBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { inputClass } from '@/components/ui/Field';
import { useTone } from '@/components/ui/ToneProvider';
import { readPdfPlainText } from '@/lib/pdf/pdfjs-browser';
import { cn } from '@/lib/utils';
import { matchCvToAdvert, type MatchReport } from '../logic/job-match';
import { MatchReportCard } from './MatchReportCard';

interface AiSections {
  summary: string;
  bullets: string;
  letter: string;
  questions: string;
}

const AI_SECTION_TITLES: [keyof AiSections, string][] = [
  ['summary', 'Tailored professional summary'],
  ['bullets', 'Bullet point suggestions'],
  ['letter', 'Application letter draft'],
  ['questions', 'Likely interview questions'],
];

export function CvTailor() {
  const [cvText, setCvText] = useState('');
  const [advert, setAdvert] = useState('');
  const [report, setReport] = useState<MatchReport | null>(null);
  const [aiSections, setAiSections] = useState<AiSections | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiUnavailable, setAiUnavailable] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');
  const tone = useTone();

  async function extractCvFromPdf(file: File) {
    setExtracting(true);
    setError('');
    try {
      const text = await readPdfPlainText(await file.arrayBuffer());
      if (text.length < 100) setError('Could not read text from this PDF — it may be a scan. Paste your CV text instead.');
      else setCvText(text);
    } catch {
      setError('Could not read this PDF. Paste your CV text instead.');
    } finally {
      setExtracting(false);
    }
  }

  function analyse() {
    if (cvText.trim().length < 100 || advert.trim().length < 50) {
      setError('Paste both your CV text and the full job advert first.');
      return;
    }
    setError('');
    setAiSections(null);
    setAiUnavailable(false);
    setReport(matchCvToAdvert(cvText, advert));
  }

  async function tailorWithAi() {
    if (!report) return;
    setAiLoading(true);
    setAiUnavailable(false);
    try {
      const res = await fetch('/api/cv/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ cvText, advert, missingKeywords: report.missing }),
      });
      const payload = await res.json();
      if (res.ok && payload.ok && payload.source === 'ai') setAiSections(payload.sections);
      else setAiUnavailable(true);
    } catch {
      setAiUnavailable(true);
    } finally {
      setAiLoading(false);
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
        title={<label htmlFor="cv-text">Your CV</label>}
        aside={
          <label className={cn('cursor-pointer text-xs font-semibold hover:underline', tone.text)}>
            {extracting ? 'Reading PDF...' : 'Upload CV PDF instead'}
            <input
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void extractCvFromPdf(file);
                event.target.value = '';
              }}
            />
          </label>
        }
      >
        <textarea
          id="cv-text"
          name="cv-text"
          rows={7}
          value={cvText}
          onChange={(event) => setCvText(event.target.value)}
          placeholder="Paste the full text of your CV here..."
          className={cn(inputClass, 'leading-6')}
        />
      </Card>

      <Card title={<label htmlFor="advert-text">The job advert</label>}>
        <textarea
          id="advert-text"
          name="advert-text"
          rows={7}
          value={advert}
          onChange={(event) => setAdvert(event.target.value)}
          placeholder="Paste the full job advert, including requirements and responsibilities..."
          className={cn(inputClass, 'leading-6')}
        />
      </Card>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <Button size="lg" block onClick={analyse} disabled={!cvText.trim() || !advert.trim() || extracting}>
        Compare CV against advert
      </Button>

      {report && (
        <>
          <MatchReportCard report={report} />

          {!aiSections && (
            <Card title="Tailor it with AI">
              <p className="text-xs leading-5 text-slate-500">
                Get a rewritten summary, bullet suggestions based only on your real experience, a matching application letter, and likely
                interview questions. Needs internet.
              </p>
              {aiUnavailable && (
                <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                  AI tailoring is not available right now — the keyword analysis above still shows you exactly what to work into your CV.
                </p>
              )}
              <Button variant="secondary" className="mt-3" onClick={tailorWithAi} loading={aiLoading} loadingText="Tailoring...">
                Tailor my CV to this advert
              </Button>
            </Card>
          )}

          {aiLoading && <LoadingBanner messages={['Rewriting your summary...', 'Aligning bullets to the advert...', 'Drafting your letter...']} />}

          {aiSections && (
            <div className="space-y-4">
              {AI_SECTION_TITLES.filter(([key]) => aiSections[key]).map(([key, title]) => (
                <Card
                  key={key}
                  title={title}
                  aside={
                    <Button variant="secondary" size="sm" icon={<Copy className="h-3.5 w-3.5" aria-hidden />} onClick={() => navigator.clipboard?.writeText(aiSections[key])}>
                      Copy
                    </Button>
                  }
                >
                  <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">{aiSections[key]}</p>
                </Card>
              ))}
              <p className="px-1 text-xs leading-5 text-slate-500">
                Review every suggestion before using it — only keep claims that are true of your actual experience.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
