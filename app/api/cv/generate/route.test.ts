import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonRequest } from '@/test/route-helpers';
import { POST as generate } from './route';
import { POST as improveSummary } from '../improve-summary/route';
import { POST as generateTemplate } from '../generate-template/route';

/** Exactly the shape app/tools/cv-builder sends, with its default empty rows. */
const CLIENT_PAYLOAD = {
  name: 'Adéọlá Ògúnlẹ́yẹ', email: 'adeola@example.com', phone: '+234 801 234 5678',
  location: '', linkedin: '', website: '',
  sections: ['summary', 'experience', 'education', 'skills'],
  summary: 'Data analyst with 4 years in fintech.',
  experience: [{ company: 'Paystack', role: 'Data Analyst', duration: '2021 – Present', bullets: '• Built dashboards' }, { company: '', role: '', duration: '', bullets: '' }],
  education: [{ institution: 'University of Lagos', degree: 'B.Sc. Statistics', year: '2019' }],
  skills: 'SQL, Python',
  style: 'classic',
};

afterEach(() => vi.unstubAllEnvs());

describe('AI CV routes without a Groq key', () => {
  it.each([
    ['cv/generate', generate, CLIENT_PAYLOAD],
    ['cv/improve-summary', improveSummary, { summary: 'I am a hard worker', jobTitle: 'Analyst' }],
    ['cv/generate-template', generateTemplate, { content: '# Ada', templateId: 'harvard' }],
  ])('%s answers 503 with a readable message instead of crashing', async (_name, handler, body) => {
    vi.stubEnv('GROQ_API_KEY', '');
    const res = await handler(jsonRequest('https://eazitool.test/api/x', body));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/not available/i);
  });
});

describe('cv/generate input validation', () => {
  it.each([
    [{ ...CLIENT_PAYLOAD, sections: undefined }, /sections/],
    [{ ...CLIENT_PAYLOAD, name: '   ' }, /name is required/],
    [{ ...CLIENT_PAYLOAD, sections: ['hacking'] }, /sections/],
    [{ ...CLIENT_PAYLOAD, summary: 'x'.repeat(3001) }, /summary must be at most 3000/],
    [{ ...CLIENT_PAYLOAD, experience: 'not a list' }, /experience/],
    [{ ...CLIENT_PAYLOAD, style: 'gothic' }, /style/],
  ])('rejects bad input with a readable 400 (%#)', async (body, message) => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_should_not_be_called');
    const res = await generate(jsonRequest('https://eazitool.test/api/cv/generate', body));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(message);
  });

  it('rejects a body that is not JSON', async () => {
    const res = await generate(new (await import('next/server')).NextRequest('https://eazitool.test/api/cv/generate', {
      method: 'POST', body: '{not json', headers: { 'content-type': 'application/json', 'x-real-ip': 'bad-json-client' },
    }));
    expect(res.status).toBe(400);
  });

  it('sends a prompt built from the validated, trimmed fields', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_prompt_test');
    let prompt = '';
    vi.stubGlobal('fetch', vi.fn(async (_url: unknown, init?: RequestInit) => {
      prompt = JSON.parse(String(init?.body)).messages[0].content;
      return Response.json({ id: 'x', object: 'chat.completion', created: 0, model: 'm',
        choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: '# CV' } }] });
    }));
    const res = await generate(jsonRequest('https://eazitool.test/api/cv/generate', { ...CLIENT_PAYLOAD, name: '  Adéọlá  ' }));
    vi.unstubAllGlobals();
    expect(res.status).toBe(200);
    expect((await res.json()).variants[0].content).toBe('# CV');
    expect(prompt).toContain('Name: Adéọlá\n');
    expect(prompt).toContain('Paystack');
  });
});
