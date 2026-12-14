import { describe, expect, it } from 'vitest';
import { analyzeCV } from './ats-scorer';

const STRONG_CV = `Chiamaka Obi
Data Analyst | SQL, Python, Power BI
chiamaka.obi@example.com | +234 803 000 0000 | Lagos, Nigeria

PROFILE
Data analyst with 4 years in fintech, turning payment data into decisions for product and risk teams.

EXPERIENCE
Data Analyst | Paystack
Jan 2022 to Present
- Built a fraud dashboard that cut chargeback losses by 18% in six months.
- Automated weekly settlement reports, saving the finance team 10 hours a week.
- Led a team of 3 analysts on the merchant churn model, improving retention by 7%.

Junior Analyst | Interswitch
Jun 2020 to Dec 2021
- Cleaned and modelled 2 million transaction records for the card issuing team.
- Delivered 25 ad-hoc analyses for product managers with SQL and Python.

EDUCATION
B.Sc. Statistics, University of Lagos, 2019

SKILLS
SQL, Python, pandas, Power BI, Excel, statistics, A/B testing, data visualisation, communication`;

describe('analyzeCV', () => {
  it('scores a strong CV highly: the overall score is the sum of the category scores', () => {
    const result = analyzeCV(STRONG_CV, 1);
    const sum = Object.values(result.categoryScores).reduce((a, b) => a + b, 0);
    expect(result.overallScore).toBe(Math.min(100, sum));
    expect(result.overallScore).toBeGreaterThanOrEqual(80);
  });

  it('recognises Nigerian and other African locations', () => {
    for (const place of ['Lagos, Nigeria', 'Abuja', 'Port Harcourt', 'Nairobi, Kenya', 'Accra', 'Open to relocation']) {
      const text = STRONG_CV.replace('Lagos, Nigeria', place);
      expect(analyzeCV(text, 1).issues.map((i) => i.title), place).not.toContain('Missing Location');
    }
    const nowhere = STRONG_CV.replace(' | Lagos, Nigeria', '').replace('University of Lagos', 'State University');
    expect(analyzeCV(nowhere, 1).issues.map((i) => i.title)).toContain('Missing Location');
  });

  it('never gives a pass rate above the score, and does not praise sections it reports missing', () => {
    const weak = STRONG_CV.replace(/EDUCATION[\s\S]*?SKILLS/, 'SKILLS');
    const result = analyzeCV(weak, 1);
    expect(result.estimatedPassRate).toBeLessThanOrEqual(result.overallScore);
    expect(result.issues.map((i) => i.title)).toContain('Missing Education Section');
    expect(result.strengths).not.toContain('Well-structured with all essential sections');
  });
});
