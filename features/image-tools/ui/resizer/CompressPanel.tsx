'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Spinner } from '@/components/ui/Spinner';
import { NigerianGuide } from '@/components/NigerianGuide';
import { SOURCE_LABEL, baseName, isBrowserReadable } from '../../formats';
import { OptionGroup, Section, type ImageResult, type PickedImage } from '../parts';

const PRESETS_KB = [20, 50, 100, 200, 500] as const;
type Target = (typeof PRESETS_KB)[number] | 'custom';
type OutputMime = 'image/jpeg' | 'image/webp';

export function CompressPanel({
  picked,
  busy,
  setBusy,
  onResult,
  onError,
}: {
  picked: PickedImage;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onResult: (result: ImageResult) => void;
  onError: (message: string) => void;
}) {
  const [target, setTarget] = useState<Target>(50);
  const [customKB, setCustomKB] = useState('');
  const [mime, setMime] = useState<OutputMime>('image/jpeg');

  const targetKB = target === 'custom' ? Number.parseInt(customKB, 10) : target;
  const validTarget = Number.isFinite(targetKB) && targetKB >= 1;
  const readable = isBrowserReadable(picked.format);

  async function run() {
    if (!validTarget) {
      onError('Enter a target size of at least 1 KB.');
      return;
    }
    setBusy(true);
    onError('');
    try {
      const targetBytes = targetKB * 1024;
      const ext = mime === 'image/webp' ? 'webp' : 'jpg';
      const name = `${baseName(picked.file.name)}_${targetKB}kb.${ext}`;
      const sameType = (picked.format === 'jpeg' && mime === 'image/jpeg') || (picked.format === 'webp' && mime === 'image/webp');

      // Already small enough: hand back the original untouched.
      if (sameType && picked.file.size <= targetBytes) {
        onResult({
          blob: picked.file,
          name,
          width: picked.width,
          height: picked.height,
          note: `Your photo is already under ${targetKB} KB, so it was left as it is.`,
        });
        return;
      }

      const { compressImageToSize } = await import('@/lib/image/compress-to-size');
      const out = await compressImageToSize(picked.file, { targetBytes, mimeType: mime });
      onResult({
        blob: out.blob,
        name,
        width: out.width,
        height: out.height,
        warn: !out.hitTarget,
        note: out.hitTarget
          ? `Fits under ${targetKB} KB.`
          : `This image can’t get under ${targetKB} KB without becoming unusable, so this is the smallest version. Try a larger limit or crop the photo first.`,
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Compression failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <NigerianGuide
        title="For JAMB, NYSC and recruitment uploads"
        english="Use the exact file limit shown on the portal. If it says 50KB, choose 50KB here and open the downloaded file once before uploading it."
        pidgin="Use the exact size wey the portal show. If dem write 50KB, choose 50KB here and open the file once before you upload am."
      />

      <Section title="Maximum file size">
        <OptionGroup
          label="Maximum file size"
          value={target}
          onChange={setTarget}
          columns="grid-cols-3 sm:grid-cols-6"
          options={[...PRESETS_KB.map((kb) => ({ value: kb as Target, label: `${kb} KB` })), { value: 'custom' as Target, label: 'Custom' }]}
        />
        {target === 'custom' && (
          <label className="mt-3 block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Size in KB</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={10240}
              value={customKB}
              onChange={(e) => setCustomKB(e.target.value)}
              placeholder="e.g. 40"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </label>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Keeps the best quality that fits, and only shrinks the picture’s dimensions if it has to. Runs on your device — the photo is not uploaded.
        </p>
      </Section>

      <Section title="Save as">
        <OptionGroup
          label="Output format"
          value={mime}
          onChange={setMime}
          columns="grid-cols-2"
          options={[
            { value: 'image/jpeg', label: 'JPG (all portals)' },
            { value: 'image/webp', label: 'WebP (smaller)' },
          ]}
        />
      </Section>

      {!readable ? (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Your browser can’t read {picked.format ? SOURCE_LABEL[picked.format] : 'this'} files directly.{' '}
          <Link href="/tools/image-converter?to=jpeg" className="font-semibold underline">
            Convert it to JPG
          </Link>{' '}
          first, then compress the JPG here.
        </p>
      ) : (
        <button
          type="button"
          onClick={run}
          disabled={busy || !validTarget}
          aria-busy={busy}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy && <Spinner className="h-4 w-4" />}
          {busy ? 'Compressing…' : validTarget ? `Compress to ${targetKB} KB` : 'Compress'}
        </button>
      )}
    </div>
  );
}
