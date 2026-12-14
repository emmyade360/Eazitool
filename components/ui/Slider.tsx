'use client';

import { Card } from './Card';
import { useTone } from './ToneProvider';

/** A labelled range in its own card, with the value shown beside the title. */
export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  format = (v) => `${v}`,
  lowLabel,
  highLabel,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (value: number) => string;
  lowLabel?: string;
  highLabel?: string;
}) {
  const tone = useTone();
  return (
    <Card title={label} aside={<span className={`text-sm font-semibold ${tone.text}`}>{format(value)}</span>}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className={`h-10 w-full cursor-pointer ${tone.accent}`}
        aria-label={label}
      />
      {(lowLabel || highLabel) && (
        <div className="mt-1 flex justify-between text-xs text-slate-500">
          <span>{lowLabel}</span>
          <span>{highLabel}</span>
        </div>
      )}
    </Card>
  );
}

/** Image and PDF output quality, 10–100%. */
export function QualitySlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <Slider
      label="Quality"
      value={value}
      onChange={onChange}
      min={10}
      max={100}
      format={(v) => `${v}%`}
      lowLabel="Smaller file"
      highLabel="Better quality"
    />
  );
}
