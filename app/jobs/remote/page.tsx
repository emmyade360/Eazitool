import { buildMetadata } from '@/app/seo';
import { JobsPage } from '@/features/jobs/ui/JobsPage';
import { readJobParams } from '@/features/jobs/ui/page-params';

export const metadata = buildMetadata({
  title: 'Remote Jobs You Can Apply for from Nigeria | Eazitool',
  description:
    'Work-from-home jobs open to applicants in Nigeria and Africa: full-time and part-time remote roles from employers worldwide, updated every hour.',
  path: '/jobs/remote',
  keywords: ['remote jobs nigeria', 'work from home jobs nigeria', 'remote jobs africa', 'online jobs in nigeria'],
});

export default async function RemoteJobsPage({ searchParams }: PageProps<'/jobs/remote'>) {
  const { scope, query } = readJobParams(await searchParams);
  return <JobsPage type={null} scope={scope} query={query} />;
}
