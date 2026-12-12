import { Check, Highlighter, ImagePlus, Layers, Signature, TextCursorInput } from 'lucide-react';
import { ToolHeader, ToolPage } from '@/components/tool/ToolPage';
import { PdfEditor } from '@/features/pdf-editor/ui/PdfEditor';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('pdf-editor');

const FEATURES = [
  { icon: TextCursorInput, label: 'Edit existing text' },
  { icon: Check, label: 'Fill forms & tick boxes' },
  { icon: Signature, label: 'Sign' },
  { icon: ImagePlus, label: 'Add pictures' },
  { icon: Highlighter, label: 'Highlight, draw, white-out' },
  { icon: Layers, label: 'Rotate, reorder, delete pages' },
];

export default function PdfEditorPage() {
  // The editor shows the header only until a file is open, so it places it.
  return (
    <ToolPage id="pdf-editor" header={false}>
      <PdfEditor
        intro={<ToolHeader id="pdf-editor" subtitle="Edit, fill and sign any PDF — free, no signup, no upload." chips={FEATURES} />}
      />
    </ToolPage>
  );
}
