import 'server-only';
import { randomUUID } from 'node:crypto';
import { localStore } from './local-store';
import { isRedisConfigured, redisPipeline } from './redis';

type ReviewInput = {
  documentType: string;
  rating: number;
  comment: string | null;
  userEmail: string | null;
};

export type StoredReview = ReviewInput & { id: string; createdAt: string };

const file = localStore('feedback.json', (): { version: number; reviews: StoredReview[] } => ({ version: 1, reviews: [] }));
const REVIEWS_KEY = 'eazitool:fb:reviews';
export const MAX_STORED_REVIEWS = 5000;
const INBOX_SIZE = 200;

export async function recordReview(input: ReviewInput) {
  const review: StoredReview = { ...input, id: randomUUID(), createdAt: new Date().toISOString() };
  if (isRedisConfigured()) {
    await redisPipeline([
      ['LPUSH', REVIEWS_KEY, JSON.stringify(review)],
      ['LTRIM', REVIEWS_KEY, 0, MAX_STORED_REVIEWS - 1],
    ]);
  } else {
    await file.update((store) => ({ version: 1, reviews: [...store.reviews, review].slice(-MAX_STORED_REVIEWS) }));
  }
  return review;
}

function validReview(review: StoredReview): boolean {
  return review && typeof review.id === 'string' && Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5
    && Number.isFinite(Date.parse(review.createdAt));
}

export async function recentReviews(): Promise<StoredReview[]> {
  if (!isRedisConfigured()) {
    const { reviews } = await file.read();
    return reviews.filter(validReview).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, INBOX_SIZE);
  }
  const [entries] = await redisPipeline([['LRANGE', REVIEWS_KEY, 0, INBOX_SIZE - 1]]);
  return (entries as string[]).flatMap((entry) => {
    try {
      const review = JSON.parse(entry);
      return validReview(review) ? [review] : [];
    } catch {
      return [];
    }
  });
}

export type RatingSummary = { count: number; average: number };

/** Average rating and count per tool, over every stored review. */
export async function ratingSummaries(): Promise<Record<string, RatingSummary>> {
  let reviews: StoredReview[];
  if (isRedisConfigured()) {
    const [entries] = await redisPipeline([['LRANGE', REVIEWS_KEY, 0, MAX_STORED_REVIEWS - 1]]);
    reviews = (entries as string[]).flatMap((entry) => {
      try {
        return [JSON.parse(entry) as StoredReview];
      } catch {
        return [];
      }
    });
  } else {
    reviews = (await file.read()).reviews;
  }
  return summarise(reviews.filter(validReview));
}

export function summarise(reviews: Pick<StoredReview, 'documentType' | 'rating'>[]): Record<string, RatingSummary> {
  const totals: Record<string, { count: number; sum: number }> = {};
  for (const { documentType, rating } of reviews) {
    const entry = (totals[documentType] ??= { count: 0, sum: 0 });
    entry.count += 1;
    entry.sum += rating;
  }
  return Object.fromEntries(
    Object.entries(totals).map(([tool, { count, sum }]) => [tool, { count, average: Math.round((sum / count) * 10) / 10 }]),
  );
}
