import { ToolPage } from '@/components/tool/ToolPage';
import { RoastCv } from '@/features/cv/roast/ui/RoastCv';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('roast-cv');

export default function RoastCvPage() {
  return (
    <ToolPage
      id="roast-cv"
      width="lg"
      subtitle="Get a brutally honest ATS review, then let AI fix your CV and download the improved version."
      chips={['ATS score out of 100', 'Issues ranked by impact', 'AI rewrite with keywords', 'Improved CV as PDF or Word']}
    >
      <RoastCv />
    </ToolPage>
  );
}
