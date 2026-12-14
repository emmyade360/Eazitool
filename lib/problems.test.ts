import { describe, expect, it } from 'vitest';
import { groupProblems, isNoise, normalizeProblem, type StoredProblem } from './problems';

describe('normalizeProblem', () => {
  it('keeps a valid report, tidied', () => {
    expect(normalizeProblem({ source: 'export', tool: 'pdf-editor', where: ' download ', message: 'Font\nfailed', path: '/tools/pdf-editor?x=1#top' })).toEqual({
      source: 'export',
      tool: 'pdf-editor',
      where: 'download',
      message: 'Font failed',
      path: '/tools/pdf-editor',
    });
  });

  it('removes email addresses and drops bad fields', () => {
    const report = normalizeProblem({ source: 'page', where: 'browser', message: 'Cannot send to ade@example.com', tool: 'Bad Tool!', path: 'http://evil' });
    expect(report).toEqual({ source: 'page', where: 'browser', message: 'Cannot send to [email]' });
  });

  it('rejects junk', () => {
    expect(normalizeProblem(null)).toBeNull();
    expect(normalizeProblem({ source: 'hack', where: 'x', message: 'y' })).toBeNull();
    expect(normalizeProblem({ source: 'page', where: '', message: 'y' })).toBeNull();
    expect(normalizeProblem({ source: 'page', where: 'x', message: 'y'.repeat(1000) })!.message).toHaveLength(300);
  });
});

describe('groupProblems', () => {
  const p = (at: string, message: string, tool = 'pdf-merge'): StoredProblem => ({ source: 'export', tool, where: 'download', message, at });

  it('groups the same fault, ignoring numbers, newest group first', () => {
    const groups = groupProblems([
      p('2026-12-14T10:00:00Z', 'Page 3 failed'),
      p('2026-12-14T09:00:00Z', 'Something else', 'pdf-split'),
      p('2026-12-14T08:00:00Z', 'Page 12 failed'),
    ]);
    expect(groups.map((g) => [g.sample.message, g.count, g.firstAt, g.lastAt])).toEqual([
      ['Page 3 failed', 2, '2026-12-14T08:00:00Z', '2026-12-14T10:00:00Z'],
      ['Something else', 1, '2026-12-14T09:00:00Z', '2026-12-14T09:00:00Z'],
    ]);
  });
});

describe('isNoise', () => {
  it('skips faults that are not ours', () => {
    expect(isNoise('ResizeObserver loop completed with undelivered notifications.')).toBe(true);
    expect(isNoise('Script error.')).toBe(true);
    expect(isNoise('AbortError: The user aborted a request.')).toBe(true);
    expect(isNoise("TypeError: Cannot read properties of undefined (reading 'pages')")).toBe(false);
  });
});
