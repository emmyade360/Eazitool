import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { problemSummary } from '@/lib/problem-store';
import { POST } from './route';

let ip = 0;
const send = (body: unknown) =>
  POST(new Request('https://eazitool.test/api/problems', { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': `203.0.113.${++ip}` }, body: JSON.stringify(body) }));

describe('POST /api/problems', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'eazitool-problems-route-'));
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('EAZITOOL_DATA_DIR', dir);
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  });

  it('records an export failure for a real tool', async () => {
    expect((await send({ source: 'export', tool: 'audio-to-document', where: 'download', message: 'Could not load the font' })).status).toBe(204);
    expect((await problemSummary()).log[0]).toMatchObject({ tool: 'audio-to-document', message: 'Could not load the font' });
  });

  it('refuses unknown tools, junk, and fake server errors from browsers', async () => {
    expect((await send({ source: 'export', tool: 'not-a-tool', where: 'download', message: 'x' })).status).toBe(400);
    expect((await send({ source: 'server', where: 'route', message: 'fake' })).status).toBe(400);
    expect((await send('nope')).status).toBe(400);
    expect((await problemSummary()).log).toEqual([]);
  });
});
