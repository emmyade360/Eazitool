'use client';

import { cn } from '@/lib/utils';
import { useTone } from './ToneProvider';

/** An on/off toggle, announced as a switch. Give it a visible label or `label`. */
export function Switch({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name when no visible <label htmlFor> points at it. */
  label?: string;
  id?: string;
}) {
  const tone = useTone();
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors after:absolute after:-inset-x-2 after:-inset-y-3 after:content-[\'\']',
        checked ? tone.solid : 'bg-slate-200',
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transition',
          checked ? 'translate-x-4' : 'translate-x-0',
        )}
      />
    </button>
  );
}
