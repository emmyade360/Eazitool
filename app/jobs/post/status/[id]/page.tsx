import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckCircle2, CircleSlash, Clock, XCircle } from 'lucide-react';
import { isExpired, isPostedJobId, postedJobPath, type PostedJob } from '@/features/jobs/logic/posted';
import { closeOwnJob } from '@/features/jobs/server/employer-actions';
import { getJobForEmployer } from '@/features/jobs/server/posted-store';
import { formatDay } from '@/features/jobs/ui/PostedJob';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your job’s status',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

function describe(job: PostedJob) {
  switch (job.status) {
    case 'pending':
      return { icon: Clock, tone: 'amber', title: 'Waiting for review', text: 'We check every job before it goes live, usually within a day. This page updates when we have.' };
    case 'approved':
      return isExpired(job)
        ? { icon: CircleSlash, tone: 'slate', title: `Closed on ${formatDay(job.closesOn)}`, text: 'The closing date has passed, so the job is no longer shown. Post it again if you’re still hiring.' }
        : { icon: CheckCircle2, tone: 'emerald', title: 'Live', text: `Job seekers can see and apply for this job until ${formatDay(job.closesOn)}.` };
    case 'rejected':
      return { icon: XCircle, tone: 'red', title: 'Not approved', text: 'This job wasn’t approved, so it isn’t shown to job seekers.' };
    case 'removed':
      return { icon: XCircle, tone: 'red', title: 'Taken down', text: 'Eazitool took this job down, so it’s no longer shown.' };
    case 'closed':
      return { icon: CircleSlash, tone: 'slate', title: 'Closed', text: 'You closed this job, so it’s no longer shown.' };
  }
}

const TONE = {
  amber: 'border-amber-200 bg-amber-50 text-amber-900',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  red: 'border-red-200 bg-red-50 text-red-900',
  slate: 'border-slate-200 bg-slate-100 text-slate-800',
} as const;

/** The employer's private page for one job, reached by the link given after posting. */
export default async function JobStatusPage({ params, searchParams }: PageProps<'/jobs/post/status/[id]'>) {
  const { id } = await params;
  const raw = (await searchParams).key;
  const key = (Array.isArray(raw) ? raw[0] : raw) ?? '';
  const job = isPostedJobId(id) && key ? await getJobForEmployer(id, key).catch(() => null) : null;
  if (!job) notFound();

  const state = describe(job);
  const live = job.status === 'approved' && !isExpired(job);
  const canClose = job.status === 'pending' || live;

  return (
    <div className="min-h-[60vh] bg-slate-50 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-4">
        <p className="text-sm font-semibold text-slate-500">Your job</p>
        <h1 className="text-2xl font-bold text-slate-900">
          {job.title} <span className="font-normal text-slate-500">at {job.company}</span>
        </h1>

        <section role="status" className={cn('flex gap-3 rounded-2xl border p-5', TONE[state.tone as keyof typeof TONE])}>
          <state.icon className="mt-0.5 h-6 w-6 shrink-0" aria-hidden />
          <div>
            <h2 className="font-bold">{state.title}</h2>
            <p className="mt-1 text-sm leading-6">{state.text}</p>
            {job.reviewNote && (job.status === 'rejected' || job.status === 'removed') && (
              <p className="mt-2 text-sm leading-6">
                <strong>Reason:</strong> {job.reviewNote}
              </p>
            )}
            {live && (
              <Link href={postedJobPath(job)} className="mt-3 inline-block text-sm font-semibold underline">
                See the live listing
              </Link>
            )}
          </div>
        </section>

        <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
          <div>
            <dt className="text-slate-500">Sent</dt>
            <dd className="font-semibold text-slate-800">{new Date(job.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Closing date</dt>
            <dd className="font-semibold text-slate-800">{formatDay(job.closesOn)}</dd>
          </div>
        </dl>

        {canClose && (
          <form action={closeOwnJob} className="rounded-2xl border border-slate-200 bg-white p-5">
            <input type="hidden" name="id" value={job.id} />
            <input type="hidden" name="key" value={key} />
            <h2 className="font-bold text-slate-900">Filled the job?</h2>
            <p className="mt-1 text-sm text-slate-500">Close it so people stop applying. This can’t be undone.</p>
            <button type="submit" className="mt-3 rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
              Close this job
            </button>
          </form>
        )}

        <p className="text-sm text-slate-500">
          Keep this page’s address private: anyone with it can close the job.{' '}
          <Link href="/jobs/post" className="font-semibold text-indigo-700 underline">
            Post another job
          </Link>
        </p>
      </div>
    </div>
  );
}
