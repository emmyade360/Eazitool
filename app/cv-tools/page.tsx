import { CategoryHub } from '@/components/layout/CategoryHub';
import { hubMetadata } from '@/lib/tools/hubs';

export const metadata = hubMetadata('cv');

export default function Page() {
  return <CategoryHub id="cv" />;
}
