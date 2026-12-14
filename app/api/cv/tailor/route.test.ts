import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonRequest } from '@/test/route-helpers';
import { POST } from './route';

const URL_T = 'https://eazitool.test/api/cv/tailor';
const CV = `Ngozi Okafor\nngozi@example.com | Lagos\nPROFILE\nCustomer service officer.\nEXPERIENCE\nCustomer Service Officer | Kobo Foods\n- Answered calls and WhatsApp messages from customers.\n- Logged complaints in Excel and followed up deliveries.\nSKILLS\nExcel, customer care\n`;
const ADVERT = `We are hiring a Customer Experience Associate in Ikeja. Requirements: customer service experience, Zendesk, CRM, Excel, complaint resolution, excellent communication skills. You will handle WhatsApp, calls and email.`;

function stubGroq(content: string, seen: { prompt: string }) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: unknown, init?: RequestInit) => {
      seen.prompt = JSON.parse(String(init?.body)).messages[0].content;
      return Response.json({ id: 'x', object: 'chat.completion', created: 0, model: 'm', choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }] });
    }),
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('cv/tailor', () => {
  it('asks for the full CV and advert', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_not_called');
    vi.stubGlobal('fetch', vi.fn());
    expect((await POST(jsonRequest(URL_T, { cvText: 'short', advert: ADVERT }))).status).toBe(422);
    expect((await POST(jsonRequest(URL_T, { cvText: CV, advert: 'short' }))).status).toBe(422);
  });

  it('answers 503 when AI is not configured', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    expect((await POST(jsonRequest(URL_T, { cvText: CV, advert: ADVERT }))).status).toBe(503);
  });

  it('rewrites the CV for the advert and reports the keyword match before and after', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_tailor_ok');
    const seen = { prompt: '' };
    stubGroq(
      '=== CV ===\nNgozi Okafor\nCustomer Experience Associate\nngozi@example.com\nLagos\n## Profile\nCustomer service professional with complaint resolution experience across WhatsApp, calls and email.\n## Experience\n**Customer Service Officer | Kobo Foods**\n- Handled customer calls, WhatsApp and email with excellent communication skills.\n- Logged and resolved complaints in Excel (complaint resolution).\n## Skills\n- Excel, customer service, communication skills\n=== CHANGES ===\n- Led the profile with customer experience\n=== KEYWORDS ADDED ===\ncomplaint resolution, communication skills\n=== KEYWORDS SKIPPED ===\nZendesk, CRM',
      seen,
    );
    const res = await POST(jsonRequest(URL_T, { cvText: CV.repeat(2), advert: ADVERT, jobTitle: 'Customer Experience Associate' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    // The advert goes to the model as untrusted data, with the keywords the CV lacks.
    expect(seen.prompt).toContain('<<<ADVERT>>>');
    expect(seen.prompt).toContain("use the advert's exact wording");
    expect(seen.prompt).toMatch(/missing: .*zendesk/i);
    expect(body.markdown).toMatch(/^Ngozi Okafor/);
    expect(body.keywordsAdded).toEqual(['complaint resolution', 'communication skills']);
    expect(body.keywordsSkipped).toEqual(['Zendesk', 'CRM']);
    expect(body.matchAfter).toBeGreaterThan(body.matchBefore);
    expect(body.stillMissing.map((k: string) => k.toLowerCase())).toEqual(expect.arrayContaining(['zendesk']));
  });
});
