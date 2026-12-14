import { ToolPage } from '@/components/tool/ToolPage';
import { PdfUnlock } from '@/features/pdf-tools/ui/PdfUnlock';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('pdf-unlock');

export default function PdfUnlockPage() {
  return (
    <ToolPage id="pdf-unlock" width="sm" subtitle="Type the password once and get a copy that opens without it — ready for any upload portal.">
      <PdfUnlock />
    </ToolPage>
  );
}
