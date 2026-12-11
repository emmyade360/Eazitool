import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonRequest } from '@/test/route-helpers';
import { POST as generate } from './route';
import { POST as improveSummary } from '../improve-summary/route';
import { POST as generateTemplate } from '../generate-template/route';

afterEach(() => vi.unstubAllEnvs());

describe('AI CV routes without a Groq key', () => {
  it.each([
    ['cv/generate', generate, { name: 'Ada', email: 'a@b.c', phone: '1', experience: 'x', education: 'y', skills: 'z' }],
    ['cv/improve-summary', improveSummary, { summary: 'I am a hard worker', jobTitle: 'Analyst' }],
    ['cv/generate-template', generateTemplate, { content: '# Ada', templateId: 'harvard' }],
  ])('%s answers 503 with a readable message instead of crashing', async (_name, handler, body) => {
    vi.stubEnv('GROQ_API_KEY', '');
    const res = await handler(jsonRequest('https://eazitool.test/api/x', body));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/not available/i);
  });
});
