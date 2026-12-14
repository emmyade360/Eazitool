import { encodeWav, mixToMono } from './wav';

/** One piece of a recording, ready to upload. */
export interface AudioPiece {
  blob: Blob;
  fileName: string;
  /** Position in the recording, seconds. */
  start: number;
  end: number;
}

export interface PreparedAudio {
  duration: number;
  /** 'opus' is small (about 11 MB an hour); 'wav' is the fallback (about 115 MB an hour). */
  encoding: 'opus' | 'wav';
  pieces: () => AsyncGenerator<AudioPiece>;
  dispose: () => void;
}

export class AudioReadError extends Error {
  constructor(readonly reason: 'unsupported' | 'no-audio' | 'too-long' | 'too-long-fallback', readonly seconds = 0) {
    super(reason);
    this.name = 'AudioReadError';
  }
}

/** Opus at 24 kb/s: 10 minutes is about 1.8 MB, well under the 4 MB piece limit. */
const OPUS_PIECE_SECONDS = 600;
const OPUS_BITRATE = 24_000;
/** 16 kHz mono 16-bit WAV is 32 kB/s: 2 minutes is 3.84 MB. */
const WAV_PIECE_SECONDS = 120;
const SAMPLE_RATE = 16_000;
/** Without WebCodecs the whole file is decoded in memory, so it is capped lower. */
export const FALLBACK_MAX_SECONDS = 45 * 60;

/** Times at which to cut a recording of `duration` seconds into pieces of about `size`. */
export function pieceBounds(duration: number, size: number): Array<[number, number]> {
  const count = Math.max(1, Math.ceil(duration / size - 0.05));
  const step = duration / count;
  return Array.from({ length: count }, (_, i) => [i * step, i === count - 1 ? duration : (i + 1) * step]);
}

/**
 * Opens a recording and prepares to cut it into small, speech-quality pieces.
 * Uses Mediabunny with the browser's WebCodecs to read one piece at a time
 * (low memory, works for long files); falls back to decoding the whole file
 * with the Web Audio API on browsers without WebCodecs.
 */
export async function prepareAudio(file: Blob, maxSeconds: number): Promise<PreparedAudio> {
  try {
    const streamed = await prepareStreamed(file, maxSeconds);
    if (streamed) return streamed;
  } catch (error) {
    if (error instanceof AudioReadError) throw error;
    // Unreadable by Mediabunny: try the browser's own decoder below.
  }
  return prepareDecoded(file, Math.min(maxSeconds, FALLBACK_MAX_SECONDS), maxSeconds);
}

async function prepareStreamed(file: Blob, maxSeconds: number): Promise<PreparedAudio | null> {
  if (typeof AudioDecoder === 'undefined') return null;
  const mb = await import('mediabunny');
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new AudioReadError('no-audio');
    if (!(await track.canDecode())) {
      input.dispose();
      return null;
    }
    const duration = await input.computeDuration();
    if (!(duration > 0)) throw new AudioReadError('no-audio');
    if (duration > maxSeconds + 1) throw new AudioReadError('too-long', duration);

    const opus = await mb.canEncodeAudio('opus', { numberOfChannels: 1, sampleRate: SAMPLE_RATE, bitrate: OPUS_BITRATE });
    const encoding = opus ? 'opus' : 'wav';

    async function* pieces(): AsyncGenerator<AudioPiece> {
      const bounds = pieceBounds(duration, encoding === 'opus' ? OPUS_PIECE_SECONDS : WAV_PIECE_SECONDS);
      for (const [i, [start, end]] of bounds.entries()) {
        const target = new mb.BufferTarget();
        const output = new mb.Output({
          format: encoding === 'opus' ? new mb.OggOutputFormat() : new mb.WavOutputFormat(),
          target,
        });
        const conversion = await mb.Conversion.init({
          input,
          output,
          tracks: 'primary',
          trim: { start, end },
          video: { discard: true },
          audio:
            encoding === 'opus'
              ? { codec: 'opus', numberOfChannels: 1, sampleRate: SAMPLE_RATE, bitrate: OPUS_BITRATE, forceTranscode: true }
              : { codec: 'pcm-s16', numberOfChannels: 1, sampleRate: SAMPLE_RATE, forceTranscode: true },
        });
        if (!conversion.isValid) throw new AudioReadError('unsupported');
        await conversion.execute();
        const bytes = target.buffer;
        if (!bytes || bytes.byteLength === 0) continue;
        const type = encoding === 'opus' ? 'audio/ogg' : 'audio/wav';
        yield { blob: new Blob([bytes], { type }), fileName: `piece-${i + 1}.${encoding === 'opus' ? 'ogg' : 'wav'}`, start, end };
      }
    }

    return { duration, encoding, pieces, dispose: () => input.dispose() };
  } catch (error) {
    input.dispose();
    throw error;
  }
}

async function prepareDecoded(file: Blob, maxSeconds: number, overallMax: number): Promise<PreparedAudio> {
  const Offline = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!Offline) throw new AudioReadError('unsupported');
  // A context at 16 kHz makes decodeAudioData resample while decoding.
  const context = new Offline(1, 1, SAMPLE_RATE);
  let decoded: AudioBuffer;
  try {
    decoded = await context.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new AudioReadError('unsupported');
  }
  const duration = decoded.duration;
  if (!(duration > 0)) throw new AudioReadError('no-audio');
  if (duration > maxSeconds + 1) {
    throw new AudioReadError(maxSeconds < overallMax ? 'too-long-fallback' : 'too-long', duration);
  }
  let mono: Float32Array | null = mixToMono(decoded);
  const rate = decoded.sampleRate;

  async function* pieces(): AsyncGenerator<AudioPiece> {
    if (!mono) return;
    for (const [i, [start, end]] of pieceBounds(duration, WAV_PIECE_SECONDS).entries()) {
      const slice = mono.subarray(Math.floor(start * rate), Math.min(mono.length, Math.ceil(end * rate)));
      yield { blob: encodeWav(slice, rate), fileName: `piece-${i + 1}.wav`, start, end };
    }
  }

  return {
    duration,
    encoding: 'wav',
    pieces,
    dispose: () => {
      mono = null;
    },
  };
}
