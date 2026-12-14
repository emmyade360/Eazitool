import type { JobScope } from '../logic/jobs';

/** Reads ?where= and ?q= from a job list address. */
export function readJobParams(params: Record<string, string | string[] | undefined>): { scope: JobScope; query: string } {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
  return {
    scope: first(params.where) === 'all' ? 'all' : 'nigeria',
    query: first(params.q).trim().slice(0, 80),
  };
}
