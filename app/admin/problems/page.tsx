import { AdminNav } from '@/features/admin/ui/AdminNav';
import { AdminSignIn, adminSignedIn } from '@/features/admin/ui/AdminAccess';
import { problemSummary } from '@/lib/problem-store';
import { PROBLEM_SOURCE_LABEL, type StoredProblem } from '@/lib/problems';
import { getTool } from '@/lib/tools/registry';
import { cn } from '@/lib/utils';

export const metadata = { title: 'Problems' };

const when = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' });

const SOURCE_TONE: Record<StoredProblem['source'], string> = {
  export: 'bg-amber-100 text-amber-900',
  page: 'bg-violet-100 text-violet-900',
  server: 'bg-red-100 text-red-900',
};

function Place({ problem }: { problem: StoredProblem }) {
  const tool = problem.tool ? (getTool(problem.tool)?.title ?? problem.tool) : null;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', SOURCE_TONE[problem.source])}>{PROBLEM_SOURCE_LABEL[problem.source]}</span>
      {tool && <strong className="text-slate-900">{tool}</strong>}
      <span className="font-mono text-xs text-slate-500">{problem.where}</span>
    </span>
  );
}

/** Failed downloads and exports, page crashes and server errors, newest first. */
export default async function AdminProblemsPage() {
  if (!(await adminSignedIn())) return <AdminSignIn />;
  const summary = await problemSummary().catch(() => null);

  return (
    <>
      <AdminNav current="problems" />
      <h1 className="text-3xl font-bold text-slate-900">Problems</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
        Downloads and exports that failed, pages that crashed in someone’s browser, and server errors. Mistakes people can fix themselves (a
        wrong password, a file that’s too big) aren’t listed.
      </p>

      {!summary ? (
        <p role="status" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Problems couldn’t be loaded.
        </p>
      ) : (
        <>
          <dl className="mt-6 grid grid-cols-2 gap-3">
            <div className={cn('rounded-xl border p-4', summary.lastDay ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white')}>
              <dt className="text-sm text-slate-600">Last 24 hours</dt>
              <dd className={cn('mt-1 text-3xl font-bold tabular-nums', summary.lastDay ? 'text-red-700' : 'text-slate-900')}>{summary.lastDay}</dd>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <dt className="text-sm text-slate-600">Last 7 days</dt>
              <dd className="mt-1 text-3xl font-bold tabular-nums text-slate-900">{summary.lastWeek}</dd>
            </div>
          </dl>

          <section className="mt-8" aria-labelledby="by-fault">
            <h2 id="by-fault" className="mb-3 text-lg font-bold">
              By fault · last 7 days
            </h2>
            {summary.groups.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">Nothing has gone wrong this week.</p>
            ) : (
              <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                {summary.groups.map((group) => (
                  <li key={group.key} className="flex gap-4 p-4">
                    <span className="w-12 shrink-0 text-right text-2xl font-bold tabular-nums text-slate-900" aria-label={`${group.count} times`}>
                      {group.count}×
                    </span>
                    <div className="min-w-0 flex-1 text-sm">
                      <Place problem={group.sample} />
                      <p className="mt-1 break-words font-mono text-[13px] text-slate-800">{group.sample.message}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Last {when.format(new Date(group.lastAt))}
                        {group.count > 1 && <> · first {when.format(new Date(group.firstAt))}</>}
                        {group.sample.path && <> · on {group.sample.path}</>}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-8" aria-labelledby="log">
            <h2 id="log" className="mb-3 text-lg font-bold">
              Log
            </h2>
            {summary.log.length === 0 ? (
              <p className="text-sm text-slate-500">The log is empty.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-2 font-semibold">When</th>
                      <th className="px-4 py-2 font-semibold">Where</th>
                      <th className="px-4 py-2 font-semibold">Message</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.log.map((problem, i) => (
                      <tr key={`${problem.at}-${i}`} className="align-top">
                        <td className="whitespace-nowrap px-4 py-2 text-xs text-slate-500">{when.format(new Date(problem.at))}</td>
                        <td className="px-4 py-2">
                          <Place problem={problem} />
                          {problem.path && <span className="mt-0.5 block font-mono text-xs text-slate-400">{problem.path}</span>}
                        </td>
                        <td className="break-words px-4 py-2 font-mono text-xs text-slate-800">{problem.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
