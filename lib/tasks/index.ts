import type { Metadata } from 'next';
import { buildMetadata } from '@/app/seo';
import { getTool } from '@/lib/tools/registry';
import { CV_TASKS } from './cv';
import { DOCUMENT_TASKS } from './documents';
import { IMAGE_TASKS } from './image';
import { PDF_TASKS } from './pdf';
import type { TaskPage } from './types';

export type { TaskPage } from './types';

export const TASKS_BASE = '/do';

/** Every published task page, grouped by area. */
export const TASK_GROUPS: { label: string; tasks: TaskPage[] }[] = [
  { label: 'Photos', tasks: IMAGE_TASKS },
  { label: 'PDF', tasks: PDF_TASKS },
  { label: 'Documents and scanning', tasks: DOCUMENT_TASKS },
  { label: 'CV and jobs', tasks: CV_TASKS },
];

export const TASKS: TaskPage[] = TASK_GROUPS.flatMap((group) => group.tasks);

const BY_SLUG = new Map(TASKS.map((task) => [task.slug, task]));

export function taskHref(slug: string): `/${string}` {
  return `${TASKS_BASE}/${slug}`;
}

export function getTask(slug: string): TaskPage | undefined {
  return BY_SLUG.get(slug);
}

/** Task pages whose tool is live, so a retired tool never leaves broken pages. */
export function getLiveTasks(): TaskPage[] {
  return TASKS.filter((task) => getTool(task.toolId)?.status === 'live');
}

/** Jobs a tool does, for "Popular jobs with this tool" on its page. */
export function getTasksForTool(toolId: string): TaskPage[] {
  return getLiveTasks().filter((task) => task.toolId === toolId);
}

export function getRelatedTasks(task: TaskPage): TaskPage[] {
  return task.related.map((slug) => BY_SLUG.get(slug)).filter((t): t is TaskPage => t !== undefined && getTool(t.toolId)?.status === 'live');
}

export function taskMetadata(task: TaskPage): Metadata {
  return buildMetadata({
    title: task.metaTitle,
    description: task.metaDescription,
    path: taskHref(task.slug),
    keywords: task.keywords,
  });
}

export function getTaskSitemapEntries() {
  return [
    { path: TASKS_BASE, priority: 0.8, changeFrequency: 'weekly' as const },
    ...getLiveTasks().map((task) => ({
      path: taskHref(task.slug),
      priority: 0.7,
      changeFrequency: 'monthly' as const,
    })),
  ];
}
