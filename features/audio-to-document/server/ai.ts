import 'server-only';
import { GROQ_MODEL, requireGroqClient } from '@/lib/ai/groq';
import { UserFacingError } from '@/lib/http/errors';
import type { DocFormat, SpokenLanguage } from '../logic/formats';
import { mergePrompt, writerPrompt } from './prompts';

/** Groq's speech-to-text model: fast, multilingual, billed per audio second. */
export const WHISPER_MODEL = process.env.GROQ_WHISPER_MODEL?.trim() || 'whisper-large-v3-turbo';

/**
 * The page retries busy pieces itself, showing a countdown; retrying inside
 * the function would sit idle for the provider's Retry-After instead.
 */
const NO_RETRY = { maxRetries: 0 } as const;

/** The provider said "slow down": the page waits and retries the same piece. */
export class BusyError extends UserFacingError {
  constructor(readonly retryAfterSec: number) {
    super('Our speech service is busy. Retrying shortly…', 503);
  }
}

function rethrow(error: unknown): never {
  const status = (error as { status?: number })?.status;
  if (status === 429 || status === 503) {
    const header = (error as { headers?: Headers | Record<string, string> })?.headers;
    const raw = header instanceof Headers ? header.get('retry-after') : header?.['retry-after'];
    const seconds = Math.min(Math.max(Number(raw) || 8, 2), 60);
    throw new BusyError(seconds);
  }
  if (status === 413) throw new UserFacingError('This piece of audio is too large.', 413, { cause: error });
  if (status === 400) {
    throw new UserFacingError('This audio couldn’t be understood. It may be silent, damaged or in an unsupported format.', 422, {
      cause: error,
    });
  }
  throw error;
}

export async function transcribePiece(file: File, options: { language: SpokenLanguage; prompt: string }): Promise<string> {
  const groq = requireGroqClient();
  try {
    const result = await groq.audio.transcriptions.create({
      file,
      model: WHISPER_MODEL,
      response_format: 'json',
      temperature: 0,
      ...(options.language ? { language: options.language } : {}),
      ...(options.prompt ? { prompt: options.prompt } : {}),
    }, NO_RETRY);
    return (result.text ?? '').trim();
  } catch (error) {
    rethrow(error);
  }
}

async function complete(prompt: string, maxTokens: number): Promise<string> {
  const groq = requireGroqClient();
  try {
    const completion = await groq.chat.completions.create({
      model: GROQ_MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: maxTokens,
      // Reasoning tokens count against max_tokens; notes need little of it.
      ...(GROQ_MODEL.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' as const } : {}),
    }, NO_RETRY);
    const text = completion.choices[0]?.message?.content?.trim() ?? '';
    if (!text) throw new UserFacingError('The document came back empty. Please try again.', 502);
    return stripFence(text);
  } catch (error) {
    rethrow(error);
  }
}

/** Models sometimes wrap Markdown in a ``` fence despite being asked not to. */
export function stripFence(text: string): string {
  const fenced = /^```(?:markdown|md)?\s*\n([\s\S]*?)\n```\s*$/u.exec(text.trim());
  return fenced ? fenced[1].trim() : text.trim();
}

export function writeDocument(
  format: Exclude<DocFormat, 'transcript'>,
  transcript: string,
  part?: { index: number; total: number },
): Promise<string> {
  return complete(writerPrompt(format, transcript, part), 6000);
}

export function mergeDocument(format: Exclude<DocFormat, 'transcript' | 'notes'>, partNotes: string): Promise<string> {
  return complete(mergePrompt(format, partNotes), 5000);
}
