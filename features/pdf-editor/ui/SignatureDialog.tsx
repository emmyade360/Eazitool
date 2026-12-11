'use client';

import { useRef, useState } from 'react';
import { PenLine, Upload } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Spinner } from '@/components/ui/Spinner';
import { SignaturePad, type SignaturePadHandle } from '@/components/tool-ui/SignaturePad';

const PEN_COLORS = [
  { value: '#111111', label: 'Black' },
  { value: '#1e3a8a', label: 'Blue' },
];

/** Draw a signature, or upload a photo/scan of one. Resolves to a PNG/JPEG blob. */
export function SignatureDialog({
  open,
  onClose,
  onUse,
}: {
  open: boolean;
  onClose: () => void;
  onUse: (image: Blob) => Promise<void>;
}) {
  const pad = useRef<SignaturePadHandle>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [hasInk, setHasInk] = useState(false);
  const [color, setColor] = useState(PEN_COLORS[0].value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function use(blob: Blob | null | undefined) {
    if (!blob) return;
    setBusy(true);
    setError('');
    try {
      await onUse(blob);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not use that signature.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Add your signature" description="Draw it below, or upload a photo of it on white paper.">
      <div className="space-y-4 p-5">
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-600">Ink</span>
          {PEN_COLORS.map((pen) => (
            <button
              key={pen.value}
              type="button"
              aria-label={`${pen.label} ink`}
              aria-pressed={color === pen.value}
              onClick={() => setColor(pen.value)}
              className={`h-7 w-7 rounded-full border-2 ${color === pen.value ? 'border-blue-500' : 'border-white ring-1 ring-slate-200'}`}
              style={{ background: pen.value }}
            />
          ))}
          <button type="button" onClick={() => pad.current?.clear()} className="ml-auto text-sm font-medium text-slate-500 hover:text-slate-900">
            Clear
          </button>
        </div>
        <SignaturePad ref={pad} color={color} onInkChange={setHasInk} />
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Upload signature image"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void use(file);
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" aria-hidden /> Upload image
          </button>
          <button
            type="button"
            disabled={!hasInk || busy}
            onClick={async () => use((await pad.current?.exportPng())?.blob)}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? <Spinner /> : <PenLine className="h-4 w-4" aria-hidden />}
            Place signature
          </button>
        </div>
      </div>
    </Dialog>
  );
}
