import { FileDown, FilePlus2, ImagePlus, Table2, Type, Undo2 } from 'lucide-react';
import { ToolHeader, ToolPage } from '@/components/tool/ToolPage';
import { DocEditor } from '@/features/doc-editor/ui/DocEditor';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('doc-editor');

const FEATURES = [
  { icon: Type, label: 'Type straight on the page' },
  { icon: Undo2, label: 'Fonts, bold, lists, undo' },
  { icon: Table2, label: 'Tables' },
  { icon: ImagePlus, label: 'Pictures' },
  { icon: FileDown, label: 'Download Word or PDF' },
  { icon: FilePlus2, label: 'Start blank' },
];

export default function DocEditorPage() {
  // The editor fills the screen once a document is open, so it places the header.
  return (
    <ToolPage id="doc-editor" header={false}>
      <DocEditor
        intro={<ToolHeader id="doc-editor" subtitle="Open a Word document, correct it like in Microsoft Word and download it again — free, no signup." chips={FEATURES} />}
      />
    </ToolPage>
  );
}
