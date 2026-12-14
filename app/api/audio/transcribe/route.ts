import { NextRequest, NextResponse } from 'next/server';
import { BusyError, transcribePiece } from '@/features/audio-to-document/server/ai';
import { MAX_PIECE_BYTES, isSpokenLanguage } from '@/features/audio-to-document/logic/formats';
import { errorResponse } from '@/lib/http/errors';
import {
  BODY_LIMITS,
  RATE_LIMITS,
  checkRateLimit,
  exceedsBodyLimit,
  payloadTooLarge,
  readBodyWithinLimit,
  tooManyRequests,
} from '@/lib/rate-limit';

export const maxDuration = 60;

const AUDIO_TYPES = new Set(['audio/ogg', 'audio/opus', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/webm', 'audio/mpeg', 'audio/mp4', 'audio/flac']);

/**
 * Types one piece of a recording. The page cuts recordings into pieces of a
 * few minutes on the device, so each request stays under the platform's body
 * limit; the audio is passed to the speech model and not stored.
 */
export async function POST(req: NextRequest) {
  if (exceedsBodyLimit(req, BODY_LIMITS.audioTranscribe)) {
    return payloadTooLarge('This piece of audio is too large.');
  }
  const rateLimit = await checkRateLimit(req, RATE_LIMITS.audioTranscribe);
  if (!rateLimit.ok) {
    return tooManyRequests(rateLimit.retryAfterSec, 'Too many recordings at once. Please wait a few minutes and try again.');
  }
  const limited = await readBodyWithinLimit(req, BODY_LIMITS.audioTranscribe);
  if (!limited) return payloadTooLarge('This piece of audio is too large.');

  try {
    const form = await limited.formData();
    const file = form.get('file');
    const language = form.get('language') ?? '';
    const prompt = String(form.get('prompt') ?? '').slice(0, 800);

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: 'No audio was received.' }, { status: 400 });
    }
    if (file.size > MAX_PIECE_BYTES) {
      return NextResponse.json({ error: 'This piece of audio is too large.' }, { status: 413 });
    }
    if (!AUDIO_TYPES.has(file.type.split(';')[0])) {
      return NextResponse.json({ error: 'Unsupported audio format.' }, { status: 415 });
    }
    if (!isSpokenLanguage(language)) {
      return NextResponse.json({ error: 'Unknown language.' }, { status: 400 });
    }

    const text = await transcribePiece(file, { language, prompt });
    return NextResponse.json({ text });
  } catch (error) {
    if (error instanceof BusyError) {
      return NextResponse.json({ error: error.message, busy: true }, { status: 503, headers: { 'Retry-After': String(error.retryAfterSec) } });
    }
    return errorResponse(error, { context: 'audio/transcribe', fallback: 'This part of the recording couldn’t be typed. Please try again.' });
  }
}
