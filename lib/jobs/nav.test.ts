import { describe, expect, it } from 'vitest';
import { JOB_NAV, isJobsPath } from './nav';

describe('jobs nav', () => {
  it('has Remote with Full-time and Part-time under it', () => {
    expect(JOB_NAV.map((i) => i.label)).toEqual(['Remote']);
    expect(JOB_NAV[0].children!.map((c) => [c.label, c.href])).toEqual([
      ['Full-time', '/jobs/remote/full-time'],
      ['Part-time', '/jobs/remote/part-time'],
    ]);
  });

  it('recognises job pages', () => {
    expect(isJobsPath('/jobs/remote')).toBe(true);
    expect(isJobsPath('/jobs/123-role')).toBe(true);
    expect(isJobsPath('/jobsearch')).toBe(false);
    expect(isJobsPath('/tools/pdf-editor')).toBe(false);
  });
});
