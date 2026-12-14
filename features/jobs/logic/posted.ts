/**
 * Jobs that employers post on Eazitool. An admin checks each one before it
 * is shown to the public. Pure helpers here: validation, addresses, display.
 * Storage lives in ../server/posted-store.ts.
 */

import { formatSalary } from './jobs';

export const WORKPLACES = ['remote', 'on-site', 'hybrid'] as const;
export type Workplace = (typeof WORKPLACES)[number];
export const WORKPLACE_LABEL: Record<Workplace, string> = { remote: 'Remote', 'on-site': 'On-site', hybrid: 'Hybrid' };

export const POSTED_JOB_TYPES = ['full-time', 'part-time', 'contract', 'internship'] as const;
export type PostedJobType = (typeof POSTED_JOB_TYPES)[number];
export const POSTED_JOB_TYPE_LABEL: Record<PostedJobType, string> = {
  'full-time': 'Full-time',
  'part-time': 'Part-time',
  contract: 'Contract',
  internship: 'Internship',
};

export const SALARY_CURRENCIES = ['NGN', 'USD'] as const;
export type SalaryCurrency = (typeof SALARY_CURRENCIES)[number];
export const SALARY_PERIODS = ['month', 'year', 'hour'] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];

/** What the employer fills in. */
export interface JobSubmission {
  title: string;
  company: string;
  companyWebsite: string | null;
  workplace: Workplace;
  /** City and state, e.g. "Ikeja, Lagos". For remote jobs, who can apply. */
  location: string;
  type: PostedJobType;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: SalaryCurrency;
  salaryPeriod: SalaryPeriod;
  /** Plain text; blank lines start paragraphs, "-" or "•" lines are bullets. */
  description: string;
  /** A web address or an email address. */
  applyTo: string;
  /** Last day applications are accepted, YYYY-MM-DD (Lagos time). */
  closesOn: string;
  /** Private: only the admin sees these. */
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
}

/**
 * pending: waiting for the admin. approved: public until it closes.
 * rejected: the admin turned it down. removed: the admin took it down after
 * approving it. closed: the employer closed it.
 */
export type PostedJobStatus = 'pending' | 'approved' | 'rejected' | 'removed' | 'closed';

export interface PostedJob extends JobSubmission {
  id: string;
  status: PostedJobStatus;
  createdAt: string;
  reviewedAt: string | null;
  /** Shown to the employer on their status page. */
  reviewNote: string | null;
  /** sha256 of the employer's private status-page key. */
  keyHash: string;
}

/** The fields anyone may see once a job is approved. */
export type PublicPostedJob = Omit<PostedJob, 'contactName' | 'contactEmail' | 'contactPhone' | 'keyHash' | 'reviewNote'>;

export function toPublic(job: PostedJob): PublicPostedJob {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { contactName, contactEmail, contactPhone, keyHash, reviewNote, ...rest } = job;
  return rest;
}

export const LIMITS = {
  title: [4, 100],
  company: [2, 100],
  location: [2, 100],
  description: [80, 8000],
  contactName: [2, 80],
  url: 300,
  email: 254,
  reviewNote: 500,
  maxSalary: 1_000_000_000,
  /** Days ahead an employer may set the closing date. */
  maxOpenDays: 90,
  defaultOpenDays: 30,
} as const;

export type FieldErrors = Partial<Record<keyof JobSubmission | 'confirm', string>>;

export type ValidationResult = { ok: true; value: JobSubmission } | { ok: false; errors: FieldErrors };

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;

export function isEmail(value: string): boolean {
  return value.length <= LIMITS.email && EMAIL.test(value);
}

/** An http(s) address with a real-looking host, normalised; null if not one. */
export function normalizeUrl(value: string): string | null {
  const raw = value.trim();
  if (!raw || raw.length > LIMITS.url || /\s/.test(raw)) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(url.hostname)) return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Today's date in Lagos as YYYY-MM-DD. */
