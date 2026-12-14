import 'server-only';

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isRedisConfigured, redisPipeline, type RedisCommand } from '@/lib/redis';
import { LIMITS, closesAt, isExpired, toPublic, type JobSubmission, type PostedJob, type PublicPostedJob } from '../logic/posted';

/**
 * Where employer-posted jobs live. With Upstash configured (production):
 *   eazitool:jobs:post:<id>   the job as JSON
 *   eazitool:jobs:pending     sorted set of ids waiting for review, by submit time
 *   eazitool:jobs:approved    sorted set of approved ids, by closing time
 *   eazitool:jobs:ended       sorted set of rejected/removed/closed ids, by review time (capped)
 * Without it (local development and tests), one JSON file in EAZITOOL_DATA_DIR.
 */

export class PostingUnavailableError extends Error {
  constructor(message = 'Job posting is not available right now.') {
    super(message);
    this.name = 'PostingUnavailableError';
  }
}

/** Too many jobs are already waiting for review: stops a flood of spam. */
export class ReviewQueueFullError extends Error {
  constructor() {
    super('Too many jobs are waiting for review. Please try again tomorrow.');
    this.name = 'ReviewQueueFullError';
  }
}

export const MAX_PENDING = 300;
const MAX_ENDED = 300;
const DAY = 24 * 60 * 60 * 1000;
/** How long an ended or closed job's record (and status page) is kept. */
const ENDED_KEEP_MS = 60 * DAY;

type Group = 'pending' | 'approved' | 'ended';

function groupOf(status: PostedJob['status']): Group {
  return status === 'pending' ? 'pending' : status === 'approved' ? 'approved' : 'ended';
}

interface Backend {
  get(id: string): Promise<PostedJob | null>;
  put(job: PostedJob): Promise<void>;
  list(group: Group): Promise<PostedJob[]>;
  countPending(): Promise<number>;
}

// ─── Redis ─────────────────────────────────────────────────────────────────

const PREFIX = 'eazitool:jobs:';
const postKey = (id: string) => `${PREFIX}post:${id}`;
const groupKey = (group: Group) => `${PREFIX}${group}`;
const GROUPS: Group[] = ['pending', 'approved', 'ended'];

function parse(raw: unknown): PostedJob | null {
  if (typeof raw !== 'string') return null;
  try {
    const job = JSON.parse(raw) as PostedJob;
    return job && typeof job.id === 'string' && typeof job.status === 'string' ? job : null;
  } catch {
    return null;
  }
}

function score(job: PostedJob): number {
  if (job.status === 'pending') return Date.parse(job.createdAt);
  if (job.status === 'approved') return closesAt(job.closesOn);
  return Date.parse(job.reviewedAt ?? job.createdAt);
}

/** Keep a record a while after it stops mattering, then let Redis drop it. */
function keepForMs(job: PostedJob, now: number): number {
  if (job.status === 'pending') return 120 * DAY;
  if (job.status === 'approved') return Math.max(closesAt(job.closesOn) - now, 0) + ENDED_KEEP_MS;
  return ENDED_KEEP_MS;
}

export function redisPutCommands(job: PostedJob, now = Date.now()): RedisCommand[] {
  const group = groupOf(job.status);
  const commands: RedisCommand[] = [
    ['SET', postKey(job.id), JSON.stringify(job), 'PX', keepForMs(job, now)],
    ...GROUPS.filter((g) => g !== group).map((g): RedisCommand => ['ZREM', groupKey(g), job.id]),
    ['ZADD', groupKey(group), score(job), job.id],
  ];
  if (group === 'ended') commands.push(['ZREMRANGEBYRANK', groupKey('ended'), 0, -(MAX_ENDED + 1)]);
  return commands;
}

const redisBackend: Backend = {
  async get(id) {
    const [raw] = await redisPipeline([['GET', postKey(id)]]);
    return parse(raw);
  },
  async put(job) {
    await redisPipeline(redisPutCommands(job));
  },
  async list(group) {
    const now = Date.now();
    const cleanup: RedisCommand[] =
      // Approved jobs that closed over a month ago no longer need listing.
      group === 'approved' ? [['ZREMRANGEBYSCORE', groupKey('approved'), '-inf', now - 30 * DAY]] : [];
    const replies = await redisPipeline([...cleanup, ['ZRANGE', groupKey(group), 0, -1]]);
    const ids = (replies[replies.length - 1] as unknown[] | null) ?? [];
    if (ids.length === 0) return [];
    const [values] = await redisPipeline([['MGET', ...ids.map((id) => postKey(String(id)))]]);
    return ((values as unknown[]) ?? []).map(parse).filter((job): job is PostedJob => job !== null);
  },
  async countPending() {
    const [count] = await redisPipeline([['ZCARD', groupKey('pending')]]);
    return Number(count) || 0;
  },
};

// ─── JSON file (local development) ─────────────────────────────────────────

interface FileStore {
  version: 1;
  jobs: PostedJob[];
}

const filePath = () => join(process.env.EAZITOOL_DATA_DIR?.trim() || join(process.cwd(), 'data'), 'posted-jobs.json');

async function readFileStore(): Promise<FileStore> {
  try {
    const parsed = JSON.parse(await readFile(filePath(), 'utf8')) as FileStore;
    if (parsed?.version === 1 && Array.isArray(parsed.jobs)) return parsed;
    throw new Error('posted-jobs.json has an unsupported format.');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { version: 1, jobs: [] };
    throw error;
  }
}

let fileQueue: Promise<unknown> = Promise.resolve();

