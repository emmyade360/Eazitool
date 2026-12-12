'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useTone } from './ToneProvider';

export interface Option<T> {
  value: T;
  label: ReactNode;
  /** Smaller second line under the label. */
  hint?: ReactNode;
  disabled?: boolean;
  title?: string;
}

/** A row of mutually exclusive choices, announced as a radio group. */
export function OptionGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  columns = 'grid-cols-3 sm:grid-cols-4',
  className,
}: {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  columns?: string;
  className?: string;
}) {
  const tone = useTone();
  return (
    <div role="radiogroup" aria-label={label} className={cn('grid gap-2', columns, className)}>
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={option.disabled}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded-xl border px-2 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
              checked ? `${tone.selected} shadow-sm` : `border-slate-200 bg-white text-slate-700 ${tone.hover}`,
            )}
          >
            {option.label}
            {option.hint && (
              <span className={cn('mt-0.5 block text-xs font-normal', checked ? 'text-white/85' : 'text-slate-500')}>
                {option.hint}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
