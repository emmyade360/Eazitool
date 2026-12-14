import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_SESSION_COOKIE, createAdminSessionToken } from '@/lib/admin-auth';
import type { JobSubmission } from '../logic/posted';
import { getPostedJob, submitJob } from './posted-store';

const cookie = { value: undefined as string | undefined };
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (name === ADMIN_SESSION_COOKIE && cookie.value ? { value: cookie.value } : undefined) }),
}));
vi.mock('next/cache', () => ({ refresh: vi.fn() }));

const { reviewPostedJob } = await import('./admin-actions');
const { closeOwnJob } = await import('./employer-actions');

const submission: JobSubmission = {
  title: 'Driver',
  company: 'Swift Logistics',
  companyWebsite: null,
  workplace: 'on-site',
  location: 'Port Harcourt',
  type: 'full-time',
  salaryMin: null,
  salaryMax: null,
  salaryCurrency: 'NGN',
  salaryPeriod: 'month',
  description: 'd'.repeat(100),
  applyTo: 'hr@swift.ng',
  closesOn: '2099-01-01',
  contactName: 'Bayo',
  contactEmail: 'bayo@swift.ng',
  contactPhone: null,
};

function fields(values: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}

describe('job review actions', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'eazitool-jobs-admin-'));
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('EAZITOOL_DATA_DIR', dir);
    vi.stubEnv('ADMIN_DASHBOARD_PASSWORD', 'admin-secret-123');
    cookie.value = undefined;
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  });

  it('refuses anyone without an admin session', async () => {
    const { job } = await submitJob(submission);
    await expect(reviewPostedJob(fields({ id: job.id, decision: 'approve' }))).rejects.toThrow(/signed in/);
    cookie.value = '123.forged';
    await expect(reviewPostedJob(fields({ id: job.id, decision: 'approve' }))).rejects.toThrow(/signed in/);
    expect((await getPostedJob(job.id))?.status).toBe('pending');
  });

  it('approves and rejects for a signed-in admin', async () => {
    cookie.value = createAdminSessionToken()!;
    const a = await submitJob(submission);
    const b = await submitJob(submission);
    await reviewPostedJob(fields({ id: a.job.id, decision: 'approve' }));
    await reviewPostedJob(fields({ id: b.job.id, decision: 'reject', note: 'Not enough detail' }));
    expect((await getPostedJob(a.job.id))?.status).toBe('approved');
    expect(await getPostedJob(b.job.id)).toMatchObject({ status: 'rejected', reviewNote: 'Not enough detail' });
    await expect(reviewPostedJob(fields({ id: a.job.id, decision: 'delete-everything' }))).rejects.toThrow(/Invalid/);
  });

  it('lets the employer close their job only with its key', async () => {
    const { job, key } = await submitJob(submission);
    await closeOwnJob(fields({ id: job.id, key: 'guess' }));
    expect((await getPostedJob(job.id))?.status).toBe('pending');
    await closeOwnJob(fields({ id: job.id, key }));
    expect((await getPostedJob(job.id))?.status).toBe('closed');
  });
});
