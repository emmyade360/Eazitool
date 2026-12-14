import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { uniqueIp } from '@/test/route-helpers';
import { GET } from './route';

const get = (query: string) => GET(new NextRequest(`https://eazitool.test/api/font?${query}`, { headers: { 'x-real-ip': uniqueIp() } }));

afterEach(() => vi.unstubAllGlobals());

describe('api/font', () => {
  it.each([
    ['family=Evil&weight=400&italic=0&text=a', /Unknown font/],
    ['family=Carlito&weight=450&italic=0&text=a', /weight/],
    ['family=Carlito&weight=400&italic=0&text=', /text/],
    [`family=Carlito&weight=400&italic=0&text=${'a'.repeat(2001)}`, /text/],
  ])('rejects %s', async (query, message) => {
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    const res = await get(query);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(message);
    expect(spy).not.toHaveBeenCalled();
  });

  it('asks Google as a plain client for TrueType and returns it cacheable', async () => {
    const calls: Array<{ url: string; ua?: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push({ url, ua: (init?.headers as Record<string, string> | undefined)?.['User-Agent'] });
        if (url.startsWith('https://fonts.googleapis.com/')) return new Response("src: url(https://fonts.gstatic.com/l/font?kit=x) format('truetype');");
        return new Response(new Uint8Array([0, 1, 0, 0, 9, 9]));
      }),
    );
    const res = await get('family=Carlito&weight=700&italic=1&text=Hi');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('font/ttf');
    expect(res.headers.get('cache-control')).toContain('immutable');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([0, 1, 0, 0, 9, 9]));
    expect(calls[0].url).toBe('https://fonts.googleapis.com/css2?family=Carlito:ital,wght@1,700&text=Hi');
    expect(calls[0].ua).toBe('Mozilla/4.0');
  });

  it('refuses a font address that is not on Google’s font host', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response("src: url(https://evil.example/font.ttf) format('truetype');")));
    expect((await get('family=Carlito&weight=400&italic=0&text=a')).status).toBe(404);
  });
});
