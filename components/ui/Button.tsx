'use client';

import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Spinner } from './Spinner';
import { useTone } from './ToneProvider';
import type { Tone } from './tones';

type Variant = 'primary' | 'secondary' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

interface StyleProps {
  variant?: Variant;
  size?: Size;
  /** Full width: the main action under a tool's options. */
  block?: boolean;
  tone?: Tone;
  icon?: ReactNode;
}

const SIZES: Record<Size, string> = {
  sm: 'min-h-9 px-3 py-1.5 text-sm',
  md: 'min-h-11 px-4 py-2.5 text-sm',
  lg: 'min-h-12 px-5 py-3.5 text-sm font-bold',
};

function useButtonClass({ variant = 'primary', size = 'md', block, tone }: StyleProps, className?: string) {
  const t = useTone(tone);
  const look =
    variant === 'primary'
      ? `${t.solid} shadow-sm`
      : variant === 'secondary'
        ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
        : 'text-slate-600 hover:bg-slate-100';
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors',
    'focus-visible:outline-2 focus-visible:outline-offset-2',
    'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
    SIZES[size],
    look,
    block && 'w-full',
    className,
  );
}

export function Button({
  variant,
  size,
  block,
  tone,
  icon,
  loading = false,
  loadingText,
  className,
  children,
  type = 'button',
  disabled,
  ...rest
}: StyleProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    /** Shows a spinner, disables the button and announces it as busy. */
    loading?: boolean;
    loadingText?: ReactNode;
  }) {
  const classes = useButtonClass({ variant, size, block, tone }, className);
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={classes} {...rest}>
      {loading ? <Spinner /> : icon}
      {loading && loadingText ? loadingText : children}
    </button>
  );
}

/** A link styled as a button: downloads and next-step links. */
export function ButtonLink({
  variant,
  size,
  block,
  tone,
  icon,
  className,
  children,
  ...rest
}: StyleProps & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const classes = useButtonClass({ variant, size, block, tone }, className);
  return (
    <a className={classes} {...rest}>
      {icon}
      {children}
    </a>
  );
}
