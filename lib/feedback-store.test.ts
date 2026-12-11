import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeUpstash, type FakeUpstash } from '@/test/fake-upstash';
import {
  MAX_STORED_REVIEWS,
  feedbackBackend,
  getFeedbackStore,
  recordReview,
  recordVisitorVisit,
} from './feedback-store';
import type { VisitorIdentity } from './visitor-tracking';

const visitor = (id: string, extra: Partial<VisitorIdentity> = {}): VisitorIdentity => ({
  id,
  isNew: false,
  ipHash: `hash-${id}`,
  userAgent: 'TestAgent/1.0',
  ...extra,
});

const review = (visitorId: string, rating = 5) => ({
  documentType: 'pdf-merge',
  rating,
  comment: 'Great',
  userEmail: null,
  visitor: visitor(visitorId),
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('feedback store — Redis backend', () => {
  let redis: FakeUpstash;

  beforeEach(() => {
    redis = installFakeUpstash();
  });

  it('selects Redis when Upstash is configured', () => {
    expect(feedbackBackend()).toBe('redis');
  });

  it('counts visits and tracks first/last seen and last path', async () => {
    const first = await recordVisitorVisit(visitor('v1'), '/tools/pdf-merge');
    expect(first.visitCount).toBe(1);
    expect(first.lastPath).toBe('/tools/pdf-merge');

    const second = await recordVisitorVisit(visitor('v1'), '/tools/pdf-split');
    expect(second.visitCount).toBe(2);
    expect(second.lastPath).toBe('/tools/pdf-split');
    expect(second.firstSeenAt).toBe(first.firstSeenAt);
    expect(second.ipHash).toBe('hash-v1');
  });

  it('does one Redis round trip per visit', async () => {
    await recordVisitorVisit(visitor('v1'), '/');
    expect(redis.fetch).toHaveBeenCalledTimes(1);
  });

  it('sets an inactivity expiry on visitor records', async () => {
    await recordVisitorVisit(visitor('v1'), '/');
    expect(redis.expiries.get('eazitool:fb:visitor:v1')).toBeGreaterThan(Date.now());
  });

  it('stores reviews newest first and returns them with their visitors', async () => {
    await recordVisitorVisit(visitor('v1'), '/tools');
    await recordReview(review('v1', 4));
    await recordReview(review('v2', 2));

    const store = await getFeedbackStore();
    expect(store.reviews.map((r) => r.rating)).toEqual([2, 4]);
    expect(store.reviews[0].visitorId).toBe('v2');

    const byId = new Map(store.visitors.map((v) => [v.id, v]));
    // A review alone creates the visitor without counting a page visit.
    expect(byId.get('v2')?.visitCount).toBe(0);
    expect(byId.get('v1')?.visitCount).toBe(1);
  });

  it('does not reset the visit count when a visitor leaves a review', async () => {
    await recordVisitorVisit(visitor('v1'), '/a');
    await recordVisitorVisit(visitor('v1'), '/b');
    await recordReview(review('v1'));
    const store = await getFeedbackStore();
    expect(store.visitors.find((v) => v.id === 'v1')?.visitCount).toBe(2);
  });

  it('stores a null user agent as null', async () => {
    await recordVisitorVisit(visitor('v9', { userAgent: null }), '/');
    const store = await getFeedbackStore();
    expect(store.visitors[0].userAgent).toBeNull();
  });

  it('caps the review list', async () => {
    const pushes = Array.from({ length: MAX_STORED_REVIEWS + 3 }, (_, i) =>
      JSON.stringify({ id: `r${i}`, rating: 5, visitorId: 'v', documentType: 'x', comment: null, userEmail: null, createdAt: '' }),
    );
    redis.lists.set('eazitool:fb:reviews', pushes);
    await recordReview(review('v1'));
    expect(redis.lists.get('eazitool:fb:reviews')).toHaveLength(MAX_STORED_REVIEWS);
  });

  it('skips malformed review entries instead of failing the inbox', async () => {
    await recordReview(review('v1'));
    redis.lists.get('eazitool:fb:reviews')!.push('not json');
    const store = await getFeedbackStore();
    expect(store.reviews).toHaveLength(1);
  });

  it('surfaces a Redis outage as an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('down', { status: 503 })));
    await expect(recordVisitorVisit(visitor('v1'), '/')).rejects.toThrow(/503/);
  });
});

describe('feedback store — JSON file backend', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'eazitool-feedback-'));
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
    vi.stubEnv('EAZITOOL_DATA_DIR', dir);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('selects the file backend without Upstash', () => {
    expect(feedbackBackend()).toBe('file');
  });

  it('persists visits and reviews to feedback.json', async () => {
    await recordVisitorVisit(visitor('v1'), '/tools');
    await recordReview(review('v1', 3));

    const onDisk = JSON.parse(await readFile(join(dir, 'feedback.json'), 'utf8'));
    expect(onDisk.reviews).toHaveLength(1);
    expect(onDisk.visitors[0].visitCount).toBe(1);

    const store = await getFeedbackStore();
    expect(store.reviews[0].rating).toBe(3);
  });

  it('serializes concurrent writes without losing any', async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => recordVisitorVisit(visitor('v1'), `/p${i}`)));
    const store = await getFeedbackStore();
    expect(store.visitors[0].visitCount).toBe(20);
  });
});
