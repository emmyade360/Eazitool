import { errorMessage, reportProblem } from '@/lib/report-problem';

/**
 * Browser errors nobody caught go to the admin's Problems page. Errors from
 * other sites' scripts (browser extensions, embeds) are left out.
 */
try {
  window.addEventListener('error', (event) => {
    if (event.filename && !event.filename.startsWith(window.location.origin)) return;
    reportProblem({ source: 'page', where: 'browser', message: errorMessage(event.error ?? event.message) });
  });
  window.addEventListener('unhandledrejection', (event) => {
    reportProblem({ source: 'page', where: 'browser (promise)', message: errorMessage(event.reason) });
  });
} catch {
  // Never stop the app from starting.
}
