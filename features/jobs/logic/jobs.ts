/**
 * Remote jobs from Jobicy's public API, shaped for Eazitool's job pages.
 * Pure helpers here; fetching lives in ../server/jobicy.ts.
 *
 * Jobicy's fair-use terms (github.com/Jobicy/remote-jobs-api): keep Jobicy
 * credited as the source with its job URL, don't present listings as our own,
 * and don't poll more than once an hour.
 */

export type JobType = 'full-time' | 'part-time';
export const JOB_TYPES: readonly JobType[] = ['full-time', 'part-time'];

export function isJobType(value: unknown): value is JobType {
  return JOB_TYPES.includes(value as JobType);
}

/** Who can apply: jobs open to applicants in Nigeria, or every remote job. */
export type JobScope = 'nigeria' | 'all';

export interface Job {
  id: number;
  /** Jobicy's ID-plus-title slug, used in our job page address. */
  slug: string;
  title: string;
  company: string;
  industries: string[];
  /** Display values such as "Full-Time". */
  types: string[];
  typeSlugs: string[];
  location: string;
  level: string;
  excerpt: string;
  /** Raw HTML from Jobicy: sanitise before showing. */
  descriptionHtml: string;
  posted: string;
  expires: string | null;
  salary: string | null;
  /** The listing on Jobicy (required attribution link). */
  url: string;
}

/** The raw job object Jobicy returns. */
export interface JobicyJob {
  id: number;
  url: string;
  jobSlug: string;
  jobTitle: string;
  companyName: string;
  companyLogo: string | false | null;
  jobIndustry?: string[];
  jobType?: string[];
  jobTypeSlugs?: string[];
  jobGeo?: string;
  jobLevel?: string;
  jobExcerpt?: string;
  jobDescription?: string;
  pubDate: string;
  expiryDate?: string | null;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  salaryPeriod?: string;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };

/** Plain text from Jobicy's HTML-ish excerpts. */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
      if (code[0] === '#') {
        const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : match;
      }
      return ENTITIES[code.toLowerCase()] ?? match;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

const PERIODS: Record<string, string> = { hourly: 'hour', daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year', annually: 'year', annual: 'year' };

/** "$40–$54 / hour", "€60k–€80k / year", or null when no salary is given. */
export function formatSalary(job: Pick<JobicyJob, 'salaryMin' | 'salaryMax' | 'salaryCurrency' | 'salaryPeriod'>): string | null {
  const { salaryMin: min, salaryMax: max, salaryCurrency: currency, salaryPeriod: period } = job;
  if (!min && !max) return null;
  const fmt = (n: number) => {
    const short = n >= 10_000 && n % 1000 === 0 ? `${n / 1000}k` : n >= 10_000 ? `${Math.round(n / 1000)}k` : n.toLocaleString('en-US');
    try {
      const symbol = new Intl.NumberFormat('en', { style: 'currency', currency: currency || 'USD', currencyDisplay: 'narrowSymbol' })
        .formatToParts(0)
        .find((p) => p.type === 'currency')?.value;
      return `${symbol ?? ''}${short}`;
    } catch {
      return `${short} ${currency ?? ''}`.trim();
    }
  };
  const range = min && max && min !== max ? `${fmt(min)}–${fmt(max)}` : fmt((min || max)!);
  const per = period ? PERIODS[period.toLowerCase()] : undefined;
  return per ? `${range} / ${per}` : range;
}

/** Remote jobs a person in Nigeria can apply for: worldwide, EMEA or Africa. */
export function openToNigeria(location: string): boolean {
  return /\b(anywhere|worldwide|global|emea|africa|nigeria)\b/i.test(location);
}

export function normalizeJob(raw: JobicyJob): Job {
  return {
    id: raw.id,
    slug: raw.jobSlug || String(raw.id),
    title: plainText(raw.jobTitle),
    company: plainText(raw.companyName || 'Company'),
    industries: (raw.jobIndustry ?? []).map(plainText),
    types: raw.jobType ?? [],
    typeSlugs: raw.jobTypeSlugs ?? [],
    location: (raw.jobGeo || 'Anywhere').replace(/\s*,\s*/g, ', '),
    level: raw.jobLevel && raw.jobLevel !== 'Any' ? raw.jobLevel : '',
    excerpt: plainText(raw.jobExcerpt ?? ''),
    descriptionHtml: raw.jobDescription ?? '',
    posted: raw.pubDate,
    expires: raw.expiryDate ?? null,
    salary: formatSalary(raw),
    url: raw.url,
  };
}

/** "3 hours ago", "2 days ago". */
export function postedAgo(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (!Number.isFinite(minutes)) return '';
  if (minutes < 60) return minutes <= 1 ? 'just now' : `${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** Keyword search over title, company, industry and location. */
export function searchJobs(jobs: Job[], query: string): Job[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return jobs;
  return jobs.filter((job) => {
    const haystack = [job.title, job.company, job.location, job.level, ...job.industries, ...job.types].join(' ').toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}

/** The numeric ID at the start of a job page slug ("168785-occupational-therapist"). */
export function idFromSlug(slug: string): number | null {
  const match = /^(\d{1,16})(?:-|$)/.exec(slug);
  const id = match ? Number(match[1]) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export const JOB_TYPE_LABEL: Record<JobType, string> = { 'full-time': 'Full-time', 'part-time': 'Part-time' };
