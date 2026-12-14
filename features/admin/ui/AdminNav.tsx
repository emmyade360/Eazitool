import { AdminSignOut } from './AdminSignOut';
import Link from 'next/link';
import { BrandLink } from '@/components/layout/BrandLink';
import { problemSummary } from '@/lib/problem-store';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/admin', label: 'Overview', key: 'overview' },
  { href: '/admin/jobs', label: 'Jobs', key: 'jobs' },
  { href: '/admin/feedback', label: 'Feedback', key: 'feedback' },
  { href: '/admin/problems', label: 'Problems', key: 'problems' },
] as const;

/** Switches between the admin pages. `badges` shows counts, e.g. jobs waiting for review. */
export async function AdminNav({ current, badges: given = {} }: { current: (typeof LINKS)[number]['key']; badges?: Partial<Record<(typeof LINKS)[number]['key'], number>> }) {
  // Problems in the last day show on every admin page, so a breakage is seen straight away.
  const problems = await problemSummary()
    .then((summary) => summary.lastDay)
    .catch(() => 0);
  const badges = { problems, ...given };
  return (
    <header>
      <div className="mb-3 flex items-center justify-between text-slate-600">
        <BrandLink />
        <AdminSignOut />
      </div>
      <nav aria-label="Admin" className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 text-sm">
        {LINKS.map((link) => (
          <Link
            key={link.key}
            href={link.href}
            aria-current={current === link.key ? 'page' : undefined}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 font-semibold transition-colors',
              current === link.key ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
            )}
          >
            {link.label}
            {badges[link.key] ? (
              <span className={cn('rounded-full px-2 text-xs', link.key === 'problems' ? 'bg-red-600 text-white' : 'bg-amber-400 text-slate-900')}>{badges[link.key]}</span>
            ) : null}
          </Link>
        ))}
      </nav>
    </header>
  );
}
