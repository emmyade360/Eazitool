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
