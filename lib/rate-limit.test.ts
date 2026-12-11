import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkRateLimit,
  clientKey,
  exceedsBodyLimit,
  readBodyWithinLimit,
} from './rate-limit';
import { installFakeUpstash } from '@/test/fake-upstash';

function request(ip: string, headers: Record<string, string> = {}) {
  return new Request('https://example.com/api/thing', {
    method: 'POST',
    headers: { 'x-forwarded-for': ip, ...headers },
  });
}

/** A body sent in chunks with no Content-Length, like a chunked upload. */
function streamingRequest(chunks: string[], headers: Record<string, string> = {}) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Request('https://example.com/api/thing', {
    method: 'POST',
    headers,
    body,
    // Required by undici for stream bodies.
    duplex: 'half',
  } as RequestInit);
}

describe('clientKey', () => {
  it('prefers x-real-ip, which Vercel sets and clients cannot forge', () => {
    const req = request('6.6.6.6', { 'x-real-ip': '9.9.9.9' });
    expect(clientKey(req)).toBe('9.9.9.9');
  });

  it('falls back to the first hop of x-forwarded-for', () => {
    expect(clientKey(request('1.2.3.4, 5.6.7.8'))).toBe('1.2.3.4');
  });

  it('falls back to anon when no client hint is present', () => {
    expect(clientKey(new Request('https://example.com'))).toBe('anon');
  });
});

describe('checkRateLimit (in-memory)', () => {
  const rule = { key: 'test-basic', windowMs: 60_000, max: 3 };

  it('allows up to max then rejects', async () => {
    const ip = '10.0.0.1';
    expect((await checkRateLimit(request(ip), rule)).ok).toBe(true);
    expect((await checkRateLimit(request(ip), rule)).ok).toBe(true);
    const third = await checkRateLimit(request(ip), rule);
    expect(third.ok).toBe(true);
    expect(third.remaining).toBe(0);

    const fourth = await checkRateLimit(request(ip), rule);
    expect(fourth.ok).toBe(false);
    expect(fourth.retryAfterSec).toBeGreaterThan(0);
  });

  it('tracks each client independently', async () => {
    const scoped = { key: 'test-isolation', windowMs: 60_000, max: 1 };
    expect((await checkRateLimit(request('10.0.0.2'), scoped)).ok).toBe(true);
    expect((await checkRateLimit(request('10.0.0.2'), scoped)).ok).toBe(false);
    expect((await checkRateLimit(request('10.0.0.3'), scoped)).ok).toBe(true);
  });

  it('keeps separate counters per rule key', async () => {
    const a = { key: 'test-rule-a', windowMs: 60_000, max: 1 };
    const b = { key: 'test-rule-b', windowMs: 60_000, max: 1 };
    const ip = '10.0.0.4';
    expect((await checkRateLimit(request(ip), a)).ok).toBe(true);
    expect((await checkRateLimit(request(ip), b)).ok).toBe(true);
    expect((await checkRateLimit(request(ip), a)).ok).toBe(false);
  });

  it('resets once the window elapses', async () => {
    const fast = { key: 'test-window', windowMs: 30, max: 1 };
    const ip = '10.0.0.5';
    expect((await checkRateLimit(request(ip), fast)).ok).toBe(true);
    expect((await checkRateLimit(request(ip), fast)).ok).toBe(false);
    await new Promise((r) => setTimeout(r, 45));
    expect((await checkRateLimit(request(ip), fast)).ok).toBe(true);
  });
});

