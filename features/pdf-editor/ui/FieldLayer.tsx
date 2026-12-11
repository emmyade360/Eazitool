'use client';

import type { FieldWidget } from '../logic/pdfjs';
import { useEditor } from './EditorContext';

/**
 * The PDF's own fillable fields, as real inputs laid over the page. Values
 * live in the editor document (so they undo/redo) keyed by field name, which
 * also keeps fields that repeat on several pages in sync.
 */
export function FieldLayer({ widgets, interactive }: { widgets: FieldWidget[]; interactive: boolean }) {
  const { doc, dispatch, zoom: z } = useEditor();

  return (
    <div className={`absolute inset-0 ${interactive ? '' : 'pointer-events-none'}`}>
      {widgets.map((widget) => {
        const stored = doc.fields[widget.name];
        const box: React.CSSProperties = {
          left: widget.x * z,
          top: widget.y * z,
          width: widget.w * z,
          height: widget.h * z,
        };
        const common = {
          'aria-label': widget.name.split('.').pop() ?? widget.name,
          disabled: widget.readOnly,
          onPointerDown: (event: React.PointerEvent) => event.stopPropagation(),
          'data-field': widget.name,
        };
        const fill = 'bg-blue-100/60 hover:bg-blue-100 focus:bg-white focus:outline-2 focus:outline-blue-500';

        if (widget.kind === 'checkbox') {
          const checked = typeof stored === 'boolean' ? stored : widget.initial === true;
          return (
            <label key={widget.id} className={`absolute z-20 flex items-center justify-center ${fill}`} style={box}>
              <input
                {...common}
                type="checkbox"
                checked={checked}
                onChange={(event) => dispatch({ type: 'field/set', name: widget.name, value: event.target.checked })}
                className="h-[80%] w-[80%] cursor-pointer accent-blue-600"
              />
            </label>
          );
        }

        if (widget.kind === 'radio') {
          const current = typeof stored === 'string' ? stored : (widget.initial as string);
          return (
            <label key={widget.id} className={`absolute z-20 flex items-center justify-center rounded-full ${fill}`} style={box}>
              <input
                {...common}
                type="radio"
                name={`pdf-field-${widget.name}`}
                value={widget.onValue}
                checked={current === widget.onValue}
                onChange={() => dispatch({ type: 'field/set', name: widget.name, value: widget.onValue })}
                className="h-[80%] w-[80%] cursor-pointer accent-blue-600"
              />
            </label>
          );
        }

        const fontSize = Math.max(8, Math.min(widget.h * 0.65, 13)) * z;

        if (widget.kind === 'select') {
          const value = typeof stored === 'string' ? stored : (widget.initial as string);
          return (
            <select
              key={widget.id}
              {...common}
              value={value}
              onChange={(event) => dispatch({ type: 'field/set', name: widget.name, value: event.target.value })}
              className={`absolute z-20 border-0 px-1 text-slate-900 ${fill}`}
              style={{ ...box, fontSize }}
            >
              <option value="">—</option>
              {widget.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          );
        }

        const value = typeof stored === 'string' ? stored : (widget.initial as string);
        const textProps = {
          ...common,
          value,
          maxLength: widget.maxLength ?? undefined,
          onFocus: () => dispatch({ type: 'checkpoint' }),
          onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            dispatch({ type: 'field/set', name: widget.name, value: event.target.value, record: false }),
          className: `absolute z-20 border-0 px-1 text-slate-900 ${fill}`,
          style: { ...box, fontSize },
        };
        return widget.multiline ? (
          <textarea key={widget.id} {...textProps} className={`${textProps.className} resize-none`} />
        ) : (
          <input key={widget.id} type="text" {...textProps} />
        );
      })}
    </div>
  );
}
