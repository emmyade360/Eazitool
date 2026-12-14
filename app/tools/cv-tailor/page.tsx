import { ToolPage } from '@/components/tool/ToolPage';
import { CvTailor } from '@/features/cv/tailor/ui/CvTailor';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('cv-tailor');

export default function CvTailorPage() {
  return (
    <ToolPage id="cv-tailor" width="md" subtitle="Your CV, rewritten for one job advert with its keywords, ready to download.">
      <CvTailor />
    </ToolPage>
  );
}