describe('checkRateLimit (Upstash Redis)', () => {
  const rule = { key: 'test-redis', windowMs: 600_000, max: 2 };

  beforeEach(() => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example.com/');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'secret-token');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function mockRedis(count: number, ttlMs: number) {
    const fetchMock = vi.fn(async () =>
      Response.json([{ result: count }, { result: 1 }, { result: ttlMs }]),
    );
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('sends one INCR/PEXPIRE NX/PTTL pipeline per check', async () => {
    const fetchMock = mockRedis(1, 600_000);
    const result = await checkRateLimit(request('1.1.1.1', { 'x-real-ip': '7.7.7.7' }), rule);

    expect(result).toEqual({ ok: true, remaining: 1, retryAfterSec: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://redis.example.com/pipeline');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret-token');
    expect(JSON.parse(init.body as string)).toEqual([
      ['INCR', 'eazitool:rl:test-redis:7.7.7.7'],
      ['PEXPIRE', 'eazitool:rl:test-redis:7.7.7.7', '600000', 'NX'],
      ['PTTL', 'eazitool:rl:test-redis:7.7.7.7'],
    ]);
  });

  it('rejects once the shared counter passes max, using the Redis TTL', async () => {
    mockRedis(3, 42_500);
    const result = await checkRateLimit(request('1.1.1.1'), rule);
    expect(result).toEqual({ ok: false, remaining: 0, retryAfterSec: 43 });
  });

  it('falls back to memory (fails open) when Redis errors', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => new Response('down', { status: 503 })));
    const fallbackRule = { key: 'test-redis-down', windowMs: 60_000, max: 1 };

    expect((await checkRateLimit(request('2.2.2.2'), fallbackRule)).ok).toBe(true);
    // The in-memory limiter still enforces the rule during the outage.
    expect((await checkRateLimit(request('2.2.2.2'), fallbackRule)).ok).toBe(false);
  });

  it('falls back to memory when Redis returns a command error', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => Response.json([{ error: 'WRONGTYPE' }, {}, {}])));
    const result = await checkRateLimit(request('3.3.3.3'), { key: 'test-redis-err', windowMs: 60_000, max: 5 });
    expect(result.ok).toBe(true);
    expect(result.remaining).toBe(4);
  });
});

describe('checkRateLimit (Redis semantics, via fake Upstash)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('shares one counter across calls and reopens the window after expiry', async () => {
    const redis = installFakeUpstash();
    let clock = 1_000_000;
    redis.now = () => clock;
    const rule = { key: 'test-fake', windowMs: 60_000, max: 2 };
    const req = () => request('1.1.1.1', { 'x-real-ip': '8.8.8.8' });

    expect((await checkRateLimit(req(), rule)).remaining).toBe(1);
    expect((await checkRateLimit(req(), rule)).remaining).toBe(0);

    clock += 20_000;
    const blocked = await checkRateLimit(req(), rule);
    expect(blocked.ok).toBe(false);
    // The expiry was set by the first hit only (NX), so 40 s remain.
    expect(blocked.retryAfterSec).toBe(40);

    clock += 40_001;
    expect((await checkRateLimit(req(), rule)).ok).toBe(true);
    expect(redis.fetch).toHaveBeenCalledTimes(4);
  });
});

describe('exceedsBodyLimit', () => {
  it('rejects an oversized declared body', () => {
    const req = request('1.1.1.1', { 'content-length': '2048' });
    expect(exceedsBodyLimit(req, 1024)).toBe(true);
  });

  it('accepts a body within the limit', () => {
    const req = request('1.1.1.1', { 'content-length': '512' });
    expect(exceedsBodyLimit(req, 1024)).toBe(false);
  });

  it('does not reject when content-length is absent', () => {
    expect(exceedsBodyLimit(request('1.1.1.1'), 1024)).toBe(false);
  });
});

describe('readBodyWithinLimit', () => {
  it('returns a request whose JSON body is intact', async () => {
    const req = new Request('https://example.com/api/thing', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ hello: 'world' }),
    });
    const limited = await readBodyWithinLimit(req, 1024);
    expect(limited).not.toBeNull();
    expect(await limited!.json()).toEqual({ hello: 'world' });
  });

  it('rejects a chunked body that exceeds the limit despite no Content-Length', async () => {
    const req = streamingRequest(['a'.repeat(600), 'b'.repeat(600)]);
    expect(req.headers.get('content-length')).toBeNull();
    expect(await readBodyWithinLimit(req, 1024)).toBeNull();
  });

  it('accepts a chunked body within the limit and reassembles it in order', async () => {
    const req = streamingRequest(['{"a":', '1,"b":', '2}'], { 'content-type': 'application/json' });
    const limited = await readBodyWithinLimit(req, 1024);
    expect(await limited!.json()).toEqual({ a: 1, b: 2 });
  });

  it('rejects early on a declared Content-Length over the limit', async () => {
    const req = request('1.1.1.1', { 'content-length': '999999' });
    expect(await readBodyWithinLimit(req, 1024)).toBeNull();
  });

  it('preserves multipart form data', async () => {
    const form = new FormData();
    form.set('to', 'png');
    form.set('file', new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), 'x.jpg');
    const req = new Request('https://example.com/api/thing', { method: 'POST', body: form });

    const limited = await readBodyWithinLimit(req, 10_000);
    const parsed = await limited!.formData();
    expect(parsed.get('to')).toBe('png');
    const file = parsed.get('file') as File;
    expect(file.name).toBe('x.jpg');
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });
});
