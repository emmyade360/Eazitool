import { ToolPage } from '@/components/tool/ToolPage';
import { DocumentConverter } from '@/features/document-converter/ui/DocumentConverter';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('document-converter');

export default function DocumentConverterPage() {
  return (
    <ToolPage id="document-converter" width="md" chips={['PDF to Word', 'Word to PDF', 'PDF to Text', 'Text to Word']}>
      <DocumentConverter />
    </ToolPage>
  );
}
