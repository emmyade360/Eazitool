import type { ReactNode } from 'react';
import { Download, Lightbulb, WandSparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils';
import { scoreBand, type RoastResult } from '../logic/report';

const CIRCUMFERENCE = 2 * Math.PI * 56;

const ISSUE_STYLES = {
  critical: { card: 'border-red-500 bg-red-50', chip: 'bg-red-100 text-red-700' },
  warning: { card: 'border-yellow-500 bg-yellow-50', chip: 'bg-yellow-100 text-yellow-700' },
  tip: { card: 'border-blue-500 bg-blue-50', chip: 'bg-blue-100 text-blue-700' },
} as const;

function ScoreCard({ result }: { result: RoastResult }) {
  const { overallScore, categoryScores, estimatedPassRate } = result.atsScore;
  const band = scoreBand(overallScore);
  return (
    <Card title="ATS score">
      <div className="mb-5 flex flex-col items-center gap-3">
        <div className="relative">
          <svg className="h-32 w-32 -rotate-90" aria-hidden>
            <circle cx="64" cy="64" r="56" stroke="#e2e8f0" strokeWidth="12" fill="none" />
            <circle
              cx="64"
              cy="64"
              r="56"
              stroke={band.stroke}
              strokeWidth="12"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE - (CIRCUMFERENCE * overallScore) / 100}
              className="transition-all duration-1000 ease-out"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-4xl font-bold text-slate-800">{overallScore}</span>
        </div>
        <span className={cn('rounded-full px-4 py-1 text-sm font-bold', band.chip)}>{band.label} ATS match</span>
      </div>
      <dl className="grid grid-cols-5 gap-2 text-center text-xs">
        {(Object.entries(categoryScores) as [string, number][]).map(([name, value]) => (
          <div key={name}>
            <dd className="text-lg font-bold text-slate-800">{value}</dd>
            <dt className="capitalize text-slate-500">{name}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 p-3 text-sm">
        <span className="text-slate-500">Estimated ATS pass rate</span>
        <span className="font-bold text-slate-800">{estimatedPassRate}%</span>
      </p>
    </Card>
  );
}

export function RoastResults({
  result,
  targetRole,
  onDownloadReport,
  improve,
}: {
  result: RoastResult;
  targetRole: string;
  onDownloadReport: () => void;
  /** The "fix it for me" panel, shown right after the issues it fixes. */
  improve?: ReactNode;
}) {
  const { issues, strengths } = result.atsScore;
  return (
    <div className="space-y-5">
      <Card title="The roast" className="border-red-200 bg-gradient-to-br from-red-50 to-rose-50">
        <p className="whitespace-pre-line text-sm leading-7 text-slate-700">{result.roastSummary}</p>
        {improve && (
          <a
            href="#improve-cv"
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-violet-600 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-violet-700"
          >
            <WandSparkles className="h-4 w-4" aria-hidden /> Fix it for me
          </a>
        )}
      </Card>

      <ScoreCard result={result} />

      {issues.length > 0 && (
        <Card title="Key issues to fix">
          <ul className="space-y-3">
            {issues.map((issue, idx) => (
              <li key={idx} className={cn('rounded-xl border-l-4 p-4', ISSUE_STYLES[issue.category].card)}>
                <span className={cn('inline-block rounded px-2 py-0.5 text-xs font-bold uppercase', ISSUE_STYLES[issue.category].chip)}>{issue.category}</span>
                <h3 className="mt-1 font-bold text-slate-800">{issue.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{issue.description}</p>
                <p className="mt-2 flex gap-1.5 text-sm font-medium text-slate-700">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden />
                  <span>Fix: {issue.suggestion}</span>
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {improve}

      {strengths.length > 0 && (
        <Card title="Strengths">
          <ul className="flex flex-wrap gap-2">
            {strengths.map((strength, idx) => (
              <li key={idx} className="rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-700">
                ✓ {strength}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {targetRole && result.roleAnalysis && (
        <Card title={`Role keyword match: ${targetRole}`} aside={<span className="font-bold text-slate-800">{result.roleAnalysis.score}%</span>}>
          <div className="mb-4 h-2 rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-red-500 transition-all" style={{ width: `${result.roleAnalysis.score}%` }} />
          </div>
          {result.roleAnalysis.matched.length > 0 && (
            <p className="mb-2 text-sm text-slate-600">
              <span className="text-xs font-bold text-green-700">✓ Found: </span>
              {result.roleAnalysis.matched.slice(0, 5).join(', ')}
            </p>
          )}
          {result.roleAnalysis.missing.length > 0 && (
            <p className="text-sm text-slate-600">
              <span className="text-xs font-bold text-red-700">✗ Missing: </span>
              {result.roleAnalysis.missing.slice(0, 5).join(', ')}
            </p>
          )}
        </Card>
      )}

      {result.improvedBullets.length > 0 && (
        <Card title="Suggested bullet rewrites">
          <p className="mb-4 text-sm text-slate-500">Review the suggested wording. Your uploaded CV is not changed.</p>
          <ol className="space-y-4">
            {result.improvedBullets.slice(0, 5).map((bullet, idx) => (
              <li key={idx} className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
                <div>
                  <p className="mb-1 text-xs font-bold text-red-500">BEFORE</p>
                  <p className="text-sm text-slate-600">{bullet.original}</p>
                </div>
                <div>
                  <p className="mb-1 text-xs font-bold text-green-600">AFTER</p>
                  <p className="text-sm text-slate-800">{bullet.improved}</p>
                  {bullet.reasoning && <p className="mt-2 text-xs text-slate-500">{bullet.reasoning}</p>}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <Button size="lg" block onClick={onDownloadReport} icon={<Download className="h-4 w-4" aria-hidden />}>
        Download CV report
      </Button>
    </div>
  );
}