const fileBackend: Backend = {
  async get(id) {
    return (await readFileStore()).jobs.find((job) => job.id === id) ?? null;
  },
  put(job) {
    const next = fileQueue.then(async () => {
      const store = await readFileStore();
      const index = store.jobs.findIndex((j) => j.id === job.id);
      if (index >= 0) store.jobs[index] = job;
      else store.jobs.push(job);
      const destination = filePath();
      await mkdir(join(destination, '..'), { recursive: true });
      const temporary = `${destination}.${randomBytes(6).toString('hex')}.tmp`;
      await writeFile(temporary, `${JSON.stringify(store, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
      await rename(temporary, destination);
    });
    fileQueue = next.catch(() => undefined);
    return next;
  },
  async list(group) {
    return (await readFileStore()).jobs.filter((job) => groupOf(job.status) === group);
  },
  async countPending() {
    return (await this.list('pending')).length;
  },
};

function backend(): Backend {
  if (isRedisConfigured()) return redisBackend;
  // Vercel's disk is read-only and per-instance: a file store would lose jobs.
  if (process.env.VERCEL) throw new PostingUnavailableError();
  return fileBackend;
}

async function guarded<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof PostingUnavailableError || error instanceof ReviewQueueFullError) throw error;
    console.error('[posted-jobs]', error);
    throw new PostingUnavailableError();
  }
}

// ─── Keys for the employer's private status page ───────────────────────────

const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

function newId(): string {
  return Array.from(randomBytes(10), (b) => ID_ALPHABET[b & 31]).join('');
}

export function hashKey(key: string): string {
  return createHash('sha256').update(`eazitool:job-status:${key}`).digest('hex');
}

function keyMatches(job: PostedJob, key: string): boolean {
  if (!key || key.length > 100) return false;
  const a = Buffer.from(hashKey(key));
  const b = Buffer.from(job.keyHash);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ─── Public API ────────────────────────────────────────────────────────────

/** Saves a new job for review. Returns it with the employer's private key. */
export async function submitJob(submission: JobSubmission, now = Date.now()): Promise<{ job: PostedJob; key: string }> {
  return guarded(async () => {
    const store = backend();
    if ((await store.countPending()) >= MAX_PENDING) throw new ReviewQueueFullError();
    const key = randomBytes(18).toString('base64url');
    const job: PostedJob = {
      ...submission,
      id: newId(),
      status: 'pending',
      createdAt: new Date(now).toISOString(),
      reviewedAt: null,
      reviewNote: null,
      keyHash: hashKey(key),
    };
    await store.put(job);
    return { job, key };
  });
}

export async function getPostedJob(id: string): Promise<PostedJob | null> {
  return guarded(() => backend().get(id));
}

/** An approved job that is still open, for its public page. */
export async function getLiveJob(id: string, now = Date.now()): Promise<PublicPostedJob | null> {
  const job = await getPostedJob(id);
  return job && job.status === 'approved' && !isExpired(job, now) ? toPublic(job) : null;
}

/** Approved, still-open jobs, newest approval first. */
export async function listLiveJobs(now = Date.now()): Promise<PublicPostedJob[]> {
  const jobs = await guarded(() => backend().list('approved'));
  return jobs
    .filter((job) => !isExpired(job, now))
    .sort((a, b) => (b.reviewedAt ?? b.createdAt).localeCompare(a.reviewedAt ?? a.createdAt))
    .map(toPublic);
}

/** For the admin: every job in a group, newest first (pending: oldest first). */
export async function listForReview(group: Group, now = Date.now()): Promise<PostedJob[]> {
  const jobs = await guarded(async () => {
    const store = backend();
    if (group === 'pending') return store.list(group);
    const [approved, ended] = await Promise.all([store.list('approved'), group === 'ended' ? store.list('ended') : []]);
    return [...ended, ...approved.filter((job) => isExpired(job, now) === (group === 'ended'))];
  });
  return group === 'pending'
    ? jobs.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    : jobs.sort((a, b) => (b.reviewedAt ?? b.createdAt).localeCompare(a.reviewedAt ?? a.createdAt));
}

export type ReviewDecision = 'approve' | 'reject' | 'remove';

/**
 * The admin's decision. approve and reject apply to pending jobs; remove
 * takes down an approved one. Returns null when the job isn't in that state
 * (already decided in another tab, for example).
 */
export async function reviewJob(id: string, decision: ReviewDecision, note: string | null, now = Date.now()): Promise<PostedJob | null> {
  return guarded(async () => {
    const store = backend();
    const job = await store.get(id);
    if (!job) return null;
    const from = decision === 'remove' ? 'approved' : 'pending';
    if (job.status !== from) return null;
    const updated: PostedJob = {
      ...job,
      status: decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'removed',
      reviewedAt: new Date(now).toISOString(),
      reviewNote: note?.trim().slice(0, LIMITS.reviewNote) || null,
    };
    await store.put(updated);
    return updated;
  });
}

/** The job, if `key` is the employer's private key for it. */
export async function getJobForEmployer(id: string, key: string): Promise<PostedJob | null> {
  const job = await getPostedJob(id);
  return job && keyMatches(job, key) ? job : null;
}

/** The employer closes their own job (filled, or posted by mistake). */
export async function closeJobAsEmployer(id: string, key: string, now = Date.now()): Promise<PostedJob | null> {
  return guarded(async () => {
    const store = backend();
    const job = await store.get(id);
    if (!job || !keyMatches(job, key) || (job.status !== 'pending' && job.status !== 'approved')) return null;
    const updated: PostedJob = { ...job, status: 'closed', reviewedAt: new Date(now).toISOString() };
    await store.put(updated);
    return updated;
  });
}
