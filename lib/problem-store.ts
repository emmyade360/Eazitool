import 'server-only';
import { after } from 'next/server';
import { localStore } from './local-store';
import { isRedisConfigured, redisPipeline } from './redis';
import { groupProblems, type ProblemReport, type StoredProblem } from './problems';

/**
 * The newest problems, kept as one capped list: Redis in production
 * (eazitool:problems), data/problems.json locally.
 */

const KEY = 'eazitool:problems';
export const MAX_PROBLEMS = 300;
const KEEP_SECONDS = 30 * 24 * 60 * 60;
const DAY = 86_400_000;
const file = localStore<StoredProblem[]>('problems.json', () => []);

export async function recordProblem(report: ProblemReport, now = Date.now()): Promise<void> {
  const problem: StoredProblem = { ...report, at: new Date(now).toISOString() };
  if (isRedisConfigured()) {
    await redisPipeline([
      ['LPUSH', KEY, JSON.stringify(problem)],
      ['LTRIM', KEY, 0, MAX_PROBLEMS - 1],
      ['EXPIRE', KEY, KEEP_SECONDS],
    ]);
  } else {
    await file.update((list) => [problem, ...list].slice(0, MAX_PROBLEMS));
  }
}

async function recentProblems(): Promise<StoredProblem[]> {
  if (!isRedisConfigured()) return file.read();
  const [raw] = await redisPipeline([['LRANGE', KEY, 0, MAX_PROBLEMS - 1]]);
  return ((raw as unknown[]) ?? []).flatMap((item) => {
    try {
      const problem = JSON.parse(String(item)) as StoredProblem;
      return problem && typeof problem.at === 'string' ? [problem] : [];
    } catch {
      return [];
    }
  });
}

/** What the admin sees: counts for the last day and week, grouped faults, and the raw log. */
export async function problemSummary(now = Date.now()) {
  const all = await recentProblems();
  const since = (ms: number) => new Date(now - ms).toISOString();
  const week = all.filter((p) => p.at >= since(7 * DAY));
  return {
    lastDay: all.filter((p) => p.at >= since(DAY)).length,
    lastWeek: week.length,
    groups: groupProblems(week),
    log: all.slice(0, 100),
  };
}

/** Never lets reporting a problem become a second problem. */
export async function recordProblemQuietly(report: ProblemReport): Promise<void> {
  try {
    await recordProblem(report);
  } catch (error) {
    console.error('[problems] could not record', error);
  }
}

/**
 * Logs a server failure that a route caught and answered (so Next's own
 * error hook never sees it). Runs after the response is sent where it can.
 */
export function logServerProblem(where: string, error: unknown, path?: string): void {
  const report = {
    source: 'server' as const,
    where,
    message: (error instanceof Error ? error.message : String(error)).slice(0, 300) || 'Unknown error',
    ...(path ? { path } : {}),
  };
  try {
    after(() => recordProblemQuietly(report));
  } catch {
    // Outside a request (tests, scripts): record straight away.
    void recordProblemQuietly(report);
  }
}
