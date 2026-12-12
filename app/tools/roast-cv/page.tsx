import { ToolPage } from '@/components/tool/ToolPage';
import { RoastCv } from '@/features/cv/roast/ui/RoastCv';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('roast-cv');

export default function RoastCvPage() {
  return (
    <ToolPage
      id="roast-cv"
      width="lg"
      subtitle="Upload your CV for a brutally honest ATS review. Get scores, fixes, and AI-powered improvements."
      chips={['ATS score out of 100', 'Issues ranked by impact', 'AI bullet rewrites', 'PDF or Word']}
    >
      <RoastCv />
    </ToolPage>
  );
}
