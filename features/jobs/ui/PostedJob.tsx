import Link from 'next/link';
import { BadgeCheck, Briefcase, CalendarClock, Clock, MapPin, Wallet, type LucideIcon } from 'lucide-react';
import { postedAgo } from '../logic/jobs';
import {
  POSTED_JOB_TYPE_LABEL,
  descriptionBlocks,
  excerptOf,
  placeLabel,
  postedJobPath,
  postedSalary,
  type PublicPostedJob,
} from '../logic/posted';
import { CompanyLogo } from './CompanyLogo';

export function formatDay(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function postedFacts(job: PublicPostedJob): Array<{ icon: LucideIcon; text: string }> {
  const salary = postedSalary(job);
  return [
    { icon: MapPin, text: placeLabel(job) },
    { icon: Briefcase, text: POSTED_JOB_TYPE_LABEL[job.type] },
    ...(salary ? [{ icon: Wallet, text: salary }] : []),
    { icon: Clock, text: `Posted ${postedAgo(job.reviewedAt ?? job.createdAt)}` },
    { icon: CalendarClock, text: `Closes ${formatDay(job.closesOn)}` },
  ];
}

/** "Checked by Eazitool": shown on employer-posted jobs. */
export function CheckedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
      <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Checked by Eazitool
    </span>
  );
}

export function JobDescription({ text }: { text: string }) {
  return (
    <div className="space-y-3 text-[15px] leading-7 text-slate-700">
      {descriptionBlocks(text).map((block, i) =>
        block.kind === 'p' ? (
          <p key={i} className="whitespace-pre-line">
            {block.text}
          </p>
        ) : (
          <ul key={i} className="list-disc space-y-1 pl-6">
            {block.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

export function PostedJobCard({ job }: { job: PublicPostedJob }) {
  const salary = postedSalary(job);
  return (
    <article className="group relative rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
      <div className="flex gap-4">
        <CompanyLogo name={job.company} />
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-slate-900">
            <Link href={postedJobPath(job)} className="after:absolute after:inset-0 group-hover:text-indigo-700">
              {job.title}
            </Link>
          </h3>
          <p className="text-sm text-slate-600">{job.company}</p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <li className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" aria-hidden /> {placeLabel(job)}
            </li>
            <li className="flex items-center gap-1">
              <Briefcase className="h-3.5 w-3.5" aria-hidden /> {POSTED_JOB_TYPE_LABEL[job.type]}
            </li>
            {salary && (
              <li className="flex items-center gap-1 font-semibold text-emerald-700">
                <Wallet className="h-3.5 w-3.5" aria-hidden /> {salary}
              </li>
            )}
            <li className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden /> {postedAgo(job.reviewedAt ?? job.createdAt)}
            </li>
          </ul>
          <p className="mt-2 line-clamp-2 text-sm text-slate-600">{excerptOf(job.description)}</p>
        </div>
      </div>
      <div className="mt-3">
        <CheckedBadge />
      </div>
    </article>
  );
}

/** Employer-posted jobs above a list, with their own heading. */
export function PostedJobsSection({ jobs, heading = 'Posted on Eazitool' }: { jobs: PublicPostedJob[]; heading?: string }) {
  if (jobs.length === 0) return null;
  return (
    <section aria-labelledby="posted-jobs" className="mb-6">
      <h2 id="posted-jobs" className="mb-3 text-sm font-semibold text-slate-500">
        {heading} · {jobs.length} {jobs.length === 1 ? 'job' : 'jobs'}
      </h2>
      <ul className="space-y-3">
        {jobs.map((job) => (
          <li key={job.id}>
            <PostedJobCard job={job} />
          </li>
        ))}
      </ul>
    </section>
  );
}
