import Link from 'next/link';
import { cookies } from 'next/headers';
import { ADMIN_SESSION_COOKIE, hasAdminSession } from '@/lib/admin-auth';
import { AdminLoginForm } from '@/features/admin/ui/AdminLoginForm';
import { AdminNav } from '@/features/admin/ui/AdminNav';
import {
  POSTED_JOB_TYPE_LABEL,
  isEmail,
  isExpired,
  placeLabel,
  postedJobPath,
  postedSalary,
  type PostedJob,
} from '@/features/jobs/logic/posted';
import { reviewPostedJob } from '@/features/jobs/server/admin-actions';
import { listForReview } from '@/features/jobs/server/posted-store';
import { JobDescription, formatDay } from '@/features/jobs/ui/PostedJob';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const VIEWS = [
  { key: 'pending', label: 'Waiting for review' },
  { key: 'approved', label: 'Live' },
  { key: 'ended', label: 'Rejected & closed' },
] as const;
type View = (typeof VIEWS)[number]['key'];

const REASONS = [
  'Asks applicants to pay',
  'Looks like a scam or fake job',
  'Not enough detail about the job',
  'Duplicate of another job',
  'Not a job (advert or business offer)',
];

const STATUS_LABEL: Record<PostedJob['status'], string> = {
  pending: 'Waiting',
  approved: 'Live',
  rejected: 'Rejected',
  removed: 'Taken down',
  closed: 'Closed by employer',
};

function when(iso: string) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }).format(new Date(iso));
}

export default async function AdminJobsPage({ searchParams }: PageProps<'/admin/jobs'>) {
  const isAdmin = hasAdminSession((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">Eazitool admin</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Job review</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Sign in to approve or reject jobs that employers have posted.</p>
          <AdminLoginForm submitLabel="Review jobs" />
        </section>
      </div>
    );
  }

  const raw = (await searchParams).view;
  const view: View = VIEWS.some((v) => v.key === raw) ? (raw as View) : 'pending';

  let jobs: PostedJob[];
  let pendingCount: number;
  try {
    const [shown, pending] = await Promise.all([listForReview(view), view === 'pending' ? null : listForReview('pending')]);
    jobs = shown;
    pendingCount = (pending ?? shown).length;
  } catch (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm leading-6 text-amber-800">
          Could not load jobs: {error instanceof Error ? error.message : 'unknown storage error'}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <AdminNav current="jobs" badges={{ jobs: pendingCount }} />
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">Eazitool admin</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Job review</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Jobs stay hidden until you approve them. Turn down anything that asks applicants to pay, hides the employer, promises unrealistic pay, or
          asks people to apply through a personal WhatsApp only.
        </p>
      </div>

      <nav aria-label="Job status" className="mb-5 flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={v.key === 'pending' ? '/admin/jobs' : `/admin/jobs?view=${v.key}`}
            aria-current={view === v.key ? 'page' : undefined}
            className={cn(
              'rounded-full border px-4 py-1.5 text-sm font-semibold',
              view === v.key ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100',
            )}
          >
            {v.label}
            {v.key === 'pending' && pendingCount > 0 ? ` (${pendingCount})` : ''}
          </Link>
        ))}
      </nav>

      <datalist id="reject-reasons">
        {REASONS.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>

      {jobs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {view === 'pending' ? 'No jobs are waiting for review.' : view === 'approved' ? 'No jobs are live.' : 'Nothing here yet.'}
        </div>
      ) : (
        <ul className="space-y-4">
          {jobs.map((job) => (
            <li key={job.id}>
              <ReviewCard job={job} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReviewCard({ job }: { job: PostedJob }) {
  const salary = postedSalary(job);
  const expired = job.status === 'approved' && isExpired(job);
  const live = job.status === 'approved' && !expired;

  return (
    <article aria-label={`${job.title} at ${job.company}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{job.title}</h2>
          <p className="text-sm text-slate-600">
            {job.company}
            {job.companyWebsite && (
              <>
                {' · '}
                <a href={job.companyWebsite} target="_blank" rel="noopener noreferrer" className="text-indigo-700 underline">
                  {new URL(job.companyWebsite).hostname}
                </a>
              </>
            )}
          </p>
        </div>
        <span
          className={cn(
            'rounded-full px-3 py-1 text-xs font-bold',
            job.status === 'pending' && 'bg-amber-100 text-amber-800',
            live && 'bg-emerald-100 text-emerald-800',
            (expired || job.status === 'closed') && 'bg-slate-100 text-slate-700',
            (job.status === 'rejected' || job.status === 'removed') && 'bg-red-100 text-red-800',
          )}
        >
          {expired ? 'Expired' : STATUS_LABEL[job.status]}
        </span>
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <Fact label="Where">{placeLabel(job)}</Fact>
        <Fact label="Type">{POSTED_JOB_TYPE_LABEL[job.type]}</Fact>
        <Fact label="Salary">{salary ?? 'Not given'}</Fact>
        <Fact label="Apply">
          {isEmail(job.applyTo) ? (
            job.applyTo
          ) : (
            <a href={job.applyTo} target="_blank" rel="noopener noreferrer" className="break-all text-indigo-700 underline">
              {job.applyTo}
            </a>
          )}
        </Fact>
        <Fact label="Closes">{formatDay(job.closesOn)}</Fact>
        <Fact label="Sent">{when(job.createdAt)}</Fact>
        <Fact label="Contact">
          {job.contactName} · <a href={`mailto:${job.contactEmail}`} className="text-indigo-700 underline">{job.contactEmail}</a>
          {job.contactPhone && <> · {job.contactPhone}</>}
        </Fact>
        {job.reviewedAt && <Fact label={job.status === 'closed' ? 'Closed' : 'Reviewed'}>{when(job.reviewedAt)}</Fact>}
        {job.reviewNote && <Fact label="Reason">{job.reviewNote}</Fact>}
      </dl>

      <details open={job.status === 'pending'} className="mt-4 rounded-xl bg-slate-50 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-700">Description</summary>
        <div className="mt-3">
          <JobDescription text={job.description} />
        </div>
      </details>

      {job.status === 'pending' && (
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end">
          <form action={reviewPostedJob}>
            <input type="hidden" name="id" value={job.id} />
            <input type="hidden" name="decision" value="approve" />
            <button type="submit" className="w-full rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 sm:w-auto">
              Approve
            </button>
          </form>
          <DecisionForm job={job} decision="reject" label="Reject" />
        </div>
      )}
      {live && (
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end">
          <Link href={postedJobPath(job)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50">
            View listing
          </Link>
          <DecisionForm job={job} decision="remove" label="Take down" />
        </div>
      )}
    </article>
  );
}

function DecisionForm({ job, decision, label }: { job: PostedJob; decision: 'reject' | 'remove'; label: string }) {
  const inputId = `${decision}-note-${job.id}`;
  return (
    <form action={reviewPostedJob} className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-end">
      <input type="hidden" name="id" value={job.id} />
      <input type="hidden" name="decision" value={decision} />
      <div className="flex-1">
        <label htmlFor={inputId} className="mb-1 block text-xs font-semibold text-slate-500">
          Reason, shown to the employer (optional)
        </label>
        <input
          id={inputId}
          name="note"
          list="reject-reasons"
          maxLength={500}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400"
        />
      </div>
      <button type="submit" className="rounded-xl border border-red-200 bg-white px-5 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50">
        {label}
      </button>
    </form>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="text-slate-800">{children}</dd>
    </div>
  );
}
