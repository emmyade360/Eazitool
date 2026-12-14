import Link from 'next/link';
import { Flame, Mail, WandSparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

const TOOLS = [
  { href: '/tools/roast-cv', icon: Flame, title: 'Check your CV', text: 'ATS score, then let AI fix it' },
  { href: '/tools/cv-tailor', icon: WandSparkles, title: 'Tailor your CV', text: 'Match it to the job advert' },
  { href: '/tools/cover-letter-generator', icon: Mail, title: 'Write the cover letter', text: 'In minutes, for this role' },
] as const;

/** "Before you apply": the CV tools, shown beside job listings. */
export function ApplyTools({ className }: { className?: string }) {
  return (
    <section aria-labelledby="apply-tools" className={cn('card-pad rounded-2xl border border-violet-200 bg-violet-50/60', className)}>
      <h2 id="apply-tools" className="font-bold text-slate-900">
        Before you apply
      </h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
        {TOOLS.map(({ href, icon: Icon, title, text }) => (
          <li key={href}>
            <Link href={href} className="flex h-full items-start gap-3 rounded-xl bg-white p-3 ring-1 ring-violet-100 transition-shadow hover:shadow-md">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-violet-600" aria-hidden />
              <span>
                <span className="block text-sm font-semibold text-slate-900">{title}</span>
                <span className="block text-xs text-slate-500">{text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
