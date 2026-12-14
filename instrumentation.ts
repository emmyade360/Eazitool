import type { Instrumentation } from 'next';

/** Server errors (pages, API routes, server actions) go to the admin's Problems page. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { recordProblemQuietly } = await import('./lib/problem-store');
  const message = error instanceof Error ? error.message : String(error);
  const digest = typeof error === 'object' && error && 'digest' in error ? ` (digest ${String(error.digest)})` : '';
  await recordProblemQuietly({
    source: 'server',
    where: `${context.routeType} ${context.routePath}`,
    message: `${message}${digest}`.slice(0, 300),
    path: request.path.split('?')[0],
  });
};
