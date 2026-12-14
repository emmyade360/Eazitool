import { AdminSignOut } from './AdminSignOut';
import Link from 'next/link';
import { BrandLink } from '@/components/layout/BrandLink';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/admin', label: 'Overview', key: 'overview' },
  { href: '/admin/jobs', label: 'Jobs', key: 'jobs' },
  { href: '/admin/feedback', label: 'Feedback', key: 'feedback' },
] as const;

/** Switches between the admin pages. `badges` shows counts, e.g. jobs waiting for review. */
export function AdminNav({ current, badges = {} }: { current: (typeof LINKS)[number]['key']; badges?: Partial<Record<(typeof LINKS)[number]['key'], number>> }) {
  return (
    <header>
      <div className="mb-3 flex items-center justify-between text-slate-600">
        <BrandLink />
        <AdminSignOut />
      </div>
      <nav aria-label="Admin" className="mb-6 flex gap-1 rounded-xl border border-slate-200 bg-white p-1 text-sm">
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
            {badges[link.key] ? <span className="rounded-full bg-amber-400 px-2 text-xs text-slate-900">{badges[link.key]}</span> : null}
          </Link>
        ))}
      </nav>
    </header>
  );
}
