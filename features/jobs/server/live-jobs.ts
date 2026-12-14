import 'server-only';

import type { PublicPostedJob } from '../logic/posted';
import { PostingUnavailableError, listLiveJobs } from './posted-store';

/** Live employer-posted jobs, or none when storage isn't available: job lists still show. */
export async function liveJobsOrNone(): Promise<PublicPostedJob[]> {
  try {
    return await listLiveJobs();
  } catch (error) {
    if (error instanceof PostingUnavailableError) return [];
    throw error;
  }
}
