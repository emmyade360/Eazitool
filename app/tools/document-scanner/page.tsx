import { ToolPage } from '@/components/tool/ToolPage';
import { DocumentScanner } from '@/features/document-scanner/ui/DocumentScanner';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('document-scanner');

export default function DocumentScannerPage() {
  return (
    <ToolPage id="document-scanner" width="md" subtitle="Photo → straightened, clean scan → PDF. Drag the corners to fit the page.">
      <DocumentScanner />
    </ToolPage>
  );
}
