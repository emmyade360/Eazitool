import { buildMetadata } from '@/app/seo';
import { POSTED_JOB_TYPES, type PostedJobType } from '@/features/jobs/logic/posted';
import { OnSiteJobsPage } from '@/features/jobs/ui/OnSiteJobsPage';

export const metadata = buildMetadata({
  title: 'Jobs in Nigeria: On-site & Hybrid Vacancies | Eazitool',
  description:
    'Office, shop and site jobs in Nigeria, posted by employers and checked by Eazitool before they go live. Full-time, part-time, contract and internships.',
  path: '/jobs/on-site',
  keywords: ['jobs in nigeria', 'jobs in lagos', 'vacancies in abuja', 'job vacancies nigeria', 'hybrid jobs nigeria'],
});

export default async function OnSitePage({ searchParams }: PageProps<'/jobs/on-site'>) {
  const params = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
  const rawType = first(params.type);
  const type = POSTED_JOB_TYPES.includes(rawType as PostedJobType) ? (rawType as PostedJobType) : null;
  return <OnSiteJobsPage type={type} query={first(params.q).trim().slice(0, 80)} />;
}
