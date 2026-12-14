/**
 * Fixed-window rate limiting.
 *
 * When UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set, counters
 * live in Upstash Redis (one INCR/PEXPIRE/PTTL round trip over its REST API),
 * so limits hold across every serverless instance. Without them — local dev,
 * tests — or if Redis is unreachable, counters fall back to process memory,
 * which is per-instance and best-effort. The limiter fails open: an outage of
 * the counter store never blocks real users.
 */

import { isRedisConfigured, redisPipeline } from './redis';

export interface RateLimitRule {
  /** Namespace so different routes do not share a counter. */
  key: string;
  windowMs: number;
  max: number;
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

const MAX_TRACKED_KEYS = 5000;
const REDIS_TIMEOUT_MS = 1500;
const KEY_PREFIX = 'eazitool:rl:';

const buckets = new Map<string, { count: number; resetAt: number }>();

/**
 * Identifies the client. Vercel sets x-real-ip (and overwrites any
 * client-supplied x-forwarded-for), so x-real-ip is preferred: on other
 * proxies the first x-forwarded-for hop can be forged by the caller.
 */
export function clientKey(req: Request): string {
  const real = req.headers.get('x-real-ip')?.trim();
  if (real) return real;
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'anon';
}

function evictExpired(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

function memoryHit(key: string, rule: RateLimitRule, now: number): RateLimitResult {
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    if (buckets.size >= MAX_TRACKED_KEYS) evictExpired(now);
    // Still full of live entries — drop the oldest rather than grow unbounded.
    if (buckets.size >= MAX_TRACKED_KEYS) {
      const oldest = buckets.keys().next().value;
      if (oldest !== undefined) buckets.delete(oldest);
    }
    buckets.set(key, { count: 1, resetAt: now + rule.windowMs });
    return { ok: true, remaining: rule.max - 1, retryAfterSec: 0 };
  }

  bucket.count += 1;
  return toResult(bucket.count, bucket.resetAt - now, rule);
}

function toResult(count: number, ttlMs: number, rule: RateLimitRule): RateLimitResult {
  if (count > rule.max) {
    const retryAfterSec = Math.max(1, Math.ceil(Math.max(ttlMs, 0) / 1000));
    return { ok: false, remaining: 0, retryAfterSec };
  }
  return { ok: true, remaining: rule.max - count, retryAfterSec: 0 };
}

async function redisHit(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
  const redisKey = `${KEY_PREFIX}${key}`;
  const [count, , ttl] = await redisPipeline(
    [
      ['INCR', redisKey],
      // NX: only the request that opens the window sets its expiry.
      ['PEXPIRE', redisKey, rule.windowMs, 'NX'],
      ['PTTL', redisKey],
    ],
    { timeoutMs: REDIS_TIMEOUT_MS },
  );

  const hits = Number(count);
  const ttlMs = Number(ttl);
  if (!Number.isFinite(hits)) throw new Error('Unexpected Upstash reply');
  return toResult(hits, Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : rule.windowMs, rule);
}

export async function checkRateLimit(req: Request, rule: RateLimitRule): Promise<RateLimitResult> {
  const key = `${rule.key}:${clientKey(req)}`;
  if (isRedisConfigured()) {
    try {
      return await redisHit(key, rule);
    } catch (error) {
      console.warn('[rate-limit] Redis unavailable, using in-memory limiter:', (error as Error).message);
    }
  }

  return memoryHit(key, rule, Date.now());
}

/** Rejects oversized bodies using Content-Length before they are parsed. */
export function exceedsBodyLimit(req: Request, maxBytes: number): boolean {
  const declared = Number(req.headers.get('content-length'));
  return Number.isFinite(declared) && declared > maxBytes;
}

/**
 * Reads the body while counting bytes, so a chunked upload without (or with
 * a false) Content-Length cannot exceed the limit. Returns a fresh Request
 * carrying the buffered body for `.json()` / `.formData()`, or null when the
 * body is over `maxBytes`.
 */
export async function readBodyWithinLimit(req: Request, maxBytes: number): Promise<Request | null> {
  if (exceedsBodyLimit(req, maxBytes)) return null;
  if (!req.body) return req;

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new Request(req.url, { method: req.method, headers: req.headers, body });
}

export function tooManyRequests(retryAfterSec: number, message: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status: 429,
    headers: {
      'Content-Type': 'application/json',
      'Retry-After': String(retryAfterSec),
    },
  });
}

export function payloadTooLarge(message: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status: 413,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const RATE_LIMITS = {
  reviews: { key: 'reviews', windowMs: 60 * 60 * 1000, max: 5 },
  visits: { key: 'visits', windowMs: 10 * 60 * 1000, max: 120 },
  roastCv: { key: 'roast-cv', windowMs: 10 * 60 * 1000, max: 5 },
  cvImprove: { key: 'cv-improve', windowMs: 10 * 60 * 1000, max: 5 },
  cv: { key: 'cv', windowMs: 10 * 60 * 1000, max: 20 },
  // Live CV previews while choosing a design: cheap PDFs, many per visit.
  cvPreview: { key: 'cv-preview', windowMs: 10 * 60 * 1000, max: 400 },
  applicationLetter: { key: 'application-letter', windowMs: 10 * 60 * 1000, max: 10 },
  media: { key: 'media', windowMs: 10 * 60 * 1000, max: 30 },
  // One request per audio piece: a 2-hour recording is 12 Opus pieces, or 60 WAV pieces.
  audioTranscribe: { key: 'audio-transcribe', windowMs: 10 * 60 * 1000, max: 80 },
  audioDocument: { key: 'audio-document', windowMs: 10 * 60 * 1000, max: 20 },
  // One request per font style in an exported document.
  font: { key: 'font', windowMs: 10 * 60 * 1000, max: 120 },
  adminLogin: { key: 'admin-login', windowMs: 15 * 60 * 1000, max: 5 },
  // Employers posting jobs for review; also caps spam into the review queue.
  jobPost: { key: 'job-post', windowMs: 60 * 60 * 1000, max: 5 },
  // Browsers reporting failures to the admin's Problems page.
  problems: { key: 'problems', windowMs: 10 * 60 * 1000, max: 30 },
} as const satisfies Record<string, RateLimitRule>;

export const BODY_LIMITS = {
  reviews: 4 * 1024,
  visits: 2 * 1024,
  cv: 2 * 1024 * 1024,
  applicationLetter: 48 * 1024,
  roastCv: 10 * 1024 * 1024,
  media: 15 * 1024 * 1024,
  // A 4 MB audio piece plus the multipart envelope; Vercel's own cap is 4.5 MB.
  audioTranscribe: Math.floor(4.4 * 1024 * 1024),
  audioDocument: 256 * 1024,
  adminLogin: 1024,
  jobPost: 32 * 1024,
  problems: 4 * 1024,
} as const;
