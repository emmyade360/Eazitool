import { CategoryHub } from '@/components/layout/CategoryHub';
import { hubMetadata } from '@/lib/tools/hubs';

export const metadata = hubMetadata('images');

export default function Page() {
  return <CategoryHub id="images" />;
}
