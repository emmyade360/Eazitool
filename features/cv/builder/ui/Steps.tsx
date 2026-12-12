import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

/** "1 Fill in → 2 Design → 3 Export" progress indicator. */
export function Steps({ current, labels }: { current: number; labels: readonly string[] }) {
  return (
    <ol className="mb-8 flex items-center" aria-label="Progress">
      {labels.map((label, index) => {
        const n = index + 1;
        const done = current > n;
        const active = current === n;
        return (
          <li key={n} className="flex items-center" aria-current={active ? 'step' : undefined}>
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-bold transition-colors',
                  done ? 'border-violet-600 bg-violet-600 text-white' : active ? 'border-violet-600 bg-white text-violet-600' : 'border-slate-200 bg-white text-slate-400',
                )}
              >
                {done ? <Check className="h-4 w-4" aria-hidden /> : n}
              </span>
              <span className={cn('mt-1 hidden text-xs font-medium sm:block', active ? 'text-violet-600' : 'text-slate-500')}>{label}</span>
            </div>
            {index < labels.length - 1 && <span className={cn('mx-1 mb-4 h-0.5 w-16 sm:w-28', done ? 'bg-violet-600' : 'bg-slate-200')} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
