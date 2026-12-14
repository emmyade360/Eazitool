import type { DocFormat, SpokenLanguage } from './formats';
import type { PreparedAudio } from './chunk-audio';
import { continuityPrompt, splitTranscript } from './split-transcript';

export class PipelineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PipelineError';
  }
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

/**
 * Posts to one of the audio routes, waiting and retrying when the provider is
 * busy (503 with Retry-After) or the connection drops, which is common on
 * mobile data. Other errors carry the route's own message.
 */
export async function postWithRetry<T>(
  url: string,
  body: () => BodyInit,
  init: { json?: boolean; signal?: AbortSignal; onWait?: (seconds: number) => void; attempts?: number } = {},
): Promise<T> {
  const attempts = init.attempts ?? 5;
  let lastError = 'Something went wrong. Please try again.';
  for (let attempt = 1; attempt <= attempts; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        body: body(),
        headers: init.json ? { 'Content-Type': 'application/json' } : undefined,
        signal: init.signal,
      });
    } catch (error) {
      if (init.signal?.aborted) throw error;
      lastError = 'The connection dropped. Check your data or Wi-Fi.';
      init.onWait?.(attempt * 3);
      await wait(attempt * 3000, init.signal);
      continue;
    }
    const data = (await res.json().catch(() => ({}))) as T & { error?: string; busy?: boolean };
    if (res.ok) return data;
    lastError = data.error || lastError;
    if (res.status === 503 || res.status === 429 || res.status >= 500) {
      if (res.status === 429 && !data.busy && attempt > 1) break;
      const seconds = Math.min(Number(res.headers.get('retry-after')) || attempt * 4, 60);
      init.onWait?.(seconds);
      await wait(seconds * 1000, init.signal);
      continue;
    }
    break;
  }
  throw new PipelineError(lastError);
}

export interface TypingProgress {
  done: number;
  total: number;
  /** Seconds of audio typed so far. */
  seconds: number;
}

/** Types every piece in order, carrying the end of each into the next as context. */
export async function transcribe(
  audio: PreparedAudio,
  language: SpokenLanguage,
  options: { signal?: AbortSignal; onProgress?: (p: TypingProgress) => void; onWait?: (seconds: number) => void; total: number },
): Promise<string[]> {
  const texts: string[] = [];
  options.onProgress?.({ done: 0, total: options.total, seconds: 0 });
  for await (const piece of audio.pieces()) {
    options.signal?.throwIfAborted();
    const prompt = continuityPrompt(texts.join(' '));
    const { text } = await postWithRetry<{ text: string }>(
      '/api/audio/transcribe',
      () => {
        const form = new FormData();
        form.append('file', piece.blob, piece.fileName);
        form.append('language', language);
        if (prompt) form.append('prompt', prompt);
        return form;
      },
      { signal: options.signal, onWait: options.onWait },
    );
    texts.push(text.trim());
    options.onProgress?.({ done: texts.length, total: options.total, seconds: piece.end });
  }
  return texts;
}

/**
 * Writes the chosen document from the transcript. Long transcripts are written
 * as notes part by part; notes are joined, other formats get one more pass
 * over the joined notes.
 */
export async function writeDocument(
  transcript: string,
  format: Exclude<DocFormat, 'transcript'>,
  options: { signal?: AbortSignal; onProgress?: (done: number, total: number) => void; onWait?: (seconds: number) => void },
): Promise<string> {
  const parts = splitTranscript(transcript);
  if (parts.length === 0) throw new PipelineError('No speech was found in this recording.');
  const needsMerge = parts.length > 1 && format !== 'notes';
  const steps = parts.length + (needsMerge ? 1 : 0);
  const written: string[] = [];
  options.onProgress?.(0, steps);
  for (const [index, text] of parts.entries()) {
    const { markdown } = await postWithRetry<{ markdown: string }>(
      '/api/audio/document',
      () => JSON.stringify({ format, text, part: index, total: parts.length }),
      { json: true, signal: options.signal, onWait: options.onWait },
    );
    written.push(markdown.trim());
    options.onProgress?.(written.length, steps);
  }
  if (!needsMerge) return written.join('\n\n');
  const { markdown } = await postWithRetry<{ markdown: string }>(
    '/api/audio/document',
    () => JSON.stringify({ format, text: written.join('\n\n'), merge: true }),
    { json: true, signal: options.signal, onWait: options.onWait },
  );
  options.onProgress?.(steps, steps);
  return markdown.trim();
}

/** Estimated pieces for a recording, for the progress bar before typing starts. */
export function pieceCount(duration: number, encoding: PreparedAudio['encoding']): number {
  const size = encoding === 'opus' ? 600 : 120;
  return Math.max(1, Math.ceil(duration / size - 0.05));
}
