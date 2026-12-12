import { describe, expect, it } from 'vitest';
import { buildRoastReport, scoreBand, type RoastResult } from './report';

const result: RoastResult = {
  text: 'cv',
  wordCount: 420,
  pages: 2,
  sections: ['Experience'],
  atsScore: {
    overallScore: 64,
    categoryScores: { format: 70, keywords: 50, structure: 60, content: 70, readability: 70 },
    issues: [{ category: 'critical', severity: 3, title: 'No email', description: 'Add one.', suggestion: 'Put it in the header.' }],
    strengths: ['Clear headings'],
    estimatedPassRate: 55,
  },
  roleAnalysis: { matched: [], missing: [], score: 0 },
  roastSummary: 'Solid, but generic.',
  improvedBullets: [{ original: 'Did sales', improved: 'Grew sales 20%', reasoning: 'Quantified' }],
};

describe('roast report', () => {
  it('lists score, issues and rewrites', () => {
    const report = buildRoastReport(result);
    expect(report).toContain('ATS score: 64/100');
    expect(report).toContain('- [CRITICAL] No email: Add one.');
    expect(report).toContain('1. Original: Did sales');
    expect(report).toContain('does not alter your uploaded CV');
  });

  it('bands scores', () => {
    expect(scoreBand(85).label).toBe('Strong');
    expect(scoreBand(60).label).toBe('Moderate');
    expect(scoreBand(10).label).toBe('Needs work');
  });
});