export function lagosDate(now = Date.now()): string {
  return new Date(now + 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "2026-02-31" and "2026-13-01" are not. */
export function isRealDate(date: string): boolean {
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

/** The moment a job stops being shown: the end of its closing day in Lagos. */
export function closesAt(closesOn: string): number {
  return Date.parse(`${closesOn}T23:59:59.999+01:00`);
}

export function isExpired(job: Pick<PostedJob, 'closesOn'>, now = Date.now()): boolean {
  return closesAt(job.closesOn) < now;
}

const text = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
/** Collapses runs of spaces; keeps one line. */
const line = (v: unknown) => text(v).replace(/\s+/g, ' ').trim();

function amount(v: unknown): number | null | 'bad' {
  const raw = text(v).replace(/[,\s₦$]/g, '');
  if (!raw) return null;
  if (!/^\d+$/.test(raw)) return 'bad';
  const n = Number(raw);
  return n <= LIMITS.maxSalary ? n : 'bad';
}

function oneOf<T extends string>(values: readonly T[], v: unknown): T | null {
  return values.includes(v as T) ? (v as T) : null;
}

/** Checks an employer's form. `input` is untrusted (JSON from the browser). */
export function validateSubmission(input: unknown, now = Date.now()): ValidationResult {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const errors: FieldErrors = {};

  const sized = (field: 'title' | 'company' | 'location' | 'contactName', label: string, missing: string) => {
    const value = line(src[field]);
    const [min, max] = LIMITS[field];
    if (value.length < min) errors[field] = value ? `${label} is too short.` : missing;
    else if (value.length > max) errors[field] = `${label} must be ${max} characters or fewer.`;
    return value;
  };

  const title = sized('title', 'Job title', 'Enter the job title.');
  const company = sized('company', 'Company name', 'Enter the company name.');

  let companyWebsite: string | null = null;
  if (line(src.companyWebsite)) {
    companyWebsite = normalizeUrl(line(src.companyWebsite));
    if (!companyWebsite) errors.companyWebsite = 'Enter a web address such as https://yourcompany.com, or leave it empty.';
  }

  const workplace = oneOf(WORKPLACES, src.workplace);
  if (!workplace) errors.workplace = 'Choose remote, on-site or hybrid.';

  let location = line(src.location);
  if (workplace === 'remote' && !location) location = 'Nigeria';
  else location = sized('location', 'Location', 'Enter where the job is, e.g. Ikeja, Lagos.');

  const type = oneOf(POSTED_JOB_TYPES, src.type);
  if (!type) errors.type = 'Choose the job type.';

  const salaryMin = amount(src.salaryMin);
  const salaryMax = amount(src.salaryMax);
  if (salaryMin === 'bad' || salaryMax === 'bad') errors.salaryMin = 'Enter salary as whole numbers, e.g. 150000.';
  else if (salaryMin !== null && salaryMax !== null && salaryMax < salaryMin) errors.salaryMin = 'The highest salary can’t be below the lowest.';
  const salaryCurrency = oneOf(SALARY_CURRENCIES, src.salaryCurrency) ?? 'NGN';
  const salaryPeriod = oneOf(SALARY_PERIODS, src.salaryPeriod) ?? 'month';

  const description = text(src.description)
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const [dMin, dMax] = LIMITS.description;
  if (description.length < dMin) errors.description = `Describe the job in at least ${dMin} characters: the duties, who you’re looking for and the benefits.`;
  else if (description.length > dMax) errors.description = `The description must be ${dMax.toLocaleString('en-US')} characters or fewer.`;

  let applyTo = line(src.applyTo);
  if (isEmail(applyTo)) {
    applyTo = applyTo.toLowerCase();
  } else {
    const url = normalizeUrl(applyTo);
    if (url) applyTo = url;
    else errors.applyTo = 'Enter the email address or web page where people apply.';
  }

  const today = lagosDate(now);
  let closesOn = line(src.closesOn) || addDays(today, LIMITS.defaultOpenDays);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(closesOn) || !isRealDate(closesOn)) {
    errors.closesOn = 'Choose a closing date.';
  } else if (closesOn < today) {
    errors.closesOn = 'The closing date has already passed.';
  } else if (closesOn > addDays(today, LIMITS.maxOpenDays)) {
    errors.closesOn = `Choose a closing date within ${LIMITS.maxOpenDays} days.`;
  }
  closesOn = closesOn.slice(0, 10);

  const contactName = sized('contactName', 'Your name', 'Enter your name.');
  const contactEmail = line(src.contactEmail).toLowerCase();
  if (!isEmail(contactEmail)) errors.contactEmail = 'Enter an email address we can reach you on.';
  let contactPhone: string | null = line(src.contactPhone) || null;
  if (contactPhone && !/^\+?[\d\s()-]{7,20}$/.test(contactPhone)) errors.contactPhone = 'Enter a phone number such as 0803 123 4567, or leave it empty.';
  if (contactPhone) contactPhone = contactPhone.replace(/\s+/g, ' ');

  if (src.confirm !== true && src.confirm !== 'on' && src.confirm !== 'true') {
    errors.confirm = 'Please confirm the job is real and free to apply for.';
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      title,
      company,
      companyWebsite,
      workplace: workplace!,
      location,
      type: type!,
      salaryMin: salaryMin as number | null,
      salaryMax: salaryMax as number | null,
      salaryCurrency,
      salaryPeriod,
      description,
      applyTo,
      closesOn,
      contactName,
      contactEmail,
      contactPhone,
    },
  };
}

// ─── Addresses ─────────────────────────────────────────────────────────────

const ID_PATTERN = /^[a-z2-7]{10}$/;

export function isPostedJobId(value: string): boolean {
  return ID_PATTERN.test(value);
}

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

/** "/jobs/listing/sales-executive-lagos-ab2cd3ef4g" */
export function postedJobPath(job: Pick<PostedJob, 'id' | 'title' | 'location' | 'workplace'>): string {
  const words = slugify(job.workplace === 'remote' ? job.title : `${job.title} ${job.location}`);
  return `/jobs/listing/${words ? `${words}-` : ''}${job.id}`;
}

/** The job ID at the end of a listing slug. */
export function idFromListingSlug(slug: string): string | null {
  const id = slug.slice(slug.lastIndexOf('-') + 1);
  return isPostedJobId(id) ? id : null;
}

export function statusPagePath(id: string, key: string): string {
  return `/jobs/post/status/${id}?key=${encodeURIComponent(key)}`;
}

// ─── Display ───────────────────────────────────────────────────────────────

const SALARY_PERIOD_WORD: Record<SalaryPeriod, string> = { month: 'monthly', year: 'yearly', hour: 'hourly' };

export function postedSalary(job: Pick<JobSubmission, 'salaryMin' | 'salaryMax' | 'salaryCurrency' | 'salaryPeriod'>): string | null {
  return formatSalary({
    salaryMin: job.salaryMin ?? undefined,
    salaryMax: job.salaryMax ?? undefined,
    salaryCurrency: job.salaryCurrency,
    salaryPeriod: SALARY_PERIOD_WORD[job.salaryPeriod],
  });
}

export function placeLabel(job: Pick<JobSubmission, 'workplace' | 'location'>): string {
  return job.workplace === 'on-site' ? job.location : `${WORKPLACE_LABEL[job.workplace]} · ${job.location}`;
}

export function applyHref(applyTo: string, jobTitle: string): string {
  return isEmail(applyTo) ? `mailto:${applyTo}?subject=${encodeURIComponent(`Application: ${jobTitle}`)}` : applyTo;
}

export type DescriptionBlock = { kind: 'p'; text: string } | { kind: 'ul'; items: string[] };

const BULLET = /^\s*(?:[-•*▪●–]|\d{1,2}[.)])\s+/;

