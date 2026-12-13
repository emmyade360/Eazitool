import Link from 'next/link';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { absoluteUrl, buildFaqSchema } from '@/app/seo';
import { getRelatedTasks, taskHref, TASKS_BASE, type TaskPage } from '@/lib/tasks';
import { requireTool } from '@/lib/tools/registry';

/** Breadcrumb above a task page's heading. */
export function TaskBreadcrumb({ task }: { task: TaskPage }) {
  return (
    <nav aria-label="Breadcrumb" className="mx-auto max-w-6xl px-4 pt-4 text-sm text-slate-500 sm:px-6">
      <ol className="flex flex-wrap items-center gap-1">
        <li>
          <Link href="/" className="hover:text-slate-800">Home</Link>
        </li>
        <ChevronRight className="h-4 w-4" aria-hidden />
        <li>
          <Link href={TASKS_BASE} className="hover:text-slate-800">Popular jobs</Link>
        </li>
        <ChevronRight className="h-4 w-4" aria-hidden />
        <li className="font-medium text-slate-800" aria-current="page">{task.heading}</li>
      </ol>
    </nav>
  );
}

/**
 * Everything under the tool on a task page: how to do the job, the FAQs
 * written for it, where any rule comes from, and related jobs. Replaces the
 * tool's own About/FAQ so the page is not a copy of the tool page.
 */
export function TaskSections({ task }: { task: TaskPage }) {
  const tool = requireTool(task.toolId);
  const related = getRelatedTasks(task);
  const path = taskHref(task.slug);
  const schemas = [
    buildFaqSchema(path, task.faqs),
    {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: task.heading,
      description: task.subtitle,
      step: task.steps.map((text, index) => ({ '@type': 'HowToStep', position: index + 1, text })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
        { '@type': 'ListItem', position: 2, name: 'Popular jobs', item: absoluteUrl(TASKS_BASE) },
        { '@type': 'ListItem', position: 3, name: task.heading, item: absoluteUrl(path) },
      ],
    },
  ];

  return (
    <>
      {schemas.map((schema, index) => (
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}

      <section className="mx-auto mt-10 max-w-4xl space-y-8 px-4 pb-16 sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-bold text-slate-900">How to do it</h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">{task.intro}</p>
          <ol className="mt-5 space-y-3">
            {task.steps.map((step, index) => (
              <li key={step} className="flex gap-3 text-sm leading-6 text-slate-700">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">{index + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          {task.source && (
            <p className="mt-5 text-xs text-slate-500">
              Rule from{' '}
              <a href={task.source.url} rel="noopener noreferrer" target="_blank" className="underline hover:text-slate-800">
                {task.source.label}
              </a>
              , checked {task.source.checkedOn}. Always follow what the official page shows today.
            </p>
          )}
          <Link href={tool.href} className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-slate-700 hover:text-slate-900">
            Open the full {tool.title} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-bold text-slate-900">Questions people ask</h2>
          <div className="mt-6 space-y-4">
            {task.faqs.map((faq) => (
              <article key={faq.question} className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
                <h3 className="text-base font-semibold text-slate-900">{faq.question}</h3>
                <p className="mt-2 text-sm leading-7 text-slate-600">{faq.answer}</p>
              </article>
            ))}
          </div>
        </div>

        {related.length > 0 && <TaskLinks title="Related jobs" tasks={related} />}
      </section>
    </>
  );
}

/** A grid of links to task pages. */
export function TaskLinks({ title, tasks }: { title: string; tasks: TaskPage[] }) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-2xl font-bold text-slate-900">{title}</h2>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {tasks.map((task) => (
          <li key={task.slug}>
            <Link
              href={taskHref(task.slug)}
              className="block h-full rounded-2xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-slate-300 hover:bg-white"
            >
              <p className="text-sm font-semibold text-slate-900">{task.heading}</p>
              <p className="mt-1 text-xs leading-5 text-slate-600">{task.subtitle}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
