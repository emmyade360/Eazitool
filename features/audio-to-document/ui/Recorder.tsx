'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Square } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useTone } from '@/components/ui/ToneProvider';
import { MAX_AUDIO_SECONDS } from '../logic/formats';
import { formatClock } from '../logic/time';

const TYPES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  return TYPES.find((t) => MediaRecorder.isTypeSupported?.(t)) ?? '';
}

function extensionFor(type: string): string {
  if (type.includes('mp4')) return 'm4a';
  if (type.includes('ogg')) return 'ogg';
  return 'webm';
}

type State = 'idle' | 'starting' | 'recording' | 'paused';

/**
 * Records from the microphone. Keeps the screen awake while recording (a
 * locked phone can pause the microphone) and shows a live level so the user
 * can see that they are being heard.
 */
export function Recorder({ onDone, onError }: { onDone: (file: File) => void; onError: (message: string) => void }) {
  const tone = useTone();
  const [state, setState] = useState<State>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const clock = useRef({ startedAt: 0, banked: 0 });
  const wakeLock = useRef<WakeLockSentinel | null>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const frame = useRef(0);

  const supported = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

  function releaseAll() {
    cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    void audioContext.current?.close().catch(() => {});
    audioContext.current = null;
    void wakeLock.current?.release().catch(() => {});
    wakeLock.current = null;
  }

  useEffect(() => () => {
    if (recorder.current && recorder.current.state !== 'inactive') {
      recorder.current.onstop = null;
      recorder.current.stop();
    }
    releaseAll();
  }, []);

  useEffect(() => {
    if (state !== 'recording') return;
    const timer = window.setInterval(() => {
      const seconds = clock.current.banked + (Date.now() - clock.current.startedAt) / 1000;
      setElapsed(seconds);
      const rec = recorder.current;
      if (seconds >= MAX_AUDIO_SECONDS && rec && rec.state !== 'inactive') rec.stop();
    }, 250);
    return () => window.clearInterval(timer);
  }, [state]);

  async function keepAwake() {
    try {
      wakeLock.current = (await navigator.wakeLock?.request('screen')) ?? null;
    } catch {
      // Not allowed (battery saver, older browser): recording still works.
    }
  }

  function watchLevel(media: MediaStream) {
    try {
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      context.createMediaStreamSource(media).connect(analyser);
      audioContext.current = context;
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
        setLevel(Math.min(1, peak / 64));
        frame.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // The meter is optional.
    }
  }

  async function start() {
    setState('starting');
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      stream.current = media;
      const mimeType = pickMimeType();
      const rec = new MediaRecorder(media, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 32_000 });
      chunks.current = [];
      rec.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.current.push(event.data);
      };
      rec.onstop = () => {
        const type = rec.mimeType || mimeType || 'audio/webm';
        // "Recording 14 Dec 2026 07.17": readable, and safe in file names.
        const stamp = new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).replace(',', '').replace(/:/g, '.').replace(/\//g, '-');
        const file = new File(chunks.current, `Recording ${stamp}.${extensionFor(type)}`, { type: type.split(';')[0] });
        releaseAll();
        setState('idle');
        setLevel(0);
        if (file.size > 0) onDone(file);
      };
      rec.start(1000);
      recorder.current = rec;
      clock.current = { startedAt: Date.now(), banked: 0 };
      setElapsed(0);
      setState('recording');
      watchLevel(media);
      void keepAwake();
    } catch (error) {
      releaseAll();
      setState('idle');
      const name = (error as DOMException)?.name;
      onError(
        name === 'NotAllowedError'
          ? 'Microphone access was blocked. Allow the microphone for this site in your browser settings, then try again.'
          : name === 'NotFoundError'
            ? 'No microphone was found on this device.'
            : 'Recording couldn’t start on this browser. You can record with your phone’s voice recorder and upload the file instead.',
      );
    }
  }

  function pause() {
    recorder.current?.pause();
    clock.current.banked += (Date.now() - clock.current.startedAt) / 1000;
    setState('paused');
  }

  function resume() {
    recorder.current?.resume();
    clock.current.startedAt = Date.now();
    setState('recording');
  }

  function stop() {
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
  }

  if (!supported) {
    return <p className="text-sm text-slate-500">This browser can’t record audio. Record with your phone’s voice recorder app and upload the file.</p>;
  }

  if (state === 'idle' || state === 'starting') {
    return (
      <Button size="lg" block loading={state === 'starting'} loadingText="Starting…" icon={<Mic className="h-5 w-5" aria-hidden />} onClick={() => void start()}>
        Start recording
      </Button>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3" role="status" aria-live="off">
        <span className={`h-3 w-3 shrink-0 rounded-full ${state === 'recording' ? 'animate-pulse bg-red-500' : 'bg-slate-400'}`} aria-hidden />
        <span className="font-mono text-2xl font-bold tabular-nums text-slate-900" aria-label={`Recorded ${formatClock(elapsed)}`}>
          {formatClock(elapsed)}
        </span>
        <span className="text-sm text-slate-500">{state === 'paused' ? 'Paused' : 'Recording…'}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        <div className={`h-full rounded-full bg-current transition-[width] duration-75 ${tone.text}`} style={{ width: `${Math.round(level * 100)}%` }} />
      </div>
      <div className="flex gap-2">
        {state === 'recording' ? (
          <Button variant="secondary" icon={<Pause className="h-4 w-4" aria-hidden />} onClick={pause}>
            Pause
          </Button>
        ) : (
          <Button variant="secondary" icon={<Play className="h-4 w-4" aria-hidden />} onClick={resume}>
            Resume
          </Button>
        )}
        <Button tone="rose" icon={<Square className="h-4 w-4" aria-hidden />} onClick={stop} className="flex-1">
          Stop and use this recording
        </Button>
      </div>
      <p className="text-xs text-slate-500">Keep this page open while recording. The screen stays on where your phone allows it.</p>
    </div>
  );
}
