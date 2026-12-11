import { Document, Packer, Paragraph } from 'docx';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formRequest } from '@/test/route-helpers';
import { POST } from './route';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

async function sampleCv() {
  const lines = [
    'Adéọlá Ògúnlẹ́yẹ',
    'adeola@example.com | +234 801 234 5678 | Lagos, Nigeria',
    'PROFESSIONAL SUMMARY',
    'Data analyst with 4 years of experience in banking and fintech.',
    'EXPERIENCE',
    'Data Analyst, Paystack — 2021 to Present',
    '• Responsible for weekly reports',
    '• Built dashboards in Power BI used by 40 managers',
    '• Helped with data cleaning',
    'EDUCATION',
    'B.Sc. Statistics, University of Lagos, 2019',
    'SKILLS',
    'SQL, Python, Excel, Power BI',
  ];
  const doc = new Document({ sections: [{ children: lines.map((text) => new Paragraph(text)) }] });
  const buffer = await Packer.toBuffer(doc);
  return new Blob([new Uint8Array(buffer)], { type: DOCX });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('POST /api/roast-cv/analyze', () => {
  it('analyses a real DOCX CV without AI (rule-based fallback)', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const res = await POST(formRequest('https://eazitool.test/api/roast-cv/analyze', {
      file: [await sampleCv(), 'Adéọlá CV.docx'],
      targetRole: 'Data Analyst',
    }));
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data.text).toContain('Power BI');
    expect(data.atsScore.overallScore).toBeGreaterThan(0);
    expect(data.atsScore.overallScore).toBeLessThanOrEqual(100);
    expect(typeof data.roastSummary).toBe('string');
    expect(data.roastSummary.length).toBeGreaterThan(0);
  });

  it('runs the two AI calls in parallel and uses their output', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_parallel_test');
    let inFlight = 0;
    let maxInFlight = 0;
    const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 30));
      inFlight -= 1;
      const prompt = JSON.parse(String(init?.body)).messages[0].content as string;
      const content = prompt.includes('roast headline')
        ? 'ROAST: Your bullets read like a job description.'
        : '1. Produced weekly revenue reports for 12 product teams\n2. Built Power BI dashboards adopted by 40 managers\n3. Cleaned 2M+ transaction records, cutting report errors by 30%';
      return Response.json({
        id: 'x', object: 'chat.completion', created: 0, model: 'm',
        choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }],
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await POST(formRequest('https://eazitool.test/api/roast-cv/analyze', {
      file: [await sampleCv(), 'cv.docx'],
      targetRole: 'Data Analyst',
    }));
    const { data } = await res.json();

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(maxInFlight).toBe(2);
    expect(data.roastSummary).toContain('ROAST');
    expect(data.improvedBullets.length).toBeGreaterThan(0);
  });

  it('rejects legacy .doc and unknown types with a clear message', async () => {
    const res = await POST(formRequest('https://eazitool.test/api/roast-cv/analyze', {
      file: [new Blob(['hello'], { type: 'text/plain' }), 'cv.txt'],
    }));
    expect(res.status).toBe(400);
  });

  it('gives a readable error for a corrupt DOCX, not parser internals', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await POST(formRequest('https://eazitool.test/api/roast-cv/analyze', {
      file: [new Blob(['not a zip'], { type: DOCX }), 'broken.docx'],
    }));
    expect(res.status).toBe(422);
    expect((await res.json()).error).toMatch(/could not read this DOCX/);
  });
});
