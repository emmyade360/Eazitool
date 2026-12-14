import Link from 'next/link';
import { Building2, Megaphone, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { POSTED_JOB_TYPES, POSTED_JOB_TYPE_LABEL, searchPostedJobs, type PostedJobType } from '../logic/posted';
import { liveJobsOrNone } from '../server/live-jobs';
import { ApplyTools } from './ApplyTools';
import { JobsSectionNav } from './JobsSectionNav';
import { PostedJobCard } from './PostedJob';

function withParams(params: { type?: PostedJobType | null; q?: string }) {
  const search = new URLSearchParams();
  if (params.type) search.set('type', params.type);
  if (params.q) search.set('q', params.q);
  const query = search.toString();
  return query ? `/jobs/on-site?${query}` : '/jobs/on-site';
}

/** On-site and hybrid jobs, all posted by employers on Eazitool and checked before going live. */
export async function OnSiteJobsPage({ type, query }: { type: PostedJobType | null; query: string }) {
  const all = (await liveJobsOrNone()).filter((job) => job.workplace !== 'remote');
  const jobs = searchPostedJobs(all.filter((job) => !type || job.type === type), query);

  return (
    <div className="min-h-[60vh] bg-slate-50 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <JobsSectionNav current="on-site" />
        <header className="mb-5 flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white">
            <Building2 className="h-6 w-6" aria-hidden />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">On-site &amp; hybrid jobs</h1>
            <p className="text-sm text-slate-500 sm:text-base">Jobs in offices, shops and sites near you, posted by employers and checked by Eazitool.</p>
          </div>
        </header>

        <div className="mb-5 flex flex-col gap-3">
          <form action="/jobs/on-site" method="get" role="search" className="flex gap-2">
            {type && <input type="hidden" name="type" value={type} />}
            <label htmlFor="job-search" className="sr-only">
              Search jobs
            </label>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input
                id="job-search"
                name="q"
                defaultValue={query}
                placeholder="Job title or city"
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            <button type="submit" className="min-h-11 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700">
              Search
            </button>
          </form>
          <div role="group" aria-label="Job type" className="flex gap-2 overflow-x-auto pb-1">
            {[null, ...POSTED_JOB_TYPES].map((value) => (
              <Link
                key={value ?? 'all'}
                href={withParams({ type: value, q: query })}
                aria-current={type === value ? 'true' : undefined}
                className={cn(
                  'inline-flex min-h-10 shrink-0 items-center rounded-lg border px-3 text-sm font-semibold transition-colors',
                  type === value ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100',
                )}
              >
                {value ? POSTED_JOB_TYPE_LABEL[value] : 'All types'}
              </Link>
            ))}
          </div>
        </div>

        {jobs.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-8 text-center shadow-sm sm:px-5">
            <p className="font-semibold text-slate-800">
              {all.length === 0
                ? 'No on-site jobs have been posted yet.'
                : `No ${type ? POSTED_JOB_TYPE_LABEL[type].toLowerCase() + ' ' : ''}jobs ${query ? `match “${query}”` : 'right now'}.`}
            </p>
            <p className="mt-2 text-sm text-slate-500">
              Looking for work? Try{' '}
              <Link href="/jobs/remote" className="font-semibold text-indigo-700 underline">
                remote jobs
              </Link>{' '}
              you can do from home.
            </p>
          </div>
        ) : (
          <>
            <p className="mb-3 text-sm text-slate-500">
              {jobs.length} {jobs.length === 1 ? 'job' : 'jobs'} · Posted by employers, checked by Eazitool
            </p>
            <ul className="space-y-3">
              {jobs.map((job) => (
                <li key={job.id}>
                  <PostedJobCard job={job} />
                </li>
              ))}
            </ul>
          </>
        )}

        <Link
          href="/jobs/post"
          className="card-pad mt-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 transition-shadow hover:shadow-md"
        >
          <Megaphone className="h-6 w-6 shrink-0 text-emerald-700" aria-hidden />
          <span>
            <span className="block font-semibold text-slate-900">Hiring? Post a job for free</span>
            <span className="block text-sm text-slate-600">We check it, then job seekers see it here.</span>
          </span>
        </Link>

        <ApplyTools className="mt-6" />
      </div>
    </div>
  );
}
