import { CategoryHub } from '@/components/layout/CategoryHub';
import { hubMetadata } from '@/lib/tools/hubs';

export const metadata = hubMetadata('job-safety');

export default function Page() {
  return <CategoryHub id="job-safety" />;
}
