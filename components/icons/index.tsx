import {
  AudioLines,
  BriefcaseBusiness,
  Combine,
  FileOutput,
  FilePenLine,
  FileText,
  FileType,
  FileUser,
  Flame,
  ImageIcon,
  ClipboardPen,
  Images,
  LockKeyholeOpen,
  Mail,
  NotebookPen,
  Minimize2,
  Scaling,
  ScanLine,
  Scissors,
  Shrink,
  Signature,
  WandSparkles,
  ZoomIn,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';
import type { IconKey } from '@/lib/tools/icon-keys';

/** The one place registry icon keys become components. */
export const ICONS: Record<IconKey, LucideIcon> = {
  'cat-pdf': FileText,
  'cat-image': ImageIcon,
  'cat-cv': BriefcaseBusiness,
  'file-pen': FilePenLine,
  'doc-pen': NotebookPen,
  'audio-doc': AudioLines,
  combine: Combine,
  scissors: Scissors,
  shrink: Shrink,
  unlock: LockKeyholeOpen,
  signature: Signature,
  form: ClipboardPen,
  'scan-line': ScanLine,
  'file-output': FileOutput,
  'file-type': FileType,
  'file-text': FileText,
  'image-convert': Images,
  scaling: Scaling,
  'zoom-in': ZoomIn,
  minimize: Minimize2,
  'file-user': FileUser,
  flame: Flame,
  wand: WandSparkles,
  mail: Mail,
};

export function ToolIcon({ name, ...props }: { name: IconKey } & LucideProps) {
  const Icon = ICONS[name];
  return <Icon aria-hidden {...props} />;
}
