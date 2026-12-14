import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeUpstash } from '@/test/fake-upstash';
import { MAX_PROBLEMS, logServerProblem, problemSummary, recordProblem } from './problem-store';

const NOW = Date.parse('2026-12-14T12:00:00Z');
const HOUR = 3_600_000;

function behaves() {
  it('counts the last day and week, groups faults and keeps a log', async () => {
    await recordProblem({ source: 'export', tool: 'pdf-editor', where: 'download', message: 'Font failed' }, NOW - 10 * 24 * HOUR);
    await recordProblem({ source: 'export', tool: 'pdf-editor', where: 'download', message: 'Font failed' }, NOW - 30 * HOUR);
    await recordProblem({ source: 'export', tool: 'pdf-editor', where: 'download', message: 'Font failed' }, NOW - HOUR);
    await recordProblem({ source: 'server', where: 'route /api/cv/export', message: 'boom' }, NOW - 2 * HOUR);
    const summary = await problemSummary(NOW);
    expect(summary.lastDay).toBe(2);
    expect(summary.lastWeek).toBe(3);
    expect(summary.groups.map((g) => [g.sample.where, g.count])).toEqual([
      ['download', 2],
      ['route /api/cv/export', 1],
    ]);
    expect(summary.log).toHaveLength(4);
    expect(summary.log[0].message).toBe('boom');
  });

  it('keeps only the newest problems', async () => {
    for (let i = 0; i < MAX_PROBLEMS + 5; i++) await recordProblem({ source: 'page', where: 'browser', message: `e${i}` }, NOW);
    const { log, lastDay } = await problemSummary(NOW);
    expect(lastDay).toBe(MAX_PROBLEMS);
    expect(log[0].message).toBe(`e${MAX_PROBLEMS + 4}`);
  });

  it('logs caught server failures outside a request too', async () => {
    logServerProblem('font', new Error('Google said no'), '/api/font');
    await vi.waitFor(async () => expect((await problemSummary()).log[0]).toMatchObject({ source: 'server', where: 'font', message: 'Google said no' }));
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('problem store — Redis', () => {
  beforeEach(() => {
    installFakeUpstash();
  });
  behaves();
});

describe('problem store — local file', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'eazitool-problems-'));
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('EAZITOOL_DATA_DIR', dir);
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));
  behaves();
});
