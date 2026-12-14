'use client';

import {
  Check,
  Download,
  Eraser,
  FileUp,
  Highlighter,
  ImagePlus,
  Maximize,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  Redo2,
  Signature,
  Square,
  TextCursorInput,
  Type,
  Undo2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { canRedo, canUndo } from '../model/reducer';
import type { Tool } from '../model/types';
import { useEditor } from './EditorContext';

interface ToolButtonDef {
  id: Tool;
  label: string;
  icon: LucideIcon;
  hint: string;
  shortcut?: string;
  /** Edit and Fill sit with Sign as the editor's main, always-labelled tools. */
  primary?: boolean;
}

export const TOOL_BUTTONS: ToolButtonDef[] = [
  { id: 'select', label: 'Select', icon: MousePointer2, hint: 'Double-click any text in the PDF to correct it, or an empty spot to type. Click an item to select it, drag to move it.', shortcut: 'V' },
  { id: 'edit-text', label: 'Edit text', icon: TextCursorInput, hint: 'Click any line of the PDF’s text to change it — the cursor goes where you click.', shortcut: 'E', primary: true },
  { id: 'text', label: 'Fill', icon: Type, hint: 'Type straight into form fields, or click anywhere on a page to add text.', shortcut: 'T', primary: true },
  { id: 'check', label: 'Tick', icon: Check, hint: 'Click to place a tick mark (✓).' },
  { id: 'cross', label: 'Cross', icon: X, hint: 'Click to place a cross (✗).' },
  { id: 'draw', label: 'Draw', icon: Pencil, hint: 'Drag to draw freehand.', shortcut: 'D' },
  { id: 'highlight', label: 'Highlight', icon: Highlighter, hint: 'Drag across text to highlight it.', shortcut: 'H' },
  { id: 'whiteout', label: 'White-out', icon: Eraser, hint: 'Drag over anything to cover it with white. This hides it on the page but does not delete it from the file, so don’t use it to remove secrets.', shortcut: 'W' },
  { id: 'rect', label: 'Box', icon: Square, hint: 'Drag to draw a box outline.' },
];

const iconButton =
  'flex h-9 min-w-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-35';

export function Toolbar({
  onSign,
  onImage,
  onDownload,
  onOpenAnother,
  saving,
  zoomIn,
  zoomOut,
  zoomFit,
  currentPage,
}: {
  onSign: () => void;
  onImage: () => void;
  onDownload: () => void;
  onOpenAnother: () => void;
  saving: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  zoomFit: () => void;
  currentPage: number;
}) {
  const { tool, setTool, history, dispatch, zoom, doc } = useEditor();

  return (
    <div className="flex items-center gap-1 border-b border-slate-200 bg-white px-2 py-1.5">
      <div role="toolbar" aria-label="Editing tools" className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
        <ToolButton def={TOOL_BUTTONS[0]} active={tool === 'select'} onClick={() => setTool('select')} />
        <span className="mx-1 h-6 w-px shrink-0 bg-slate-200" aria-hidden />
        {TOOL_BUTTONS.filter((d) => d.primary).map((def) => (
          <ToolButton key={def.id} def={def} active={tool === def.id} onClick={() => setTool(def.id)} />
        ))}
        <button type="button" onClick={onSign} className={iconButton} title="Sign: draw or upload your signature">
          <Signature className="h-[18px] w-[18px]" aria-hidden />
          <span>Sign</span>
        </button>
        <span className="mx-1 h-6 w-px shrink-0 bg-slate-200" aria-hidden />
        <button type="button" onClick={onImage} className={iconButton} title="Insert a picture (JPG, PNG…)">
          <ImagePlus className="h-[18px] w-[18px]" aria-hidden />
          <span className="hidden 2xl:inline">Image</span>
          <span className="sr-only 2xl:hidden">Image</span>
        </button>
        {TOOL_BUTTONS.filter((d) => d.id !== 'select' && !d.primary).map((def) => (
          <ToolButton key={def.id} def={def} active={tool === def.id} onClick={() => setTool(def.id)} />
        ))}

        <span className="mx-1 h-6 w-px shrink-0 bg-slate-200" aria-hidden />
        <button type="button" className={iconButton} onClick={() => dispatch({ type: 'undo' })} disabled={!canUndo(history)} title="Undo (Ctrl+Z)" aria-label="Undo">
          <Undo2 className="h-[18px] w-[18px]" aria-hidden />
        </button>
        <button type="button" className={iconButton} onClick={() => dispatch({ type: 'redo' })} disabled={!canRedo(history)} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
          <Redo2 className="h-[18px] w-[18px]" aria-hidden />
        </button>

        <span className="mx-1 h-6 w-px shrink-0 bg-slate-200" aria-hidden />
        <div className="flex shrink-0 items-center">
          <button type="button" className={iconButton} onClick={zoomOut} title="Zoom out" aria-label="Zoom out">
            <Minus className="h-4 w-4" aria-hidden />
          </button>
          <span className="w-12 text-center text-xs font-semibold tabular-nums text-slate-600" aria-live="polite">
            {Math.round(zoom * 100)}%
          </span>
          <button type="button" className={iconButton} onClick={zoomIn} title="Zoom in" aria-label="Zoom in">
            <Plus className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" className={iconButton} onClick={zoomFit} title="Fit to width" aria-label="Fit to width">
            <Maximize className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <span className="ml-1 hidden shrink-0 text-xs text-slate-500 lg:inline">
          Page {Math.min(currentPage + 1, doc.pages.length)} / {doc.pages.length}
        </span>
      </div>

      <button type="button" onClick={onOpenAnother} className={`${iconButton} hidden md:flex`} title="Open a different PDF">
        <FileUp className="h-[18px] w-[18px]" aria-hidden />
        <span className="sr-only">Open another PDF</span>
      </button>
      <button
        type="button"
        onClick={onDownload}
        disabled={saving}
        aria-busy={saving}
        className="flex h-9 shrink-0 items-center gap-2 rounded-lg bg-blue-600 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-70 sm:px-4"
      >
        {saving ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" aria-hidden />}
        <span className="sr-only sm:not-sr-only">{saving ? 'Saving…' : 'Download'}</span>
      </button>
    </div>
  );
}

function ToolButton({ def, active, onClick }: { def: ToolButtonDef; active: boolean; onClick: () => void }) {
  const Icon = def.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={`${def.id === 'text' ? 'Fill forms & add text' : def.label}${def.shortcut ? ` (${def.shortcut})` : ''}`}
      className={`${iconButton} ${active ? 'bg-blue-50 text-blue-700 hover:bg-blue-100 hover:text-blue-800' : ''}`}
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden />
      {def.primary ? (
        <span>{def.label}</span>
      ) : (
        <>
          <span className="hidden 2xl:inline">{def.label}</span>
          <span className="sr-only 2xl:hidden">{def.label}</span>
        </>
      )}
    </button>
  );
}
