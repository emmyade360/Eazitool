import { NextRequest } from 'next/server';

let ipCounter = 0;

/** A unique client IP per request so route rate limits never interfere with tests. */
export function uniqueIp() {
  ipCounter += 1;
  return `test-client-${ipCounter}`;
}

export function formRequest(url: string, fields: Record<string, string | Blob | [Blob, string]>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) form.set(key, value[0], value[1]);
    else form.set(key, value);
  }
  return new NextRequest(url, { method: 'POST', body: form, headers: { 'x-real-ip': uniqueIp() } });
}

export function jsonRequest(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(url, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'x-real-ip': uniqueIp(), ...headers },
  });
}

/** Reads the filename a browser would save, preferring RFC 5987 filename*. */
export function downloadName(res: Response): string | null {
  const header = res.headers.get('content-disposition');
  if (!header) return null;
  const star = header.match(/filename\*=UTF-8''([^;]+)/);
  if (star) return decodeURIComponent(star[1]);
  return header.match(/filename="([^"]*)"/)?.[1] ?? null;
}
