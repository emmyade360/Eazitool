'use client';

import { Bold, Italic, Trash2 } from 'lucide-react';
import type { EditorObject, FontFamily } from '../model/types';
import { useEditor } from './EditorContext';
import { TOOL_BUTTONS } from './Toolbar';

const TEXT_COLORS = ['#111827', '#1d4ed8', '#dc2626', '#047857', '#ffffff'];
const HIGHLIGHTS = ['#fde047', '#86efac', '#93c5fd', '#f9a8d4', '#fdba74'];

const control =
  'h-8 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700 focus:outline-2 focus:outline-blue-500';
const toggle = (on: boolean) =>
  `flex h-8 w-8 items-center justify-center rounded-lg border text-slate-700 ${
    on ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white hover:bg-slate-50'
  }`;

function Swatches({ colors, value, onPick, label }: { colors: string[]; value: string; onPick: (c: string) => void; label: string }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label={label}>
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={value.toLowerCase() === color}
          aria-label={color}
          onClick={() => onPick(color)}
          className={`h-6 w-6 rounded-full border ${value.toLowerCase() === color ? 'ring-2 ring-blue-500 ring-offset-1' : 'border-slate-300'}`}
          style={{ background: color }}
        />
      ))}
      <input
        type="color"
        aria-label={`Custom ${label.toLowerCase()}`}
        value={value}
        onChange={(event) => onPick(event.target.value)}
        className="h-7 w-7 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
      />
    </div>
  );
}

/** Context row under the toolbar: tool hint, or the selected item's settings. */
export function PropertiesBar() {
  const { doc, selectedId, select, dispatch, tool, style, setStyle } = useEditor();
  const selected = doc.objects.find((o) => o.id === selectedId) ?? null;

  const update = (patch: Partial<EditorObject>) => {
    if (selected) dispatch({ type: 'object/update', id: selected.id, patch });
  };

  if (!selected) {
    const hint = TOOL_BUTTONS.find((b) => b.id === tool)?.hint;
    const showText = tool === 'text';
    const showInk = tool === 'draw';
    const showHighlight = tool === 'highlight';
    const showShape = tool === 'rect';
    return (
      <div className="flex min-h-11 flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-600">
        <span className="min-w-0 flex-1 truncate" role="status">{hint}</span>
        {showText && (
          <TextControls
            font={style.font}
            size={style.size}
            bold={style.bold}
            italic={style.italic}
            color={style.color}
            onChange={(patch) => setStyle(patch)}
          />
        )}
        {showInk && (
          <>
            <Swatches label="Pen colour" colors={TEXT_COLORS.slice(0, 4)} value={style.color} onPick={(color) => setStyle({ color })} />
            <WidthControl value={style.inkWidth} onChange={(inkWidth) => setStyle({ inkWidth })} />
          </>
        )}
        {showHighlight && <Swatches label="Highlight colour" colors={HIGHLIGHTS} value={style.highlight} onPick={(highlight) => setStyle({ highlight })} />}
        {showShape && <Swatches label="Box colour" colors={TEXT_COLORS.slice(0, 4)} value={style.shapeColor} onPick={(shapeColor) => setStyle({ shapeColor })} />}
      </div>
    );
  }

  return (
    <div className="flex min-h-11 flex-wrap items-center gap-3 border-b border-slate-200 bg-blue-50/60 px-3 py-1.5 text-sm">
      <span className="font-semibold text-slate-700">
        {selected.type === 'text'
          ? selected.cover
            ? 'Edited text'
            : 'Text'
          : selected.type === 'ink'
            ? 'Drawing'
            : selected.type === 'image'
              ? 'Picture'
              : selected.kind === 'highlight'
                ? 'Highlight'
                : selected.kind === 'whiteout'
                  ? 'White-out'
                  : 'Box'}
      </span>

      {selected.type === 'text' && (
        <>
          <TextControls
            font={selected.font}
            size={selected.size}
            bold={selected.bold}
            italic={selected.italic}
            color={selected.color}
            onChange={(patch) => {
              update(patch);
              setStyle(patch);
            }}
          />
          {selected.cover && (
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              Cover
              <input
                type="color"
                aria-label="Cover colour"
                value={selected.cover.color}
                onChange={(event) => update({ cover: { ...selected.cover!, color: event.target.value } })}
                className="h-7 w-7 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
              />
            </label>
          )}
        </>
      )}

      {selected.type === 'ink' && (
        <>
          <Swatches label="Pen colour" colors={TEXT_COLORS.slice(0, 4)} value={selected.color} onPick={(color) => update({ color })} />
          <WidthControl value={selected.width} onChange={(width) => update({ width })} />
        </>
      )}

      {selected.type === 'rect' && selected.kind === 'highlight' && (
        <Swatches label="Highlight colour" colors={HIGHLIGHTS} value={selected.fill ?? '#fde047'} onPick={(fill) => update({ fill })} />
      )}
      {selected.type === 'rect' && selected.kind === 'whiteout' && (
        <Swatches label="Fill colour" colors={['#ffffff', '#000000', '#f1f5f9']} value={selected.fill ?? '#ffffff'} onPick={(fill) => update({ fill })} />
      )}
      {selected.type === 'rect' && selected.kind === 'shape' && (
        <Swatches label="Box colour" colors={TEXT_COLORS.slice(0, 4)} value={selected.stroke ?? '#dc2626'} onPick={(stroke) => update({ stroke })} />
      )}

      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            dispatch({ type: 'object/remove', id: selected.id });
            select(null);
          }}
          className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden /> Delete
        </button>
        <button type="button" onClick={() => select(null)} className="h-8 rounded-lg px-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">
          Done
        </button>
      </div>
    </div>
  );
}

function TextControls({
  font,
  size,
  bold,
  italic,
  color,
  onChange,
}: {
  font: FontFamily;
  size: number;
  bold: boolean;
  italic: boolean;
  color: string;
  onChange: (patch: { font?: FontFamily; size?: number; bold?: boolean; italic?: boolean; color?: string }) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select aria-label="Font" value={font} onChange={(event) => onChange({ font: event.target.value as FontFamily })} className={control}>
        <option value="sans">Sans</option>
        <option value="serif">Serif</option>
        <option value="mono">Mono</option>
      </select>
      <input
        type="number"
        aria-label="Font size"
        min={4}
        max={144}
        step={0.5}
        value={size}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next) && next >= 4 && next <= 144) onChange({ size: next });
        }}
        className={`${control} w-16`}
      />
      <button type="button" aria-label="Bold" aria-pressed={bold} onClick={() => onChange({ bold: !bold })} className={toggle(bold)}>
        <Bold className="h-4 w-4" aria-hidden />
      </button>
      <button type="button" aria-label="Italic" aria-pressed={italic} onClick={() => onChange({ italic: !italic })} className={toggle(italic)}>
        <Italic className="h-4 w-4" aria-hidden />
      </button>
      <Swatches label="Text colour" colors={TEXT_COLORS.slice(0, 4)} value={color} onPick={(c) => onChange({ color: c })} />
    </div>
  );
}

function WidthControl({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-2 text-xs text-slate-600">
      Thickness
      <input type="range" min={1} max={12} step={0.5} value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-24 accent-blue-600" />
    </label>
  );
}
