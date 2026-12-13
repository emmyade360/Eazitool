'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { QualitySlider } from '@/components/ui/Slider';
import { outputSizeError } from '@/lib/image/server-limits';
import { baseName } from '@/lib/format';
import { processImage } from '@/lib/image-engine/client';
import { useToolParam } from '@/lib/tasks/preset-context';
import { serverFallback, type ImageResult, type PickedImage } from '../parts';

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
  const asked = useToolParam('image-resizer', 'scale');
  const [scale, setScale] = useState<Scale>(asked ? (Number(asked) as Scale) : 2);
  const [format, setFormat] = useState<OutputFormat>(picked.format === 'jpeg' ? 'jpeg' : 'png');
  const [quality, setQuality] = useState(92);

  const tooBig = (s: Scale) =>
    picked.width !== null && picked.height !== null && outputSizeError(picked.width * s, picked.height * s) !== null;

  async function run() {
    setBusy(true);
    onError('');
    try {
      const name = `${baseName(picked.file.name)}_${scale}x.${EXTENSION[format]}`;
      const out = await processImage(
        picked.file,
        { kind: 'enlarge', scale, format, quality },
        serverFallback('/api/image/upscale', picked.file, { scale: String(scale), format, quality: String(quality) }, name),
      );
      onResult({
        ...out,
        name,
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
      <Card title="How much bigger">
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
      </Card>

      <Card title="Save as">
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
      </Card>
      {format !== 'png' && <QualitySlider value={quality} onChange={setQuality} />}

      <Button size="lg" block onClick={run} disabled={busy || tooBig(scale)} loading={busy} loadingText="Enlarging…">
        {`Enlarge ${scale}×`}
      </Button>
    </div>
  );
}
