import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeUpstash } from '@/test/fake-upstash';
import { MAX_STORED_REVIEWS, recentReviews, recordReview } from './feedback-store';
import { recordUsage, usageSummary } from './usage-store';

const review = { documentType: 'pdf-editor', rating: 5, comment: 'Very helpful', userEmail: null };
let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'eazitool-feedback-'));
  vi.stubEnv('EAZITOOL_DATA_DIR', dir);
  vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  await rm(dir, { recursive: true, force: true });
});

it('retains legacy feedback when writing a new review', async () => {
  const legacy = { ...review, rating: 3, visitorId: 'old', id: 'first', createdAt: '2024-01-01' };
  await writeFile(join(dir, 'feedback.json'), JSON.stringify({ version: 1, reviews: [legacy], visitors: [] }));
  const next = await recordReview(review);
  expect(next).not.toHaveProperty('visitorId');
  expect((await recentReviews()).map((r) => r.rating)).toEqual([5, 3]);
});

it('caps Redis storage and skips malformed entries', async () => {
  const redis = installFakeUpstash();
  redis.lists.set('eazitool:fb:reviews', Array(MAX_STORED_REVIEWS).fill('malformed'));
  await recordReview(review);
  expect(redis.lists.get('eazitool:fb:reviews')).toHaveLength(MAX_STORED_REVIEWS);
  expect(await recentReviews()).toHaveLength(1);
});

describe.each(['file', 'redis'])('daily usage with %s storage', (backend) => {
  it('counts concurrent events across Lagos midnight and excludes days outside the week', async () => {
    if (backend === 'redis') installFakeUpstash();
    const now = Date.parse('2026-12-14T23:00:00Z');
    await recordUsage({ type: 'download', tool: 'pdf-editor' }, now - 7 * 86400000);
    await recordUsage({ type: 'view', firstToday: true }, now - 1);
    await Promise.all([
      recordUsage({ type: 'view', firstToday: true }, now),
      recordUsage({ type: 'view', firstToday: false }, now),
      recordUsage({ type: 'download', tool: 'pdf-editor' }, now),
      recordUsage({ type: 'download', tool: 'pdf-editor' }, now),
    ]);
    expect(await usageSummary(now)).toEqual({ visitorsToday: 1, views: 3, downloads: 2, topTools: [['pdf-editor', 2]] });
  });
});
