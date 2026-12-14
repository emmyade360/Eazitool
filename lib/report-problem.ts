import { isNoise, problemKey, type ProblemReport } from './problems';

/**
 * Sends a problem to the admin's Problems page from the browser. The same
 * fault is sent at most once a minute from one page, and reporting never
 * throws.
 */

const recent = new Map<string, number>();

export function reportProblem(report: Omit<ProblemReport, 'path'> & { path?: string }): void {
  try {
    if (isNoise(report.message)) return;
    const full: ProblemReport = { ...report, path: report.path ?? window.location.pathname };
    const key = problemKey(full);
    const now = Date.now();
    if ((recent.get(key) ?? 0) > now - 60_000) return;
    recent.set(key, now);
    void fetch('/api/problems', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(full),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Reporting must never break the page.
  }
}

/** A readable message from anything thrown. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return `${error.name !== 'Error' ? `${error.name}: ` : ''}${error.message}`;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error) ?? 'Unknown error';
  } catch {
    return 'Unknown error';
  }
}

/**
 * A failure caused by what the person gave us (a file that's too big, a
 * wrong password, a request limit), not by Eazitool. Shown to them, but not
 * logged as a problem.
 */
export class UserFixableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserFixableError';
  }
}

/** The right error for a failed response: 4xx is about the request, 5xx means something broke. */
export function responseError(status: number, message: string): Error {
  return status < 500 ? new UserFixableError(message) : new Error(`${message} (HTTP ${status})`);
}
