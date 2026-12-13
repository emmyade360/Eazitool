import { notFound } from 'next/navigation';
import { TaskBreadcrumb, TaskSections } from '@/components/tool/TaskSections';
import { ToolHeader, ToolPage } from '@/components/tool/ToolPage';
import { getLiveTasks, getTask, taskMetadata } from '@/lib/tasks';
import { ToolPresetProvider } from '@/lib/tasks/preset-context';
import { getTool } from '@/lib/tools/registry';
import { TOOL_LAYOUT } from './tool-layout';
import { TaskTool } from './tool-ui';

export const dynamicParams = false;

export function generateStaticParams() {
  return getLiveTasks().map((task) => ({ slug: task.slug }));
}

function liveTask(slug: string) {
  const task = getTask(slug);
  return task && getTool(task.toolId)?.status === 'live' && TOOL_LAYOUT[task.toolId] ? task : undefined;
}

export async function generateMetadata({ params }: PageProps<'/do/[slug]'>) {
  const task = liveTask((await params).slug);
  return task ? taskMetadata(task) : {};
}

/** One real job, with the tool that does it already set up. */
export default async function TaskRoute({ params }: PageProps<'/do/[slug]'>) {
  const task = liveTask((await params).slug);
  if (!task) notFound();
  const { width, placesHeader } = TOOL_LAYOUT[task.toolId];

  return (
    <ToolPresetProvider toolId={task.toolId} preset={task.preset ?? {}}>
      <TaskBreadcrumb task={task} />
      {placesHeader ? (
        <ToolPage id={task.toolId} header={false} seo={<TaskSections task={task} />}>
          <TaskTool toolId={task.toolId} intro={<ToolHeader id={task.toolId} title={task.heading} subtitle={task.subtitle} />} />
        </ToolPage>
      ) : (
        <ToolPage id={task.toolId} width={width} title={task.heading} subtitle={task.subtitle} seo={<TaskSections task={task} />}>
          <TaskTool toolId={task.toolId} />
        </ToolPage>
      )}
    </ToolPresetProvider>
  );
}
