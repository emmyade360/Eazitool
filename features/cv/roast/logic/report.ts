import type { ATSResult } from '@/features/cv/server/ats-scorer';
import type { ImprovedBullet } from '@/features/cv/server/bullet-rewriter';

/** What /api/roast-cv/analyze returns for a CV. */
export interface RoastResult {
  text: string;
  wordCount: number;
  pages: number;
  sections: string[];
  atsScore: ATSResult;
  roleAnalysis: { matched: string[]; missing: string[]; score: number };
  roastSummary: string;
  improvedBullets: ImprovedBullet[];
}

/** The downloadable plain-text report. Never changes the uploaded CV. */
export function buildRoastReport(result: RoastResult): string {
  const { atsScore } = result;
  return [
    'EAZITOOL CV ROAST REPORT',
    '========================',
    '',
    `ATS score: ${atsScore.overallScore}/100`,
    `Estimated ATS pass rate: ${atsScore.estimatedPassRate}%`,
    `Pages reviewed: ${result.pages}`,
    `Words reviewed: ${result.wordCount}`,
    '',
    'ROAST SUMMARY',
    '-------------',
    result.roastSummary,
    '',
    'STRENGTHS',
    '---------',
    ...(atsScore.strengths.length > 0 ? atsScore.strengths.map((s) => `- ${s}`) : ['- No strengths were identified.']),
    '',
    'ISSUES AND RECOMMENDATIONS',
    '--------------------------',
    ...(atsScore.issues.length > 0
      ? atsScore.issues.map((issue) => `- [${issue.category.toUpperCase()}] ${issue.title}: ${issue.description}\n  Recommendation: ${issue.suggestion}`)
      : ['- No issues were identified.']),
    ...(result.improvedBullets.length > 0
      ? [
          '',
          'SUGGESTED BULLET REWRITES',
          '-------------------------',
          ...result.improvedBullets.map((b, i) => `${i + 1}. Original: ${b.original}\n   Suggested: ${b.improved}\n   Why: ${b.reasoning}`),
        ]
      : []),
    '',
    'NOTE: This report does not alter your uploaded CV. Apply any suggestions manually where appropriate.',
  ].join('\n');
}

/** "Strong", "Moderate" or "Needs work", with the colours used for it. */
export function scoreBand(score: number) {
  if (score >= 80) return { label: 'Strong', stroke: '#10b981', chip: 'bg-green-100 text-green-700' };
  if (score >= 60) return { label: 'Moderate', stroke: '#f59e0b', chip: 'bg-yellow-100 text-yellow-700' };
  return { label: 'Needs work', stroke: '#ef4444', chip: 'bg-red-100 text-red-700' };
}
