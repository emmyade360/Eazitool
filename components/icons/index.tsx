import {
  BadgeCheck,
  BriefcaseBusiness,
  ClipboardCheck,
  Combine,
  FileOutput,
  FilePenLine,
  FileText,
  FileType,
  FileUser,
  Files,
  Flame,
  IdCard,
  ImageIcon,
  ClipboardPen,
  Images,
  Mail,
  Minimize2,
  PenTool,
  Scaling,
  ScanLine,
  Scissors,
  ShieldAlert,
  ShieldCheck,
  Shrink,
  Signature,
  WandSparkles,
  ZoomIn,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';
import type { IconKey } from '@/lib/tools/icon-keys';
import type { CategoryColor } from '@/lib/tools/types';

/** The one place registry icon keys become components. */
export const ICONS: Record<IconKey, LucideIcon> = {
  'cat-pdf': FileText,
  'cat-image': ImageIcon,
  'cat-docs': Files,
  'cat-cv': BriefcaseBusiness,
  'cat-safety': ShieldCheck,
  'file-pen': FilePenLine,
  combine: Combine,
  scissors: Scissors,
  shrink: Shrink,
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
  'pen-tool': PenTool,
  'id-card': IdCard,
  'file-user': FileUser,
  flame: Flame,
  wand: WandSparkles,
  mail: Mail,
  'shield-alert': ShieldAlert,
  'badge-check': BadgeCheck,
  'clipboard-check': ClipboardCheck,
};

export function ToolIcon({ name, ...props }: { name: IconKey } & LucideProps) {
  const Icon = ICONS[name];
  return <Icon aria-hidden {...props} />;
}

/** Tile and chip colours per section. Full class strings so Tailwind sees them. */
export const CATEGORY_TONES: Record<
  CategoryColor,
  { tile: string; soft: string; text: string; ring: string }
> = {
  rose: {
    tile: 'bg-rose-500 text-white',
    soft: 'bg-rose-50 text-rose-600',
    text: 'text-rose-600',
    ring: 'ring-rose-200',
  },
  emerald: {
    tile: 'bg-emerald-500 text-white',
    soft: 'bg-emerald-50 text-emerald-600',
    text: 'text-emerald-600',
    ring: 'ring-emerald-200',
  },
  blue: {
    tile: 'bg-blue-600 text-white',
    soft: 'bg-blue-50 text-blue-600',
    text: 'text-blue-600',
    ring: 'ring-blue-200',
  },
  violet: {
    tile: 'bg-violet-600 text-white',
    soft: 'bg-violet-50 text-violet-600',
    text: 'text-violet-600',
    ring: 'ring-violet-200',
  },
  amber: {
    tile: 'bg-amber-500 text-white',
    soft: 'bg-amber-50 text-amber-700',
    text: 'text-amber-700',
    ring: 'ring-amber-200',
  },
};
