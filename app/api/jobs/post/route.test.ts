import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { addDays, lagosDate } from '@/features/jobs/logic/posted';
import { getJobForEmployer, listForReview, listLiveJobs } from '@/features/jobs/server/posted-store';
import { POST } from './route';

let ip = 0;
function post(body: unknown, address = `198.51.100.${++ip}`) {
  return POST(
    new NextRequest('https://eazitool.test/api/jobs/post', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-real-ip': address },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
}

const form = (extra: Record<string, unknown> = {}) => ({
  title: 'Front Desk Officer',
  company: 'Grace Clinic',
  workplace: 'on-site',
  location: 'Wuse 2, Abuja',
  type: 'full-time',
  description: 'Welcome patients, book appointments and keep records. You need a diploma, good English and two years at a front desk.',
  applyTo: 'careers@graceclinic.ng',
  closesOn: addDays(lagosDate(), 14),
  contactName: 'Ngozi Eze',
  contactEmail: 'ngozi@graceclinic.ng',
  confirm: true,
  ...extra,
});

describe('POST /api/jobs/post', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'eazitool-jobs-route-'));
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('EAZITOOL_DATA_DIR', dir);
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  });

  it('saves a valid job for review and returns a private status link', async () => {
    const res = await post(form());
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.statusPath).toMatch(new RegExp(`^/jobs/post/status/${body.id}\\?key=`));
    const key = decodeURIComponent(body.statusPath.split('key=')[1]);
    expect((await getJobForEmployer(body.id, key))?.status).toBe('pending');
    expect(await listLiveJobs()).toEqual([]);
  });

  it('answers 400 with the fields to fix', async () => {
    const res = await post(form({ applyTo: 'whatsapp me', confirm: false }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Object.keys(body.fields).sort()).toEqual(['applyTo', 'confirm']);
    expect(await listForReview('pending')).toEqual([]);
  });

  it('rejects broken and oversized requests', async () => {
    expect((await post('{nope')).status).toBe(400);
    expect((await post(form({ description: 'x'.repeat(40 * 1024) }))).status).toBe(413);
  });

  it('quietly drops bot submissions', async () => {
    const res = await post(form({ fax: 'spam' }));
    expect(res.status).toBe(201);
    expect((await res.json()).statusPath).toBeNull();
    expect(await listForReview('pending')).toEqual([]);
  });

  it('limits valid posts per hour, but not mistakes', async () => {
    const address = '192.0.2.77';
    for (let i = 0; i < 3; i++) expect((await post(form({ title: '' }), address)).status).toBe(400);
    for (let i = 0; i < 5; i++) expect((await post(form(), address)).status).toBe(201);
    expect((await post(form(), address)).status).toBe(429);
  });

  it('answers 503 when storage is unavailable', async () => {
    vi.stubEnv('VERCEL', '1');
    expect((await post(form())).status).toBe(503);
  });
});
