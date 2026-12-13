import { buildMetadata } from '@/app/seo';
import { TaskLinks } from '@/components/tool/TaskSections';
import { TASKS_BASE, TASK_GROUPS } from '@/lib/tasks';
import { getTool } from '@/lib/tools/registry';

export const metadata = buildMetadata({
  title: 'Popular Jobs | Compress, Convert, Scan, Sign & Apply | Eazitool',
  description:
    'Pick the job you need done: compress a photo to 20KB, convert HEIC to JPG, scan a certificate, sign a PDF, make a CV. Each opens the right tool, ready to go.',
  path: TASKS_BASE,
  keywords: ['online tools nigeria', 'cyber cafe services online', 'compress photo for upload', 'convert document online free'],
});

/** Index of every task page, grouped by area. */
export default function TasksIndexPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">What do you need to do?</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            The jobs people usually take to a cyber café, done on your phone. Pick one and the right tool opens, already set up.
          </p>
        </header>
        <div className="space-y-8">
          {TASK_GROUPS.map((group) => {
            const live = group.tasks.filter((task) => getTool(task.toolId)?.status === 'live');
            return live.length > 0 ? <TaskLinks key={group.label} title={group.label} tasks={live} /> : null;
          })}
        </div>
      </div>
    </div>
  );
}
