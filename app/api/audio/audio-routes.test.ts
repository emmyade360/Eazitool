import { afterEach, describe, expect, it, vi } from 'vitest';
import { formRequest, jsonRequest } from '@/test/route-helpers';
import { POST as transcribe } from './transcribe/route';
import { POST as document } from './document/route';

const URL_T = 'https://eazitool.test/api/audio/transcribe';
const URL_D = 'https://eazitool.test/api/audio/document';
const ogg = () => new Blob([new Uint8Array(2048)], { type: 'audio/ogg' });

// The Groq client is cached per key with the fetch it was built with, so each test uses its own key.
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function chatReply(content: string) {
  return Response.json({
    id: 'x',
    object: 'chat.completion',
    created: 0,
    model: 'm',
    choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }],
  });
}

describe('audio/transcribe', () => {
  it('answers 503 with a readable message when AI is not configured', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const res = await transcribe(formRequest(URL_T, { file: [ogg(), 'piece-1.ogg'], language: '' }));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/not available/i);
  });

  it.each([
    [{ language: 'en' }, 400, /No audio/],
    [{ file: [new Blob(['x'], { type: 'application/pdf' }), 'a.pdf'] as [Blob, string], language: '' }, 415, /Unsupported/],
    [{ file: [ogg(), 'a.ogg'] as [Blob, string], language: 'klingon' }, 400, /language/],
    [{ file: [new Blob([new Uint8Array(4 * 1024 * 1024 + 10)], { type: 'audio/ogg' }), 'big.ogg'] as [Blob, string], language: '' }, 413, /too large/],
  ])('rejects bad input (%#)', async (fields, status, message) => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_not_called');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const res = await transcribe(formRequest(URL_T, fields));
    expect(res.status).toBe(status);
    expect((await res.json()).error).toMatch(message);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('sends the piece, language and continuity prompt to the speech model and returns the text', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_test_0');
    let sent: FormData | null = null;
    let url = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        url = String(input instanceof Request ? input.url : input);
        sent = init?.body instanceof FormData ? init.body : await new Request(String(url), init).formData();
        return Response.json({ text: '  Good morning, class.  ' });
      }),
    );
    const res = await transcribe(formRequest(URL_T, { file: [ogg(), 'piece-1.ogg'], language: 'yo', prompt: 'Ẹ kú àárọ̀' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: 'Good morning, class.' });
    expect(url).toContain('/audio/transcriptions');
    expect(sent!.get('model')).toBe('whisper-large-v3-turbo');
    expect(sent!.get('language')).toBe('yo');
    expect(sent!.get('prompt')).toBe('Ẹ kú àárọ̀');
    expect(sent!.get('file')).toBeInstanceOf(Blob);
  });

  it('turns a provider rate limit into a 503 the page retries after', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_test_1');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: { message: 'Rate limit reached' } }), { status: 429, headers: { 'retry-after': '12', 'content-type': 'application/json' } })),
    );
    const res = await transcribe(formRequest(URL_T, { file: [ogg(), 'piece-1.ogg'], language: '' }));
    expect(res.status).toBe(503);
    expect(res.headers.get('retry-after')).toBe('12');
    expect((await res.json()).busy).toBe(true);
  });
});

describe('audio/document', () => {
  it.each([
    [{ format: 'essay', text: 'x'.repeat(50) }, 400],
    [{ format: 'transcript', text: 'x'.repeat(50) }, 400],
    [{ format: 'notes', text: 'hi' }, 422],
    [{ format: 'notes', text: 'x'.repeat(40_001) }, 413],
    [{ format: 'notes', text: 'x'.repeat(50), part: 3, total: 2 }, 400],
    [{ format: 'notes', text: 'x'.repeat(50), merge: true }, 400],
  ])('rejects bad input (%#)', async (body, status) => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_not_called');
    vi.stubGlobal('fetch', vi.fn());
    const res = await document(jsonRequest(URL_D, body));
    expect(res.status).toBe(status);
  });

  it('writes minutes for a short recording and strips a code fence', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_test_2');
    let prompt = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        prompt = JSON.parse(String(init?.body)).messages[0].content;
        return chatReply('```markdown\n# Estate meeting\n## Decisions\n1. Fix the gate\n```');
      }),
    );
    const res = await document(jsonRequest(URL_D, { format: 'minutes', text: 'We agreed that Tunde will fix the gate by Friday.' }));
    expect(res.status).toBe(200);
    expect((await res.json()).markdown).toBe('# Estate meeting\n## Decisions\n1. Fix the gate');
    expect(prompt).toContain('MEETING MINUTES');
    expect(prompt).toContain('Tunde will fix the gate');
  });

  it('writes each part of a long recording as notes, then merges other formats', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_test_3');
    const prompts: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        prompts.push(JSON.parse(String(init?.body)).messages[0].content);
        return chatReply('## Topic\n- point');
      }),
    );
    const part = await document(jsonRequest(URL_D, { format: 'summary', text: 'Part two of the lecture text here.', part: 1, total: 3 }));
    expect(part.status).toBe(200);
    expect(prompts[0]).toContain('DETAILED STUDY NOTES');
    expect(prompts[0]).toContain('part 2 of 3');
    const merged = await document(jsonRequest(URL_D, { format: 'summary', text: '## Topic\n- point\n\n## Topic 2\n- more', merge: true }));
    expect(merged.status).toBe(200);
    expect(prompts[1]).toContain('<<<NOTES>>>');
    expect(prompts[1]).toContain('SUMMARY');
  });
});
