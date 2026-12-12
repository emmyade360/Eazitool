import { ToolPage } from '@/components/tool/ToolPage';
import { PdfCompress } from '@/features/pdf-tools/ui/PdfCompress';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('pdf-compress');

export default function PdfCompressPage() {
  return (
    <ToolPage id="pdf-compress" width="sm" subtitle="Shrink PDFs below portal limits — safely for CVs, aggressively for scans.">
      <PdfCompress />
    </ToolPage>
  );
}
