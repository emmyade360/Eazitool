import { ClipboardList, FileText, ListChecks, MessageCircleQuestion, Mic } from 'lucide-react';
import { ToolPage } from '@/components/tool/ToolPage';
import { AudioToDocument } from '@/features/audio-to-document/ui/AudioToDocument';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('audio-to-document');

const CHIPS = [
  { icon: Mic, label: 'Record or upload' },
  { icon: FileText, label: 'Lecture notes' },
  { icon: ClipboardList, label: 'Meeting minutes' },
  { icon: ListChecks, label: 'Summary' },
  { icon: MessageCircleQuestion, label: 'Questions & answers' },
];

export default function AudioToDocumentPage() {
  return (
    <ToolPage id="audio-to-document" width="md" subtitle="Turn a lecture, meeting or voice note into typed notes you can edit, download and share." chips={CHIPS}>
      <AudioToDocument />
    </ToolPage>
  );
}
