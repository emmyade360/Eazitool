'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { inputClass } from '@/components/ui/Field';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { NigerianGuide } from '@/components/tool/NigerianGuide';
import { baseName } from '@/lib/format';
import { isBrowserReadable } from '@/lib/image/formats';
import { processImage } from '@/lib/image-engine/client';
import { useToolParam } from '@/lib/tasks/preset-context';
import type { ImageResult, PickedImage } from '../parts';

const PRESETS_KB = [20, 50, 100, 200, 500] as const;
type Target = (typeof PRESETS_KB)[number] | 'custom';

function isPresetKb(kb: number): kb is (typeof PRESETS_KB)[number] {
  return (PRESETS_KB as readonly number[]).includes(kb);
}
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
  // A task page or link may ask for a size (?kb=40); anything else starts at 50 KB.
  const asked = Number(useToolParam('image-resizer', 'kb') ?? NaN);
  const [target, setTarget] = useState<Target>(Number.isNaN(asked) ? 50 : isPresetKb(asked) ? asked : 'custom');
  const [customKB, setCustomKB] = useState(Number.isNaN(asked) || isPresetKb(asked) ? '' : String(asked));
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

      const out = await processImage(
        picked.file,
        { kind: 'compress', targetBytes, format: mime === 'image/webp' ? 'webp' : 'jpeg', maxDimension: 4000 },
        // Browsers too old for the engine can still draw JPG/PNG/WebP on a canvas.
        readable
          ? {
              run: async () => {
                const { compressImageToSize } = await import('../../logic/compress-to-size');
                const c = await compressImageToSize(picked.file, { targetBytes, mimeType: mime });
                return { blob: c.blob, width: c.width, height: c.height, hit: c.hitTarget };
              },
            }
          : undefined,
      );
      onResult({
        blob: out.blob,
        name,
        width: out.width,
        height: out.height,
        warn: !out.hit,
        note: out.hit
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

      <Card title="Maximum file size">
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
              className={inputClass}
            />
          </label>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Keeps the best quality that fits, and only shrinks the picture’s dimensions if it has to. Runs on your device — the photo is not uploaded.
        </p>
      </Card>

      <Card title="Save as">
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
      </Card>

      <Button size="lg" block onClick={run} disabled={busy || !validTarget} loading={busy} loadingText="Compressing…">
        {validTarget ? `Compress to ${targetKB} KB` : 'Compress'}
      </Button>
    </div>
  );
}
