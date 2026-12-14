import 'server-only';
import sanitizeHtml from 'sanitize-html';
import { normalizeJob, openToNigeria, type Job, type JobScope, type JobType, type JobicyJob } from '../logic/jobs';

const API = 'https://jobicy.com/api/jobs';
/** Jobicy asks for no more than one sync an hour; Next's data cache enforces it. */
const REVALIDATE_SECONDS = 3600;

export class JobsUnavailableError extends Error {
  constructor() {
    super('Jobs are not available right now.');
    this.name = 'JobsUnavailableError';
  }
}

interface JobicyPage {
  jobs?: JobicyJob[];
  nextCursor?: string | null;
  hasMore?: boolean;
  success?: boolean;
}

async function getPage(params: Record<string, string>): Promise<JobicyPage> {
  const url = `${API}?${new URLSearchParams(params)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    next: { revalidate: REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) throw new JobsUnavailableError();
  const data = (await res.json()) as JobicyPage;
  if (data.success === false) throw new JobsUnavailableError();
  return data;
}

/**
 * Remote jobs, newest first. "nigeria" asks Jobicy for worldwide and EMEA
 * listings (up to two pages) and keeps those whose stated eligibility covers
 * Nigeria; "all" is the latest 100 of any location.
 */
export async function fetchRemoteJobs(type: JobType | null, scope: JobScope): Promise<Job[]> {
  if (type === null) return fetchAllTypes(scope);
  return fetchOneType(type, scope);
}

/** Every employment type Jobicy has, merged, so "All remote" holds every tab's jobs. */
const ALL_TYPES = ['full-time', 'part-time', 'contract', 'internship'] as const;

async function fetchAllTypes(scope: JobScope): Promise<Job[]> {
  const results = await Promise.allSettled(ALL_TYPES.map((t) => fetchOneType(t, scope)));
  const lists = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (lists.length === 0) throw new JobsUnavailableError();
  const seen = new Set<number>();
  return lists
    .flat()
    .filter((job) => !seen.has(job.id) && seen.add(job.id))
    .sort((a, b) => Date.parse(b.posted) - Date.parse(a.posted));
}

async function fetchOneType(type: (typeof ALL_TYPES)[number], scope: JobScope): Promise<Job[]> {
  const base: Record<string, string> = { count: '100', type };
  const raw: JobicyJob[] = [];
  try {
    if (scope === 'nigeria') {
      const first = await getPage({ ...base, geo: 'anywhere,emea' });
      raw.push(...(first.jobs ?? []));
      if (first.hasMore && first.nextCursor) {
        const second = await getPage({ ...base, geo: 'anywhere,emea', cursor: first.nextCursor }).catch(() => null);
        raw.push(...(second?.jobs ?? []));
      }
    } else {
      raw.push(...((await getPage(base)).jobs ?? []));
    }
  } catch (error) {
    if (error instanceof JobsUnavailableError) throw error;
    throw new JobsUnavailableError();
  }

  const seen = new Set<number>();
  return raw
    .filter((job) => job && typeof job.id === 'number' && !seen.has(job.id) && seen.add(job.id))
    .map(normalizeJob)
    .filter((job) => scope === 'all' || openToNigeria(job.location))
    .sort((a, b) => Date.parse(b.posted) - Date.parse(a.posted));
}

/** One job, or null when it is closed or unknown. */
export async function fetchJob(id: number): Promise<Job | null> {
  try {
    const data = await getPage({ jobId: String(id) });
    const raw = data.jobs?.[0];
    return raw ? normalizeJob(raw) : null;
  } catch {
    return null;
  }
}

/** Jobicy's description HTML, cut down to safe formatting. */
export function safeDescription(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'blockquote', 'a'],
    allowedAttributes: { a: ['href', 'rel', 'target'] },
    allowedSchemes: ['https', 'mailto'],
    transformTags: {
      h1: 'h2',
      a: (tagName, attribs) => ({ tagName, attribs: { ...attribs, rel: 'nofollow noopener noreferrer', target: '_blank' } }),
    },
  });
}
