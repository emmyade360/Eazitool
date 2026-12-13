'use client';

import { useState } from 'react';
import { Link2, Link2Off } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { inputClass } from '@/components/ui/Field';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { useTone } from '@/components/ui/ToneProvider';
import { QualitySlider } from '@/components/ui/Slider';
import { baseName } from '@/lib/format';
import { processImage } from '@/lib/image-engine/client';
import { useToolParam } from '@/lib/tasks/preset-context';
import { serverFallback, type ImageResult, type PickedImage } from '../parts';

type OutputFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'tiff';
type Fit = 'cover' | 'contain' | 'fill';

const FORMATS: { value: OutputFormat; label: string }[] = [
  { value: 'jpeg', label: 'JPG' },
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WebP' },
  { value: 'avif', label: 'AVIF' },
  { value: 'tiff', label: 'TIFF' },
];

const FITS: { value: Fit; label: string; hint: string }[] = [
  { value: 'cover', label: 'Crop to fill', hint: 'Fills the exact size and trims what overflows. Best for profile and passport photos.' },
  { value: 'contain', label: 'Fit inside', hint: 'Keeps the whole picture and pads the leftover space.' },
  { value: 'fill', label: 'Stretch', hint: 'Forces the exact size and may distort the picture.' },
];

const EXTENSION: Record<OutputFormat, string> = { jpeg: 'jpg', png: 'png', webp: 'webp', avif: 'avif', tiff: 'tiff' };

export function defaultOutputFormat(picked: PickedImage | null): OutputFormat {
  const format = picked?.format;
  if (format === 'png' || format === 'webp' || format === 'avif' || format === 'tiff') return format;
  if (format === 'gif' || format === 'svg') return 'png';
  return 'jpeg';
}

