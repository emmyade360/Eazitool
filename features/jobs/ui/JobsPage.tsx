import Link from 'next/link';
import { Briefcase, ChevronDown, Clock, ExternalLink, Globe2, MapPin, Search, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { JOB_TYPE_LABEL, postedAgo, searchJobs, type Job, type JobScope, type JobType } from '../logic/jobs';
import { searchPostedJobs, type PublicPostedJob } from '../logic/posted';
import { JobsUnavailableError, fetchRemoteJobs } from '../server/jobicy';
import { liveJobsOrNone } from '../server/live-jobs';
import { ApplyTools } from './ApplyTools';
import { CompanyLogo } from './CompanyLogo';
import { JobsSectionNav } from './JobsSectionNav';
import { PostedJobsSection } from './PostedJob';

/** Jobs shown before "Show more". */
const FIRST_JOBS = 12;

const TABS: Array<{ type: JobType | null; label: string; href: string }> = [
  { type: null, label: 'All remote', href: '/jobs/remote' },
  { type: 'full-time', label: 'Full-time', href: '/jobs/remote/full-time' },
  { type: 'part-time', label: 'Part-time', href: '/jobs/remote/part-time' },
];

export function jobsHeading(type: JobType | null) {
  return type ? `Remote ${JOB_TYPE_LABEL[type].toLowerCase()} jobs` : 'Remote jobs';
}

function withParams(href: string, params: { where?: JobScope; q?: string }) {
  const search = new URLSearchParams();
  if (params.where === 'all') search.set('where', 'all');
  if (params.q) search.set('q', params.q);
  const query = search.toString();
  return query ? `${href}?${query}` : href;
}

export async function JobsPage({ type, scope, query }: { type: JobType | null; scope: JobScope; query: string }) {
  let jobs: Job[] | null = null;
  const [feed, live] = await Promise.allSettled([fetchRemoteJobs(type, scope), liveJobsOrNone()]);
  if (feed.status === 'fulfilled') jobs = searchJobs(feed.value, query);
  else if (!(feed.reason instanceof JobsUnavailableError)) throw feed.reason;
  // Remote jobs posted on Eazitool, checked by hand: shown first, in both scopes.
  const posted: PublicPostedJob[] = searchPostedJobs(
    (live.status === 'fulfilled' ? live.value : []).filter((job) => job.workplace === 'remote' && (!type || job.type === type)),
    query,
  );
  const here = TABS.find((t) => t.type === type)!.href;

  return (
    <div className="min-h-[60vh] bg-slate-50 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <JobsSectionNav current="remote" />
        <header className="mb-5">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white">
              <Globe2 className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{jobsHeading(type)}</h1>
              <p className="text-sm text-slate-500 sm:text-base">
                Work-from-home jobs {scope === 'nigeria' ? 'you can apply for from Nigeria' : 'from employers around the world'}, updated every hour.
              </p>
            </div>
          </div>
        </header>

        <nav aria-label="Job type" className="mb-4 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
          {TABS.map((tab) => (
            <Link
              key={tab.href}
              href={withParams(tab.href, { where: scope, q: query })}
              aria-current={tab.type === type ? 'page' : undefined}
              className={cn(
                'flex min-h-10 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-3 text-center text-sm font-semibold transition-colors',
                tab.type === type ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100',
              )}
            >
              {tab.label}
            </Link>
          ))}
        </nav>

        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div role="group" aria-label="Who can apply" className="flex shrink-0 rounded-xl border border-slate-200 bg-white p-1 text-sm">
            {(
              [
                ['nigeria', 'Open to Nigeria'],
                ['all', 'All locations'],
              ] as const
            ).map(([value, label]) => (
              <Link
                key={value}
                href={withParams(here, { where: value, q: query })}
                aria-current={scope === value ? 'true' : undefined}
                className={cn(
                  'flex min-h-10 flex-1 items-center justify-center rounded-lg px-3 font-semibold transition-colors sm:flex-none',
                  scope === value ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
                )}
              >
                {label}
              </Link>
            ))}
          </div>
          <form action={here} method="get" role="search" className="flex flex-1 gap-2">
            {scope === 'all' && <input type="hidden" name="where" value="all" />}
            <label htmlFor="job-search" className="sr-only">
              Search jobs
            </label>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input
                id="job-search"
                name="q"
                defaultValue={query}
                placeholder="Job title or skill"
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            <button type="submit" className="min-h-11 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700">
              Search
            </button>
          </form>
        </div>

        <PostedJobsSection jobs={posted} />

        {jobs === null ? (
          <p role="alert" className="card-pad rounded-2xl border border-amber-200 bg-amber-50 text-sm text-amber-900">
            Jobs couldn’t be loaded just now. Please try again in a few minutes.
          </p>
        ) : jobs.length === 0 && posted.length > 0 ? null : jobs.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-8 text-center shadow-sm sm:px-5">
            <p className="font-semibold text-slate-800">
              No {type ? JOB_TYPE_LABEL[type].toLowerCase() : 'remote'} jobs {query ? `match “${query}”` : 'right now'}
              {scope === 'nigeria' ? ' that are open to Nigeria' : ''}.
            </p>
            <p className="mt-2 text-sm text-slate-500">
              {scope === 'nigeria' ? (
                <>
                  Try{' '}
                  <Link href={withParams(here, { where: 'all', q: query })} className="font-semibold text-indigo-700 underline">
                    all locations
                  </Link>
                  : some employers hire from anywhere without saying so.
                </>
              ) : (
                'New jobs arrive every hour.'
              )}
            </p>
          </div>
        ) : (
          <>
            <p className="mb-3 text-sm text-slate-500">
              {jobs.length} {jobs.length === 1 ? 'job' : 'jobs'} · Listings from{' '}
              <a href="https://jobicy.com" target="_blank" rel="noopener" className="font-semibold text-slate-700 underline underline-offset-2">
                Jobicy
              </a>
            </p>
            <ul className="space-y-3">
              {jobs.slice(0, FIRST_JOBS).map((job) => (
                <li key={job.id}>
                  <JobCard job={job} />
                </li>
              ))}
            </ul>
            {jobs.length > FIRST_JOBS && (
              // Long lists open on request, so a phone isn't a 30-screen scroll. Still in the page for search engines.
              <details className="group mt-3">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-indigo-700 shadow-sm hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">
                    Show {jobs.length - FIRST_JOBS} more {jobs.length - FIRST_JOBS === 1 ? 'job' : 'jobs'}
                  </span>
                  <span className="hidden group-open:inline">Show fewer jobs</span>
                  <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <ul className="mt-3 space-y-3">
                  {jobs.slice(FIRST_JOBS).map((job) => (
                    <li key={job.id}>
                      <JobCard job={job} />
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}

        <ApplyTools className="mt-8" />
      </div>
    </div>
  );
}

function JobCard({ job }: { job: Job }) {
  return (
    <article className="group relative rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
      <div className="flex gap-4">
        <CompanyLogo name={job.company} />
        <div className="min-w-0 flex-1">
          <h2 className="font-bold text-slate-900">
            <Link href={`/jobs/${job.slug}`} className="after:absolute after:inset-0 group-hover:text-indigo-700">
              {job.title}
            </Link>
          </h2>
          <p className="text-sm text-slate-600">{job.company}</p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <li className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" aria-hidden /> {job.location}
            </li>
            {job.types.length > 0 && (
              <li className="flex items-center gap-1">
                <Briefcase className="h-3.5 w-3.5" aria-hidden /> {job.types.join(', ')}
              </li>
            )}
            {job.salary && (
              <li className="flex items-center gap-1 font-semibold text-emerald-700">
                <Wallet className="h-3.5 w-3.5" aria-hidden /> {job.salary}
              </li>
            )}
            <li className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden /> {postedAgo(job.posted)}
            </li>
          </ul>
          {job.excerpt && <p className="mt-2 line-clamp-2 text-sm text-slate-600">{job.excerpt}</p>}
        </div>
      </div>
      <a
        href={job.url}
        target="_blank"
        rel="noopener nofollow"
        className="relative z-10 -mb-2 mt-1 inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-700"
      >
        via Jobicy <ExternalLink className="h-3 w-3" aria-hidden />
      </a>
    </article>
  );
}
