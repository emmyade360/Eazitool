import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** The white panel every tool groups its options in. */
export function Card({
  title,
  aside,
  children,
  className,
  as: Tag = 'section',
}: {
  title?: ReactNode;
  /** Right-aligned next to the title: a value, a count or a small action. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div';
}) {
  return (
    <Tag className={cn('rounded-2xl border border-slate-200 bg-white p-5 shadow-sm', className)}>
      {(title || aside) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-sm font-semibold text-slate-800">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </Tag>
  );
}
