import 'server-only';
import Groq from 'groq-sdk';
import { UserFacingError } from '@/lib/http/errors';

/**
 * Every Groq call goes through this client. The SDK default is a 10-minute
 * timeout with 2 retries — far past any serverless function limit, so a slow
 * provider used to hang requests until the platform killed them. 25 s with
 * one retry keeps the worst case well inside the routes' maxDuration.
 */
export const GROQ_TIMEOUT_MS = 25_000;

/**
 * The model every AI feature uses. GROQ_MODEL lets a deployment switch to
 * another supported Groq model without changing the routes.
 */
export const GROQ_MODEL = process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-20b';
export const GROQ_MAX_RETRIES = 1;

let cached: { apiKey: string; client: Groq } | null = null;

/** The shared client, or null when GROQ_API_KEY is not set. */
export function getGroqClient(): Groq | null {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;
  if (cached?.apiKey !== apiKey) {
    cached = {
      apiKey,
      client: new Groq({ apiKey, timeout: GROQ_TIMEOUT_MS, maxRetries: GROQ_MAX_RETRIES }),
    };
  }
  return cached.client;
}

/** For routes that cannot work without AI: a clean 503 instead of a crash. */
export function requireGroqClient(): Groq {
  const client = getGroqClient();
  if (!client) {
    throw new UserFacingError('AI writing is not available right now. Please try again later.', 503);
  }
  return client;
}
