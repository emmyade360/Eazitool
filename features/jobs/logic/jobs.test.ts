import { describe, expect, it } from 'vitest';
import { formatSalary, idFromSlug, isJobType, normalizeJob, openToNigeria, plainText, postedAgo, searchJobs, type JobicyJob } from './jobs';

const RAW: JobicyJob = {
  id: 168785,
  url: 'https://jobicy.com/jobs/168785-occupational-therapist',
  jobSlug: '168785-occupational-therapist',
  jobTitle: 'Occupational Therapist',
  companyName: 'Expressable',
  companyLogo: 'https://jobicy.com/logo.webp',
  jobIndustry: ['Healthcare &amp; Medical'],
  jobType: ['Part-Time'],
  jobTypeSlugs: ['part-time'],
  jobGeo: 'Belgium,  France',
  jobLevel: 'Any',
  jobExcerpt: 'W2 employment | $40 - $54/hour &hellip;',
  jobDescription: '<p>Hello</p>',
  pubDate: '2026-12-13T11:59:07+00:00',
  expiryDate: '2027-01-12T23:59:59+00:00',
  salaryMin: 40,
  salaryMax: 54,
  salaryCurrency: 'USD',
  salaryPeriod: 'hourly',
};

describe('normalizeJob', () => {
  it('turns a Jobicy job into clean display fields', () => {
    const job = normalizeJob(RAW);
    expect(job).toMatchObject({
      id: 168785,
      slug: '168785-occupational-therapist',
      company: 'Expressable',
      industries: ['Healthcare & Medical'],
      location: 'Belgium, France',
      level: '',
      excerpt: 'W2 employment | $40 - $54/hour …',
      salary: '$40–$54 / hour',
      url: RAW.url,
    });
  });

});

describe('helpers', () => {
  it('formats salaries per currency and period', () => {
    expect(formatSalary({ salaryMin: 60000, salaryMax: 80000, salaryCurrency: 'EUR', salaryPeriod: 'yearly' })).toBe('€60k–€80k / year');
    expect(formatSalary({ salaryMin: 3000, salaryCurrency: 'USD', salaryPeriod: 'monthly' })).toBe('$3,000 / month');
    expect(formatSalary({})).toBeNull();
  });

  it('knows which remote jobs are open to Nigeria', () => {
    for (const geo of ['Anywhere', 'EMEA', 'Africa', 'Nigeria, Ghana', 'Worldwide']) expect(openToNigeria(geo), geo).toBe(true);
    for (const geo of ['USA', 'Belgium, France', 'Europe', 'Canada, USA']) expect(openToNigeria(geo), geo).toBe(false);
  });

  it('decodes HTML text, reads IDs from slugs and accepts only known job types', () => {
    expect(plainText('<p>R&amp;D &#8211; <b>Lead</b>&nbsp;role</p>')).toBe('R&D – Lead role');
    expect(idFromSlug('168785-occupational-therapist')).toBe(168785);
    expect(idFromSlug('168785')).toBe(168785);
    expect(idFromSlug('abc-168785')).toBeNull();
    expect(idFromSlug('0-x')).toBeNull();
    expect(isJobType('part-time')).toBe(true);
    expect(isJobType('internship')).toBe(false);
  });

  it('says how long ago a job was posted', () => {
    const now = Date.parse('2026-12-14T12:00:00Z');
    expect(postedAgo('2026-12-14T11:59:30Z', now)).toBe('just now');
    expect(postedAgo('2026-12-14T09:00:00Z', now)).toBe('3 hours ago');
    expect(postedAgo('2026-12-13T12:00:00Z', now)).toBe('yesterday');
    expect(postedAgo('2026-12-10T12:00:00Z', now)).toBe('4 days ago');
  });

  it('searches title, company, industry and location with every word', () => {
    const jobs = [normalizeJob(RAW), normalizeJob({ ...RAW, id: 2, jobTitle: 'React Developer', companyName: 'Acme', jobIndustry: ['Engineering'], jobGeo: 'Anywhere' })];
    expect(searchJobs(jobs, 'react anywhere').map((j) => j.id)).toEqual([2]);
    expect(searchJobs(jobs, 'healthcare').map((j) => j.id)).toEqual([168785]);
    expect(searchJobs(jobs, '  ')).toHaveLength(2);
  });
});
