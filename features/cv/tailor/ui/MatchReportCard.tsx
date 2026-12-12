import { Card } from '@/components/ui/Card';
import type { MatchReport } from '../logic/job-match';

function level(pct: number) {
  return pct >= 70
    ? { text: 'text-green-600', bar: 'bg-green-500' }
    : pct >= 40
      ? { text: 'text-amber-600', bar: 'bg-amber-500' }
      : { text: 'text-red-500', bar: 'bg-red-500' };
}

function Terms({ title, terms, tone }: { title: string; terms: string[]; tone: 'missing' | 'matched' }) {
  const chip =
    tone === 'missing' ? 'bg-red-50 text-red-600 ring-red-100' : 'bg-green-50 text-green-700 ring-green-100';
  return (
    <div className="mt-5">
      <h3 className={`text-xs font-semibold ${tone === 'missing' ? 'text-red-600' : 'text-green-700'}`}>
        {title} ({terms.length})
      </h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {terms.map((term) => (
          <span key={term} className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${chip}`}>
            {term}
          </span>
        ))}
      </div>
    </div>
  );
}

/** How much of the advert's vocabulary the CV already uses, and what's missing. */
export function MatchReportCard({ report }: { report: MatchReport }) {
  const pct = Math.round(report.coverage * 100);
  const colour = level(pct);
  return (
    <Card title="Keyword coverage" aside={<span className={`text-2xl font-bold ${colour.text}`}>{pct}%</span>}>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${colour.bar}`} style={{ width: `${Math.max(4, pct)}%` }} />
      </div>
      {report.missing.length > 0 && (
        <>
          <Terms title="Missing from your CV" terms={report.missing} tone="missing" />
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Work the terms you genuinely have experience with into your CV wording — never claim skills you don&apos;t have.
          </p>
        </>
      )}
      {report.matched.length > 0 && <Terms title="Already covered" terms={report.matched} tone="matched" />}
    </Card>
  );
}
