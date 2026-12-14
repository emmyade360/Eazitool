/**
 * Problems for the admin's Problems page: a download or export that failed,
 * a page that crashed in the browser, or a server error. Shared by the
 * browser reporter, the /api/problems route and the server hook.
 */

export const PROBLEM_SOURCES = ['export', 'page', 'server'] as const;
export type ProblemSource = (typeof PROBLEM_SOURCES)[number];

export const PROBLEM_SOURCE_LABEL: Record<ProblemSource, string> = {
  export: 'Download or export failed',
  page: 'Page error in the browser',
  server: 'Server error',
};

export interface ProblemReport {
  source: ProblemSource;
  /** The tool's registry id, when a tool failed. */
  tool?: string;
  /** The component or route: "download", "browser", "/api/cv/export". */
  where: string;
  message: string;
  /** The page address, without the query string. */
  path?: string;
}

export interface StoredProblem extends ProblemReport {
  at: string;
}

const LIMITS = { tool: 60, where: 120, message: 300, path: 200 };

const clean = (value: unknown, max: number) =>
  typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';

/**
 * A safe report from untrusted input, or null. Query strings and anything that
 * looks like an email address are removed: problems are for fixing the site,
 * not for collecting what people typed.
 */
export function normalizeProblem(input: unknown): ProblemReport | null {
  if (!input || typeof input !== 'object') return null;
  const src = input as Record<string, unknown>;
  if (!PROBLEM_SOURCES.includes(src.source as ProblemSource)) return null;
  const message = clean(src.message, LIMITS.message).replace(/[^\s@]+@[^\s@]+\.[a-z]{2,}/gi, '[email]');
  const where = clean(src.where, LIMITS.where);
  if (!message || !where) return null;
  const tool = clean(src.tool, LIMITS.tool);
  const path = clean(src.path, LIMITS.path).split(/[?#]/)[0];
  return {
    source: src.source as ProblemSource,
    ...(tool && /^[a-z0-9-]+$/.test(tool) ? { tool } : {}),
    where,
    message,
    ...(path.startsWith('/') ? { path } : {}),
  };
}

/** Problems that are the same fault, for grouping: same place, same message (numbers ignored). */
export function problemKey(problem: ProblemReport): string {
  return [problem.source, problem.tool ?? '', problem.where, problem.message.replace(/\d+/g, '#')].join('|');
}

export interface ProblemGroup {
  key: string;
  sample: StoredProblem;
  count: number;
  firstAt: string;
  lastAt: string;
}

/** Groups problems (newest first in, newest group first out). */
export function groupProblems(problems: StoredProblem[]): ProblemGroup[] {
  const groups = new Map<string, ProblemGroup>();
  for (const problem of problems) {
    const key = problemKey(problem);
    const group = groups.get(key);
    if (!group) groups.set(key, { key, sample: problem, count: 1, firstAt: problem.at, lastAt: problem.at });
    else {
      group.count += 1;
      if (problem.at < group.firstAt) group.firstAt = problem.at;
      if (problem.at > group.lastAt) group.lastAt = problem.at;
    }
  }
  return [...groups.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

/** Browser messages that aren't Eazitool's faults (extensions, cancelled requests, the browser itself). */
export function isNoise(message: string): boolean {
  return /ResizeObserver loop|^Script error\.?$|AbortError|The (user|operation) aborted|cancell?ed|chrome-extension:|moz-extension:|safari-extension:|Non-Error promise rejection captured/i.test(message);
}
