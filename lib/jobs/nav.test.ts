import { describe, expect, it } from 'vitest';
import { JOB_NAV, isJobsPath, jobSectionOf } from './nav';

describe('jobs nav', () => {
  it('has Remote (with Full-time and Part-time), On-site & hybrid, and Post a job', () => {
    expect(JOB_NAV.map((i) => [i.label, i.href])).toEqual([
      ['Remote jobs', '/jobs/remote'],
      ['On-site & hybrid', '/jobs/on-site'],
      ['Post a job', '/jobs/post'],
    ]);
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

  it('finds the section a page belongs to', () => {
    expect(jobSectionOf('/jobs/remote/part-time')).toBe('remote');
    expect(jobSectionOf('/jobs/on-site')).toBe('on-site');
    expect(jobSectionOf('/jobs/post/status/abcdefghij')).toBe('post');
    expect(jobSectionOf('/jobs/listing/x-abcdefghij')).toBeNull();
  });
});
