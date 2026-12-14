import { ToolPage } from '@/components/tool/ToolPage';
import { CvBuilder } from '@/features/cv/builder/ui/CvBuilder';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('cv-builder');

export default function CvBuilderPage() {
  return (
    <ToolPage id="cv-builder" width="xl" subtitle="Fill in your details, pick from 100 designs, and download your CV as PDF or Word.">
      <CvBuilder />
    </ToolPage>
  );
}
