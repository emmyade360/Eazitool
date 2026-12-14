import { notFound } from 'next/navigation';
import { buildMetadata } from '@/app/seo';
import { JOB_TYPES, JOB_TYPE_LABEL, isJobType } from '@/features/jobs/logic/jobs';
import { JobsPage } from '@/features/jobs/ui/JobsPage';
import { readJobParams } from '@/features/jobs/ui/page-params';

export const dynamicParams = false;

export function generateStaticParams() {
  return JOB_TYPES.map((type) => ({ type }));
}

export async function generateMetadata({ params }: PageProps<'/jobs/remote/[type]'>) {
  const { type } = await params;
  if (!isJobType(type)) return {};
  const label = JOB_TYPE_LABEL[type];
  return buildMetadata({
    title: `Remote ${label} Jobs Open to Nigeria | Eazitool`,
    description: `${label} work-from-home jobs you can apply for from Nigeria and Africa, from employers worldwide. Updated every hour.`,
    path: `/jobs/remote/${type}`,
    keywords: [`remote ${type} jobs nigeria`, `${type} work from home jobs`, `${type} online jobs nigeria`],
  });
}

export default async function RemoteJobsByTypePage({ params, searchParams }: PageProps<'/jobs/remote/[type]'>) {
  const { type } = await params;
  if (!isJobType(type)) notFound();
  const { scope, query } = readJobParams(await searchParams);
  return <JobsPage type={type} scope={scope} query={query} />;
}