export function ResizePanel({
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
  // Task pages and links may preset the size (?width=1080&height=1080).
  const askedWidth = useToolParam('image-resizer', 'width') ?? '';
  const askedHeight = useToolParam('image-resizer', 'height') ?? '';
  const askedUnit = useToolParam('image-resizer', 'unit');
  const askedPercent = useToolParam('image-resizer', 'percent');
  const known = picked.width !== null && picked.height !== null;
  const [unit, setUnit] = useState<'px' | 'percent'>(askedUnit === 'percent' && known ? 'percent' : 'px');
  const [width, setWidth] = useState(askedWidth);
  const [height, setHeight] = useState(askedHeight);
  const [percent, setPercent] = useState(askedPercent ? Number(askedPercent) : 50);
  // Both sides asked for means an exact box, so the shape is not locked.
  const [locked, setLocked] = useState(!(askedWidth && askedHeight));
  const [fit, setFit] = useState<Fit>('cover');
  const [format, setFormat] = useState<OutputFormat>(defaultOutputFormat(picked));
  const [quality, setQuality] = useState(90);

  const aspect = known ? picked.width! / picked.height! : null;

  function onWidth(value: string) {
    setWidth(value);
    const n = Number.parseInt(value, 10);
    if (locked && aspect && n > 0) setHeight(String(Math.max(1, Math.round(n / aspect))));
  }

  function onHeight(value: string) {
    setHeight(value);
    const n = Number.parseInt(value, 10);
    if (locked && aspect && n > 0) setWidth(String(Math.max(1, Math.round(n * aspect))));
  }

  /** The width/height to send; one side may be left out to keep proportions. */
  function target(): { width?: number; height?: number } | null {
    if (unit === 'percent') {
      if (!known) return null;
      return {
        width: Math.max(1, Math.round((picked.width! * percent) / 100)),
        height: Math.max(1, Math.round((picked.height! * percent) / 100)),
      };
    }
    const w = Number.parseInt(width, 10);
    const h = Number.parseInt(height, 10);
    const out: { width?: number; height?: number } = {};
    if (w > 0) out.width = w;
    if (h > 0) out.height = h;
    return out.width || out.height ? out : null;
  }

  const size = target();
  const both = !!size?.width && !!size?.height;
  // Proportional sizes are exact as typed; otherwise the chosen fit decides.
  const effectiveFit: Fit | 'inside' = !both ? 'inside' : locked || unit === 'percent' ? 'fill' : fit;

  const tone = useTone();

  async function run() {
    if (!size) {
      onError(unit === 'percent' ? 'This image’s size can’t be read in the browser. Enter the width or height in pixels instead.' : 'Enter a width or a height.');
      return;
    }
    setBusy(true);
    onError('');
    try {
      const suffix = [size.width, size.height].filter(Boolean).join('x');
      const name = `${baseName(picked.file.name)}_${suffix}.${EXTENSION[format]}`;
      const fields: Record<string, string> = { fit: effectiveFit, format, quality: String(quality) };
      if (size.width) fields.width = String(size.width);
      if (size.height) fields.height = String(size.height);
      const out = await processImage(
        picked.file,
        { kind: 'resize', width: size.width, height: size.height, fit: effectiveFit, format, quality },
        serverFallback('/api/image/resize', picked.file, fields, name),
      );
      onResult({ ...out, name });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Resize failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card
        title="New size"
        aside={
          <OptionGroup
            label="Size unit"
            value={unit}
            onChange={setUnit}
            columns="grid-cols-2"
            options={[
              { value: 'px', label: 'Pixels' },
              { value: 'percent', label: 'Percent', disabled: !known, title: known ? undefined : 'Available once the image size is known' },
            ]}
          />
        }
      >
        {unit === 'px' ? (
          <div className="flex items-end gap-2">
            <label className="flex-1">
              <span className="mb-1 block text-xs font-medium text-slate-600">Width (px)</span>
              <input type="number" inputMode="numeric" min={1} max={10000} value={width} onChange={(e) => onWidth(e.target.value)} placeholder={picked.width ? String(picked.width) : 'e.g. 600'} className={inputClass} />
            </label>
            <button
              type="button"
              onClick={() => setLocked((v) => !v)}
              aria-pressed={locked}
              title={locked ? 'Proportions locked' : 'Proportions unlocked'}
              className={`mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${locked ? `border-transparent ${tone.soft}` : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}
            >
              {locked ? <Link2 className="h-4 w-4" aria-hidden /> : <Link2Off className="h-4 w-4" aria-hidden />}
              <span className="sr-only">Keep proportions</span>
            </button>
            <label className="flex-1">
              <span className="mb-1 block text-xs font-medium text-slate-600">Height (px)</span>
              <input type="number" inputMode="numeric" min={1} max={10000} value={height} onChange={(e) => onHeight(e.target.value)} placeholder={picked.height ? String(picked.height) : 'e.g. 600'} className={inputClass} />
            </label>
          </div>
        ) : (
          <div>
            <input type="range" min={5} max={100} value={percent} onChange={(e) => setPercent(Number(e.target.value))} className={`w-full ${tone.accent}`} aria-label="Percent of original size" />
            <p className="mt-2 text-sm text-slate-600">
              <span className={`font-semibold ${tone.text}`}>{percent}%</span> → {size?.width} × {size?.height} px
            </p>
            <p className="mt-1 text-xs text-slate-500">To make an image bigger, use Enlarge.</p>
          </div>
        )}
        {unit === 'px' && !known && (
          <p className="mt-2 text-xs text-slate-500">Fill in one side to keep proportions, or both for an exact size.</p>
        )}
      </Card>

      {unit === 'px' && both && !locked && (
        <Card title="If the shape changes">
          <OptionGroup label="Fit" value={fit} onChange={setFit} columns="grid-cols-3" options={FITS} />
          <p className="mt-3 text-sm text-slate-500">{FITS.find((f) => f.value === fit)!.hint}</p>
        </Card>
      )}

      <Card title="Save as">
        <OptionGroup label="Output format" value={format} onChange={setFormat} columns="grid-cols-5" options={FORMATS} />
      </Card>
      {format !== 'png' && <QualitySlider value={quality} onChange={setQuality} />}

      <Button size="lg" block onClick={run} disabled={busy || !size} loading={busy} loadingText="Resizing…">
        {size?.width && size?.height ? `Resize to ${size.width} × ${size.height}` : 'Resize image'}
      </Button>
    </div>
  );
}
