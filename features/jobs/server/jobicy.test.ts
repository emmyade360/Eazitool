import { afterEach, describe, expect, it, vi } from 'vitest';
import { JobsUnavailableError, fetchJob, fetchRemoteJobs, safeDescription } from './jobicy';

const job = (id: number, geo: string, pubDate = '2026-12-13T10:00:00+00:00') => ({
  id,
  url: `https://jobicy.com/jobs/${id}-role`,
  jobSlug: `${id}-role`,
  jobTitle: `Role ${id}`,
  companyName: 'Co',
  companyLogo: false,
  jobGeo: geo,
  pubDate,
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('fetchRemoteJobs', () => {
  it('asks for worldwide and EMEA jobs of the type, follows one more page, and keeps those open to Nigeria, newest first', async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        urls.push(url);
        if (url.includes('cursor=')) return json({ success: true, jobs: [job(3, 'Anywhere', '2026-12-14T08:00:00+00:00'), job(1, 'Anywhere')] });
        return json({ success: true, hasMore: true, nextCursor: 'abc', jobs: [job(1, 'Anywhere'), job(2, 'Belgium,  France')] });
      }),
    );
    const jobs = await fetchRemoteJobs('part-time', 'nigeria');
    expect(jobs.map((j) => j.id)).toEqual([3, 1]);
    expect(urls[0]).toBe('https://jobicy.com/api/jobs?count=100&type=part-time&geo=anywhere%2Cemea');
    expect(urls[1]).toContain('cursor=abc');
  });

  it('merges every employment type for "All remote", and shows every location for "all"', async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        urls.push(url);
        const type = new URL(url).searchParams.get('type');
        if (type === 'internship') return json({ success: false }, 503);
        return json({ success: true, jobs: [job(type === 'part-time' ? 2 : 1, 'USA', type === 'part-time' ? '2026-12-14T10:00:00+00:00' : undefined)] });
      }),
    );
    expect((await fetchRemoteJobs(null, 'all')).map((j) => j.id)).toEqual([2, 1]);
    expect(urls.sort()).toEqual([
      'https://jobicy.com/api/jobs?count=100&type=contract',
      'https://jobicy.com/api/jobs?count=100&type=full-time',
      'https://jobicy.com/api/jobs?count=100&type=internship',
      'https://jobicy.com/api/jobs?count=100&type=part-time',
    ]);
  });

  it('reports the service as unavailable on errors and non-JSON answers', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>busy</html>', { status: 200, headers: { 'content-type': 'text/html' } })));
    await expect(fetchRemoteJobs(null, 'all')).rejects.toBeInstanceOf(JobsUnavailableError);
    vi.stubGlobal('fetch', vi.fn(async () => json({ success: false }, 429)));
    await expect(fetchRemoteJobs(null, 'nigeria')).rejects.toBeInstanceOf(JobsUnavailableError);
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));
    await expect(fetchRemoteJobs(null, 'all')).rejects.toBeInstanceOf(JobsUnavailableError);
  });
});

describe('fetchJob', () => {
  it('looks a job up by ID and returns null when it is gone', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ success: true, jobs: [job(7, 'Anywhere')] })));
    expect((await fetchJob(7))?.title).toBe('Role 7');
    vi.stubGlobal('fetch', vi.fn(async () => json({ success: false }, 410)));
    expect(await fetchJob(7)).toBeNull();
  });
});

describe('safeDescription', () => {
  it('keeps formatting, drops scripts and styles, and opens links safely', () => {
    const html = safeDescription('<h1>About</h1><p onclick="x()">Hi <script>alert(1)</script><a href="https://x.com">apply</a> <a href="javascript:alert(1)">bad</a></p><style>p{}</style><img src="x">');
    expect(html).toContain('<h2>About</h2>');
    expect(html).not.toMatch(/script|onclick|style|<img|javascript:/);
    expect(html).toContain('<a href="https://x.com" rel="nofollow noopener noreferrer" target="_blank">apply</a>');
  });
});
