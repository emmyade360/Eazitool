import 'server-only';

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { VisitorIdentity } from '@/lib/visitor-tracking';
import { hashReplyToObject, isRedisConfigured, redisPipeline, type RedisCommand } from '@/lib/redis';

export type StoredReview = {
  id: string;
  documentType: string;
  rating: number;
  comment: string | null;
  userEmail: string | null;
  visitorId: string;
  createdAt: string;
};

export type StoredVisitor = {
  id: string;
  ipHash: string;
  userAgent: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
  visitCount: number;
  lastPath: string | null;
};

export type FeedbackStore = {
  version: 1;
  reviews: StoredReview[];
  visitors: StoredVisitor[];
};

type ReviewInput = {
  documentType: string;
  rating: number;
  comment: string | null;
  userEmail: string | null;
  visitor: VisitorIdentity;
};

let writeQueue: Promise<unknown> = Promise.resolve();

function dataDirectory() {
  return process.env.EAZITOOL_DATA_DIR?.trim() || join(process.cwd(), 'data');
}

function storePath() {
  return join(dataDirectory(), 'feedback.json');
}

function cloneEmptyStore(): FeedbackStore {
  return { version: 1, reviews: [], visitors: [] };
}

function isFeedbackStore(value: unknown): value is FeedbackStore {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<FeedbackStore>;
  return candidate.version === 1 && Array.isArray(candidate.reviews) && Array.isArray(candidate.visitors);
}

async function readStore(): Promise<FeedbackStore> {
  try {
    const content = await readFile(storePath(), 'utf8');
    const parsed: unknown = JSON.parse(content);
    if (!isFeedbackStore(parsed)) throw new Error('Feedback JSON has an unsupported format.');
    return parsed;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return cloneEmptyStore();
    throw error;
  }
}

