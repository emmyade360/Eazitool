'use client';

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export const inputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 transition-colors placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:outline-none disabled:opacity-60';

function Label({ htmlFor, children, hint }: { htmlFor: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-2 text-xs font-semibold text-slate-500">
      <span>{children}</span>
      {hint && <span className="font-normal text-slate-400">{hint}</span>}
    </label>
  );
}

type Common = { label: ReactNode; hint?: ReactNode; className?: string };

/** A labelled text input. `id` defaults to a stable generated one. */
export function TextField({ label, hint, className, id, ...input }: Common & InputHTMLAttributes<HTMLInputElement>) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <div className={className}>
      <Label htmlFor={fieldId} hint={hint}>{label}</Label>
      <input id={fieldId} name={input.name ?? fieldId} className={inputClass} {...input} />
    </div>
  );
}

export function TextAreaField({ label, hint, className, id, ...area }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <div className={className}>
      <Label htmlFor={fieldId} hint={hint}>{label}</Label>
      <textarea id={fieldId} name={area.name ?? fieldId} className={cn(inputClass, 'resize-y leading-6')} {...area} />
    </div>
  );
}

export function SelectField({
  label,
  hint,
  className,
  id,
  children,
  ...select
}: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <div className={className}>
      <Label htmlFor={fieldId} hint={hint}>{label}</Label>
      <select id={fieldId} name={select.name ?? fieldId} className={inputClass} {...select}>
        {children}
      </select>
    </div>
  );
}
