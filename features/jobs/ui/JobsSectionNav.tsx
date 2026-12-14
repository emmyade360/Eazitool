import Link from 'next/link';
import { Building2, Globe2, Megaphone } from 'lucide-react';
import { JOB_NAV, type JobNavItem } from '@/lib/jobs/nav';
import { cn } from '@/lib/utils';

const ICONS: Record<JobNavItem['icon'], typeof Globe2> = { remote: Globe2, 'on-site': Building2, post: Megaphone };
const SHORT: Record<JobNavItem['icon'], React.ReactNode> = {
  remote: 'Remote',
  // "& hybrid" only where there's room, so all three fit on a phone.
  'on-site': (
    <>
      On-site<span className="hidden sm:inline">&nbsp;&amp; hybrid</span>
    </>
  ),
  post: 'Post a job',
};

/** Remote · On-site & hybrid · Post a job, at the top of each job page (the phone's way between them). */
export function JobsSectionNav({ current }: { current: JobNavItem['icon'] }) {
  return (
    <nav aria-label="Jobs" className="mb-5 flex gap-2 overflow-x-auto pb-1">
      {JOB_NAV.map((item) => {
        const Icon = ICONS[item.icon];
        const active = item.icon === current;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors sm:px-3.5 sm:text-sm',
              active
                ? 'border-slate-900 bg-slate-900 text-white'
                : item.icon === 'post'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100',
            )}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {SHORT[item.icon]}
          </Link>
        );
      })}
    </nav>
  );
}
