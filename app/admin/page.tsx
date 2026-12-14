import Link from 'next/link';
import { Suspense } from 'react';
import { AdminNav } from '@/features/admin/ui/AdminNav';
import { adminSignedIn, AdminSignIn } from '@/features/admin/ui/AdminAccess';
import { listForReview, listLiveJobs } from '@/features/jobs/server/posted-store';
import { fetchRemoteJobs } from '@/features/jobs/server/jobicy';
import { problemSummary } from '@/lib/problem-store';
import { getTool } from '@/lib/tools/registry';
import { usageSummary } from '@/lib/usage-store';

function Metric({ label, value, href }: { label: string; value: number; href?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <dt className="text-sm text-slate-600">{href ? <Link className="underline underline-offset-2" href={href}>{label}</Link> : label}</dt>
      <dd className="mt-1 text-3xl font-bold tabular-nums">{value.toLocaleString('en-GB')}</dd>
    </div>
  );
}

async function RemoteListings() {
  const jobs = await fetchRemoteJobs(null, 'nigeria').catch(() => null);
  if (!jobs) return <>Remote feed count unavailable.</>;
  return <Link href="/jobs/remote" className="underline underline-offset-2">{jobs.length} remote feed listings open to Nigeria</Link>;
}

export default async function AdminOverview() {
  if (!(await adminSignedIn())) return <AdminSignIn />;
  const [usage, jobs, problems] = await Promise.allSettled([
    usageSummary(),
    Promise.all([listLiveJobs(), listForReview('pending')]),
    problemSummary(),
  ]);
  const brokenToday = problems.status === 'fulfilled' ? problems.value.lastDay : 0;
  return (
    <>
      <AdminNav current="overview" />
      <h1 className="text-3xl font-bold text-slate-900">Admin overview</h1>
      {brokenToday > 0 && problems.status === 'fulfilled' && (
        <Link
          href="/admin/problems"
          role="alert"
          className="mt-5 block rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 hover:bg-red-100"
        >
          <strong className="block text-base">
            {brokenToday} {brokenToday === 1 ? 'problem' : 'problems'} in the last 24 hours
          </strong>
          Most recent: {problems.value.log[0]?.tool ? `${getTool(problems.value.log[0].tool)?.title ?? problems.value.log[0].tool}: ` : ''}
          {problems.value.log[0]?.message}. See all problems →
        </Link>
      )}
      <section className="mt-7">
        <h2 className="mb-3 text-lg font-bold">Job listings</h2>
        {jobs.status === 'fulfilled' ? (
          <dl className="grid grid-cols-2 gap-3">
            <Metric label="Live employer jobs" value={jobs.value[0].length} href="/admin/jobs?view=approved" />
            <Metric label="Pending jobs" value={jobs.value[1].length} href="/admin/jobs" />
          </dl>
        ) : <p role="status">Employer job counts are unavailable.</p>}
        <p className="mt-3 text-sm text-slate-600"><Suspense fallback="Checking the remote feed…"><RemoteListings /></Suspense></p>
      </section>
      <section className="mt-8">
        <h2 className="text-lg font-bold">Visitor activity</h2>
        <p className="mb-3 text-sm text-slate-600">Visitors are estimated once per browser per day, using Lagos time.</p>
        {usage.status === 'fulfilled' ? (
          <>
            <dl className="grid gap-3 sm:grid-cols-3">
              <Metric label="Visitors today" value={usage.value.visitorsToday} />
              <Metric label="Page views · last 7 days" value={usage.value.views} />
              <Metric label="Downloads started · last 7 days" value={usage.value.downloads} />
            </dl>
            <h3 className="mb-2 mt-6 font-semibold">Most downloaded tools this week</h3>
            {usage.value.topTools.length ? (
              <ol className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white px-4">
                {usage.value.topTools.map(([tool, count]) => (
                  <li key={tool} className="flex justify-between py-3 text-sm"><span>{getTool(tool)?.title ?? tool}</span><strong>{count}</strong></li>
                ))}
              </ol>
            ) : <p className="text-sm text-slate-600">No downloads recorded in the last seven days.</p>}
          </>
        ) : <p role="status">Visitor activity is unavailable.</p>}
      </section>
    </>
  );
}