/** Splits plain-text descriptions into paragraphs and bullet lists. */
export function descriptionBlocks(description: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];
  for (const chunk of description.split(/\n{2,}/)) {
    let para: string[] = [];
    const flush = () => {
      if (para.length) blocks.push({ kind: 'p', text: para.join('\n') });
      para = [];
    };
    for (const raw of chunk.split('\n')) {
      if (!raw.trim()) continue;
      if (BULLET.test(raw)) {
        flush();
        const item = raw.replace(BULLET, '').trim();
        const last = blocks[blocks.length - 1];
        if (last?.kind === 'ul') last.items.push(item);
        else blocks.push({ kind: 'ul', items: [item] });
      } else {
        para.push(raw.trim());
      }
    }
    flush();
    // A blank line ends a list, so the next list starts a new block.
    blocks.push({ kind: 'p', text: '' });
  }
  return blocks.filter((b) => b.kind === 'ul' || b.text);
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Simple HTML for structured data (Google Jobs wants HTML descriptions). */
export function descriptionHtml(description: string): string {
  return descriptionBlocks(description)
    .map((b) => (b.kind === 'p' ? `<p>${escapeHtml(b.text).replace(/\n/g, '<br>')}</p>` : `<ul>${b.items.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`))
    .join('');
}

/** A one-line preview for job cards. */
export function excerptOf(description: string, max = 180): string {
  const flat = description.replace(BULLET, '').replace(/\n\s*(?:[-•*▪●–]|\d{1,2}[.)])\s+/g, '; ').replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : flat;
}

export function searchPostedJobs<T extends PublicPostedJob>(jobs: T[], query: string): T[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return jobs;
  return jobs.filter((job) => {
    const haystack = [job.title, job.company, job.location, WORKPLACE_LABEL[job.workplace], POSTED_JOB_TYPE_LABEL[job.type], job.description]
      .join(' ')
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}
