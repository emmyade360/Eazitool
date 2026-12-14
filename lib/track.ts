/**
 * Anonymous usage counts for the admin dashboard: page views, visitors per
 * day and downloads per tool. No cookies, IDs or IP addresses: "first visit
 * today" is remembered only in this browser's local storage.
 */

export type TrackEvent = { type: 'view'; firstToday: boolean } | { type: 'download'; tool: string };

const SEEN_KEY = 'eazitool:last-visit-day';

function send(event: TrackEvent) {
  try {
    void fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Counting must never break a page.
  }
}

/** Whether this is the browser's first page today (Lagos time), remembering that it isn't any more. */
function firstVisitToday(): boolean {
  const today = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);
  try {
    if (localStorage.getItem(SEEN_KEY) === today) return false;
    localStorage.setItem(SEEN_KEY, today);
    return true;
  } catch {
    return false;
  }
}

export function trackPageView() {
  send({ type: 'view', firstToday: firstVisitToday() });
}

export function trackDownload(tool: string) {
  send({ type: 'download', tool });
}
