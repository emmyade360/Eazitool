import { ToolPage } from '@/components/tool/ToolPage';
import { PdfMerge } from '@/features/pdf-tools/ui/PdfMerge';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('pdf-merge');

export default function PdfMergePage() {
  return (
    <ToolPage id="pdf-merge" width="sm" subtitle="Combine PDFs in your chosen order — files never leave your device.">
      <PdfMerge />
    </ToolPage>
  );
}
