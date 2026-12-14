import { describe, expect, it } from 'vitest';
import { jsonRequest } from '@/test/route-helpers';
import { POST } from './route';

const URL_P = 'https://eazitool.test/api/cv/preview';
const CV = 'Ngozi Okafor\nCustomer Service Officer\nngozi@example.com\n\n## Work Experience\n**Customer Service Officer** | Kobo Foods Ltd | 2021 - Present\n- Answered 60+ calls a day';

describe('cv/preview', () => {
  it('returns the same kind of PDF the download makes, inline', async () => {
    const res = await POST(jsonRequest(URL_P, { content: CV, templateId: 'quiet-white' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/pdf');
    expect(res.headers.get('Content-Disposition')).toBe('inline');
    expect(Buffer.from(await res.arrayBuffer()).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('refuses unknown designs and empty CVs', async () => {
    expect((await POST(jsonRequest(URL_P, { content: CV, templateId: 'harvard' }))).status).toBe(400);
    expect((await POST(jsonRequest(URL_P, { content: ' ', templateId: 'quiet-white' }))).status).toBe(400);
  });
});
