import { ToolPage } from '@/components/tool/ToolPage';
import { CvBuilder } from '@/features/cv/builder/ui/CvBuilder';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('cv-builder');

export default function CvBuilderPage() {
  return (
    <ToolPage id="cv-builder" width="xl" subtitle="Build cleaner ATS-ready CVs with AI-generated content and flexible templates.">
      <CvBuilder />
    </ToolPage>
  );
}
