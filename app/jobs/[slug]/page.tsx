import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Briefcase, CalendarClock, Clock, ExternalLink, MapPin, Wallet } from 'lucide-react';
import { idFromSlug, openToNigeria, postedAgo } from '@/features/jobs/logic/jobs';
import { fetchJob, safeDescription } from '@/features/jobs/server/jobicy';
import { ApplyTools } from '@/features/jobs/ui/ApplyTools';
import { CompanyLogo } from '@/features/jobs/ui/CompanyLogo';

async function load(slug: string) {
  const id = idFromSlug(slug);
  return id ? fetchJob(id) : null;
}

export async function generateMetadata({ params }: PageProps<'/jobs/[slug]'>): Promise<Metadata> {
  const job = await load((await params).slug);
  if (!job) return { title: 'Job not found', robots: { index: false } };
  return {
    title: { absolute: `${job.title} at ${job.company} (Remote) | Eazitool Jobs` },
    description: job.excerpt.slice(0, 160),
    // The listing belongs to Jobicy; its own page is the one to index.
    robots: { index: false, follow: true },
    alternates: { canonical: job.url },
  };
}

/**
 * One remote job, credited to and applied for on Jobicy. No JobPosting
 * structured data: Jobicy's terms don't allow passing listings on to Google
 * Jobs and other aggregators.
 */
export default async function JobPage({ params }: PageProps<'/jobs/[slug]'>) {
  const job = await load((await params).slug);
  if (!job) notFound();
  const facts = [
    { icon: MapPin, text: job.location },
    job.types.length ? { icon: Briefcase, text: [...job.types, job.level].filter(Boolean).join(' · ') } : null,
    job.salary ? { icon: Wallet, text: job.salary } : null,
    { icon: Clock, text: `Posted ${postedAgo(job.posted)}` },
    job.expires ? { icon: CalendarClock, text: `Closes ${new Date(job.expires).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` } : null,
  ].filter((f): f is { icon: typeof MapPin; text: string } => f !== null);

  return (
    <div className="min-h-[60vh] bg-slate-50 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/jobs/remote" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Remote jobs
        </Link>

        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-8">
          <header className="flex gap-4">
            <CompanyLogo name={job.company} size="lg" />
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{job.title}</h1>
              <p className="text-slate-600">{job.company}</p>
            </div>
          </header>

          <ul className="mt-4 flex flex-wrap gap-2 text-sm">
            {facts.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                <Icon className="h-4 w-4 text-slate-500" aria-hidden /> {text}
              </li>
            ))}
          </ul>
          {!openToNigeria(job.location) && (
            <p className="mt-3 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
              This employer hires in {job.location}. Check the full listing before applying from Nigeria.
            </p>
          )}

          <a
            href={job.url}
            target="_blank"
            rel="noopener nofollow"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white shadow-sm hover:bg-indigo-700 sm:w-auto"
          >
            Apply on Jobicy <ExternalLink className="h-4 w-4" aria-hidden />
          </a>

          <div
            className="mt-6 space-y-3 border-t border-slate-100 pt-6 text-[15px] leading-7 text-slate-700 [&_a]:text-indigo-700 [&_a]:underline [&_h2]:pt-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_h3]:pt-2 [&_h3]:font-bold [&_h3]:text-slate-900 [&_h4]:font-semibold [&_ol]:list-decimal [&_ol]:pl-6 [&_strong]:text-slate-900 [&_ul]:list-disc [&_ul]:pl-6"
            dangerouslySetInnerHTML={{ __html: safeDescription(job.descriptionHtml) }}
          />

          <p className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
            Listing from{' '}
            <a href={job.url} target="_blank" rel="noopener nofollow" className="font-semibold underline">
              Jobicy
            </a>
            . Eazitool doesn’t post or check jobs: never pay to apply, and be careful with anyone who asks for money or bank details.
          </p>
        </article>

        <ApplyTools className="mt-6" />
      </div>
    </div>
  );
}
