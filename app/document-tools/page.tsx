import { CategoryHub } from '@/components/layout/CategoryHub';
import { hubMetadata } from '@/lib/tools/hubs';

export const metadata = hubMetadata('documents');

export default function Page() {
  return <CategoryHub id="documents" />;
}
