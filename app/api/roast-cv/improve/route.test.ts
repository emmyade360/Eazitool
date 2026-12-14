import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonRequest } from '@/test/route-helpers';
import { POST } from './route';

const URL_I = 'https://eazitool.test/api/roast-cv/improve';
const CV_TEXT = `Chiamaka Obi\nchiamaka.obi@example.com | Lagos, Nigeria\nPROFILE\nAnalyst.\nEXPERIENCE\nData Analyst | Paystack\n- Made dashboards for the team that were used a lot.\n- Did reports every week for finance.\nSKILLS\nSQL, Python, Excel\n`.repeat(2);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('roast-cv/improve', () => {
  it('answers 503 with a readable message when AI is not configured', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const res = await POST(jsonRequest(URL_I, { text: CV_TEXT }));
    expect(res.status).toBe(503);
  });

  it.each([
    [{ text: 'too short' }, 422],
    [{ text: 'x'.repeat(20_001) }, 413],
  ])('rejects bad input (%#)', async (body, status) => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_not_called');
    vi.stubGlobal('fetch', vi.fn());
    expect((await POST(jsonRequest(URL_I, body))).status).toBe(status);
  });

  it('returns the rewritten CV with what changed and the score before and after', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_improve_ok');
    let prompt = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        prompt = JSON.parse(String(init?.body)).messages[0].content;
        return Response.json({
          id: 'x',
          object: 'chat.completion',
          created: 0,
          model: 'm',
          choices: [
            {
              index: 0,
              finish_reason: 'stop',
              message: {
                role: 'assistant',
                content:
                  '=== CV ===\nChiamaka Obi\nData Analyst\nchiamaka.obi@example.com\nLagos, Nigeria\n## Profile\nData analyst building dashboards for finance teams.\n## Experience\n**Data Analyst | Paystack**\n2022 to Present\n- Built dashboards used weekly by the finance team.\n## Education\nB.Sc. Statistics\n## Skills\n- Tools: SQL, Python, Excel\n=== CHANGES ===\n- Rewrote bullets\n=== KEYWORDS ADDED ===\nSQL\n=== KEYWORDS SKIPPED ===\nnone',
              },
            },
          ],
        });
      }),
    );
    const res = await POST(
      jsonRequest(URL_I, {
        text: CV_TEXT,
        targetRole: 'Data Analyst',
        issues: [{ title: 'Missing Education Section', suggestion: 'Add your education' }, 'junk'],
        missingKeywords: ['SQL', 42],
      }),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.markdown.split('\n')[0]).toBe('Chiamaka Obi');
    expect(data.changes).toEqual(['Rewrote bullets']);
    expect(data.keywordsAdded).toEqual(['SQL']);
    expect(data.scoreAfter).toBeGreaterThanOrEqual(0);
    expect(data.scoreBefore).toBeGreaterThanOrEqual(0);
    expect(prompt).toContain('Missing Education Section');
    expect(prompt).not.toContain('junk');
  });
});
