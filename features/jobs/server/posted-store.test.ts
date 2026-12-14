import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeUpstash, type FakeUpstash } from '@/test/fake-upstash';
import type { JobSubmission } from '../logic/posted';
import {
  MAX_PENDING,
  PostingUnavailableError,
  ReviewQueueFullError,
  closeJobAsEmployer,
  getJobForEmployer,
  getLiveJob,
  listForReview,
  listLiveJobs,
  reviewJob,
  submitJob,
} from './posted-store';

const NOW = Date.parse('2026-12-14T10:00:00Z');

const job = (extra: Partial<JobSubmission> = {}): JobSubmission => ({
  title: 'Sales Executive',
  company: 'Ade Motors',
  companyWebsite: null,
  workplace: 'on-site',
  location: 'Ikeja, Lagos',
  type: 'full-time',
  salaryMin: null,
  salaryMax: null,
  salaryCurrency: 'NGN',
  salaryPeriod: 'month',
  description: 'x'.repeat(100),
  applyTo: 'jobs@ade.ng',
  closesOn: '2027-01-10',
  contactName: 'Tola',
  contactEmail: 'tola@ade.ng',
  contactPhone: null,
  ...extra,
});

/** The same lifecycle must hold on both storage backends. */
function lifecycle() {
  it('keeps a new job hidden until it is approved', async () => {
    const { job: saved, key } = await submitJob(job(), NOW);
    expect(saved.status).toBe('pending');
    expect(saved.id).toMatch(/^[a-z2-7]{10}$/);
    expect(saved.keyHash).not.toContain(key);

    expect(await listLiveJobs(NOW)).toEqual([]);
    expect(await getLiveJob(saved.id, NOW)).toBeNull();
    expect((await listForReview('pending')).map((j) => j.id)).toEqual([saved.id]);

    const approved = await reviewJob(saved.id, 'approve', null, NOW + 1000);
    expect(approved?.status).toBe('approved');
    const live = await listLiveJobs(NOW + 2000);
    expect(live.map((j) => j.id)).toEqual([saved.id]);
    expect(live[0]).not.toHaveProperty('contactEmail');
    expect(await getLiveJob(saved.id, NOW + 2000)).toMatchObject({ title: 'Sales Executive' });
    expect(await listForReview('pending')).toEqual([]);
  });

  it('rejects with a reason and never shows the job', async () => {
    const { job: saved, key } = await submitJob(job(), NOW);
    const rejected = await reviewJob(saved.id, 'reject', '  Asks applicants to pay  ', NOW);
    expect(rejected).toMatchObject({ status: 'rejected', reviewNote: 'Asks applicants to pay' });
    expect(await listLiveJobs(NOW)).toEqual([]);
    expect((await listForReview('ended')).map((j) => j.id)).toEqual([saved.id]);
    expect((await getJobForEmployer(saved.id, key))?.status).toBe('rejected');
    // A decision can't be made twice.
    expect(await reviewJob(saved.id, 'approve', null, NOW)).toBeNull();
  });

  it('takes down an approved job', async () => {
    const { job: saved } = await submitJob(job(), NOW);
    expect(await reviewJob(saved.id, 'remove', null, NOW)).toBeNull(); // not live yet
    await reviewJob(saved.id, 'approve', null, NOW);
    expect((await reviewJob(saved.id, 'remove', 'Reported as a scam', NOW))?.status).toBe('removed');
    expect(await listLiveJobs(NOW)).toEqual([]);
  });

  it('stops showing a job after its closing date', async () => {
    const { job: saved } = await submitJob(job({ closesOn: '2026-12-20' }), NOW);
    await reviewJob(saved.id, 'approve', null, NOW);
    expect(await listLiveJobs(Date.parse('2026-12-20T12:00:00Z'))).toHaveLength(1);
    expect(await listLiveJobs(Date.parse('2026-12-21T12:00:00Z'))).toHaveLength(0);
    const afterClosing = Date.parse('2026-12-21T12:00:00Z');
    expect(await getLiveJob(saved.id, afterClosing)).toBeNull();
    expect(await listForReview('approved', afterClosing)).toHaveLength(0);
    expect((await listForReview('ended', afterClosing)).map((j) => j.id)).toEqual([saved.id]);
  });

  it('lets only the employer with the key see or close the job', async () => {
    const { job: saved, key } = await submitJob(job(), NOW);
    await reviewJob(saved.id, 'approve', null, NOW);
    expect(await getJobForEmployer(saved.id, 'wrong-key')).toBeNull();
    expect(await getJobForEmployer(saved.id, '')).toBeNull();
    expect(await closeJobAsEmployer(saved.id, 'wrong-key', NOW)).toBeNull();
    expect(await listLiveJobs(NOW)).toHaveLength(1);
    expect((await closeJobAsEmployer(saved.id, key, NOW))?.status).toBe('closed');
    expect(await listLiveJobs(NOW)).toHaveLength(0);
    expect(await closeJobAsEmployer(saved.id, key, NOW)).toBeNull();
  });

  it('lists pending jobs oldest first', async () => {
    const a = await submitJob(job({ title: 'First' }), NOW);
    const b = await submitJob(job({ title: 'Second' }), NOW + 60_000);
    expect((await listForReview('pending')).map((j) => j.id)).toEqual([a.job.id, b.job.id]);
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('posted jobs — JSON file (local development)', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'eazitool-jobs-'));
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('EAZITOOL_DATA_DIR', dir);
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  lifecycle();

  it('refuses to use the read-only disk on Vercel', async () => {
    vi.stubEnv('VERCEL', '1');
    await expect(submitJob(job(), NOW)).rejects.toBeInstanceOf(PostingUnavailableError);
  });
});

describe('posted jobs — Redis', () => {
  let redis: FakeUpstash;
  beforeEach(() => {
    redis = installFakeUpstash();
  });

  lifecycle();

  it('caps the review queue', async () => {
    for (let i = 0; i < MAX_PENDING; i++) redis.zsets.set('eazitool:jobs:pending', new Map([...(redis.zsets.get('eazitool:jobs:pending') ?? []), [`id${i}`, i]]));
    await expect(submitJob(job(), NOW)).rejects.toBeInstanceOf(ReviewQueueFullError);
  });

  it('sets the record to expire, and reports Redis outages as unavailable', async () => {
    const { job: saved } = await submitJob(job(), NOW);
    expect(redis.expiries.get(`eazitool:jobs:post:${saved.id}`)).toBeGreaterThan(Date.now());
    redis.fetch.mockResolvedValueOnce(new Response('down', { status: 500 }));
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(listLiveJobs()).rejects.toBeInstanceOf(PostingUnavailableError);
    spy.mockRestore();
  });
});
