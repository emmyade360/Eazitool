'use client';

import { useState } from 'react';
import { Spinner } from '@/components/ui/Spinner';
import { outputSizeError } from '@/lib/image/server-limits';
import { baseName } from '../../formats';
import { OptionGroup, QualitySlider, Section, postForImage, type ImageResult, type PickedImage } from '../parts';

type Scale = 2 | 3 | 4;
type OutputFormat = 'jpeg' | 'png' | 'webp' | 'avif';

const EXTENSION: Record<OutputFormat, string> = { jpeg: 'jpg', png: 'png', webp: 'webp', avif: 'avif' };

export function EnlargePanel({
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
  const [scale, setScale] = useState<Scale>(2);
  const [format, setFormat] = useState<OutputFormat>(picked.format === 'jpeg' ? 'jpeg' : 'png');
  const [quality, setQuality] = useState(92);

  const tooBig = (s: Scale) =>
    picked.width !== null && picked.height !== null && outputSizeError(picked.width * s, picked.height * s) !== null;

  async function run() {
    setBusy(true);
    onError('');
    try {
      const form = new FormData();
      form.append('file', picked.file);
      form.append('scale', String(scale));
      form.append('format', format);
      form.append('quality', String(quality));
      const out = await postForImage('/api/image/upscale', form, `${baseName(picked.file.name)}_${scale}x.${EXTENSION[format]}`);
      onResult({
        ...out,
        note: 'Enlarged with high-quality resampling. Edges stay smooth, but detail the original never had can’t be added.',
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Enlarging failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Section title="How much bigger">
        <OptionGroup
          label="Scale"
          value={scale}
          onChange={setScale}
          columns="grid-cols-3"
          options={([2, 3, 4] as const).map((s) => ({
            value: s,
            label: (
              <span className="flex flex-col">
                <span>{s}×</span>
                {picked.width && picked.height && (
                  <span className="text-[11px] font-normal opacity-80">
                    {picked.width * s} × {picked.height * s}
                  </span>
                )}
              </span>
            ),
            disabled: tooBig(s),
            title: tooBig(s) ? 'Too large to process — pick a smaller scale' : undefined,
          }))}
        />
      </Section>

      <Section title="Save as">
        <OptionGroup
          label="Output format"
          value={format}
          onChange={setFormat}
          columns="grid-cols-4"
          options={[
            { value: 'png', label: 'PNG' },
            { value: 'jpeg', label: 'JPG' },
            { value: 'webp', label: 'WebP' },
            { value: 'avif', label: 'AVIF' },
          ]}
        />
      </Section>
      {format !== 'png' && <QualitySlider value={quality} onChange={setQuality} />}

      <button
        type="button"
        onClick={run}
        disabled={busy || tooBig(scale)}
        aria-busy={busy}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy && <Spinner className="h-4 w-4" />}
        {busy ? 'Enlarging…' : `Enlarge ${scale}×`}
      </button>
    </div>
  );
}
