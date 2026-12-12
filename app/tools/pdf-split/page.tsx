import { ToolPage } from '@/components/tool/ToolPage';
import { PdfSplit } from '@/features/pdf-tools/ui/PdfSplit';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('pdf-split');

export default function PdfSplitPage() {
  return (
    <ToolPage id="pdf-split" width="sm" subtitle="Extract exactly the pages you need — processed in your browser.">
      <PdfSplit />
    </ToolPage>
  );
}
