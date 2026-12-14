import 'server-only';
import { unstable_cache } from 'next/cache';
import { ratingSummaries, type RatingSummary } from '@/lib/feedback-store';

/** Fewer ratings than this are too few to show, or to give to search engines. */
export const MIN_RATINGS_SHOWN = 5;

const cachedSummaries = unstable_cache(
  async () => {
    try {
      return await ratingSummaries();
    } catch {
      // No storage (local build without data) or an outage: show no stars.
      return {};
    }
  },
  ['tool-rating-summaries'],
  { revalidate: 3600 },
);

/** A tool's rating from real user reviews, or null when there are too few. */
export async function toolRating(toolId: string): Promise<RatingSummary | null> {
  const summary = (await cachedSummaries())[toolId];
  return summary && summary.count >= MIN_RATINGS_SHOWN ? summary : null;
}