async function saveStore(store: FeedbackStore) {
  const directory = dataDirectory();
  await mkdir(directory, { recursive: true });
  const destination = storePath();
  const temporary = `${destination}.${randomUUID()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(store, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  await rename(temporary, destination);
}

function updateVisitor(store: FeedbackStore, visitor: VisitorIdentity, path?: string): StoredVisitor {
  const now = new Date().toISOString();
  const existing = store.visitors.find((item) => item.id === visitor.id);

  if (existing) {
    existing.ipHash = visitor.ipHash;
    existing.userAgent = visitor.userAgent;
    existing.lastSeenAt = now;
    if (path) {
      existing.visitCount += 1;
      existing.lastPath = path;
    }
    return existing;
  }

  const created: StoredVisitor = {
    id: visitor.id,
    ipHash: visitor.ipHash,
    userAgent: visitor.userAgent,
    firstSeenAt: now,
    lastSeenAt: now,
    visitCount: path ? 1 : 0,
    lastPath: path ?? null,
  };
  store.visitors.push(created);
  return created;
}

function queueWrite<T>(operation: (store: FeedbackStore) => T | Promise<T>): Promise<T> {
  const next = writeQueue.then(async () => {
    const store = await readStore();
    const result = await operation(store);
    await saveStore(store);
    return result;
  });

  // Keep later writes working even when one write fails.
  writeQueue = next.catch(() => undefined);
  return next;
}

// ─── Redis backend (production on Vercel) ─────────────────────────────────
//
// The JSON file above only survives on a long-lived server with a writable
// disk; Vercel's filesystem is read-only and per-instance. When Upstash is
// configured, feedback lives in Redis instead:
//   eazitool:fb:reviews          list of review JSON, newest first, capped
//   eazitool:fb:visitor:<id>     hash per visitor, expires after inactivity
//   eazitool:fb:visitors         sorted set of visitor ids by last-seen time

const REDIS_PREFIX = 'eazitool:fb:';
const REVIEWS_KEY = `${REDIS_PREFIX}reviews`;
const VISITORS_INDEX_KEY = `${REDIS_PREFIX}visitors`;
export const MAX_STORED_REVIEWS = 5000;
export const MAX_INDEXED_VISITORS = 20000;
const MAX_LISTED_VISITORS = 1000;
const VISITOR_TTL_SECONDS = 60 * 60 * 24 * 400;

const visitorKey = (id: string) => `${REDIS_PREFIX}visitor:${id}`;

function visitorCommands(visitor: VisitorIdentity, path?: string): RedisCommand[] {
  const now = new Date();
  const iso = now.toISOString();
  const key = visitorKey(visitor.id);
  const commands: RedisCommand[] = [
    ['HSETNX', key, 'firstSeenAt', iso],
    ['HSET', key, 'ipHash', visitor.ipHash, 'userAgent', visitor.userAgent ?? '', 'lastSeenAt', iso],
  ];
  if (path) {
    commands.push(['HSET', key, 'lastPath', path], ['HINCRBY', key, 'visitCount', 1]);
  } else {
    commands.push(['HSETNX', key, 'visitCount', 0]);
  }
  commands.push(
    ['EXPIRE', key, VISITOR_TTL_SECONDS],
    ['ZADD', VISITORS_INDEX_KEY, now.getTime(), visitor.id],
    // Keep only the most recently seen visitors in the index.
    ['ZREMRANGEBYRANK', VISITORS_INDEX_KEY, 0, -(MAX_INDEXED_VISITORS + 1)],
    ['HGETALL', key],
  );
  return commands;
}

function toStoredVisitor(id: string, hash: Record<string, string>): StoredVisitor | null {
  if (!hash.lastSeenAt) return null;
  return {
    id,
    ipHash: hash.ipHash ?? '',
    userAgent: hash.userAgent || null,
    firstSeenAt: hash.firstSeenAt ?? hash.lastSeenAt,
    lastSeenAt: hash.lastSeenAt,
    visitCount: Number(hash.visitCount) || 0,
    lastPath: hash.lastPath || null,
  };
}

function parseReview(raw: unknown): StoredReview | null {
  try {
    const value = JSON.parse(String(raw)) as StoredReview;
    return value && typeof value.id === 'string' && typeof value.rating === 'number' ? value : null;
  } catch {
    return null;
  }
}

async function redisRecordVisit(visitor: VisitorIdentity, path?: string): Promise<StoredVisitor> {
  const replies = await redisPipeline(visitorCommands(visitor, path));
  const stored = toStoredVisitor(visitor.id, hashReplyToObject(replies[replies.length - 1]));
  if (!stored) throw new Error('Visitor was not stored.');
  return stored;
}

async function redisRecordReview(input: ReviewInput): Promise<StoredReview> {
  const review: StoredReview = {
    id: randomUUID(),
    documentType: input.documentType,
    rating: input.rating,
    comment: input.comment,
    userEmail: input.userEmail,
    visitorId: input.visitor.id,
    createdAt: new Date().toISOString(),
  };
  await redisPipeline([
    ...visitorCommands(input.visitor),
    ['LPUSH', REVIEWS_KEY, JSON.stringify(review)],
    ['LTRIM', REVIEWS_KEY, 0, MAX_STORED_REVIEWS - 1],
  ]);
  return review;
}

async function redisReadStore(): Promise<FeedbackStore> {
  const [rawReviews, recentIds] = await redisPipeline([
    ['LRANGE', REVIEWS_KEY, 0, MAX_STORED_REVIEWS - 1],
    ['ZREVRANGE', VISITORS_INDEX_KEY, 0, MAX_LISTED_VISITORS - 1],
  ]);

  const reviews = (Array.isArray(rawReviews) ? rawReviews : [])
    .map(parseReview)
    .filter((review): review is StoredReview => review !== null);

  // Every reviewer's visitor record, plus the most recently seen visitors.
  const ids = [
    ...new Set([
      ...reviews.map((review) => review.visitorId),
      ...(Array.isArray(recentIds) ? recentIds.map(String) : []),
    ]),
  ];

  const visitors: StoredVisitor[] = [];
  for (let i = 0; i < ids.length; i += 500) {
    const batch = ids.slice(i, i + 500);
    const hashes = await redisPipeline(batch.map((id) => ['HGETALL', visitorKey(id)]));
    batch.forEach((id, index) => {
      const visitor = toStoredVisitor(id, hashReplyToObject(hashes[index]));
      if (visitor) visitors.push(visitor);
    });
  }

  return { version: 1, reviews, visitors };
}

// ─── Public API: Redis when configured, JSON file otherwise ───────────────

export function feedbackBackend(): 'redis' | 'file' {
  return isRedisConfigured() ? 'redis' : 'file';
}

export async function recordVisitorVisit(visitor: VisitorIdentity, path: string) {
  if (feedbackBackend() === 'redis') return redisRecordVisit(visitor, path);
  return queueWrite((store) => updateVisitor(store, visitor, path));
}

export async function recordReview(input: ReviewInput) {
  if (feedbackBackend() === 'redis') return redisRecordReview(input);
  return queueWrite((store) => {
    updateVisitor(store, input.visitor);
    const review: StoredReview = {
      id: randomUUID(),
      documentType: input.documentType,
      rating: input.rating,
      comment: input.comment,
      userEmail: input.userEmail,
      visitorId: input.visitor.id,
      createdAt: new Date().toISOString(),
    };
    store.reviews.push(review);
    return review;
  });
}

export async function getFeedbackStore(): Promise<FeedbackStore> {
  if (feedbackBackend() === 'redis') return redisReadStore();
  return readStore();
}
