'use client';

import { useRef } from 'react';
import { clientDeltaToLocal } from '../logic/geometry';
import {
  CSS_FONT_STACK,
  LINE_HEIGHT,
  type EditorObject,
  type ImageObject,
  type InkObject,
  type RectObject,
  type Rotation,
  type TextObject,
} from '../model/types';
import { useEditor } from './EditorContext';
import { measureText } from './measure';

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  origin: EditorObject;
  mode: 'move' | 'resize';
  moved: boolean;
}

/** Moves or resizes an object with the pointer, as one undo step. */
function useDrag(object: EditorObject, rotation: Rotation) {
  const { dispatch, zoom, select } = useEditor();
  const drag = useRef<DragState | null>(null);

  function start(event: React.PointerEvent, mode: DragState['mode']) {
    if (event.button !== 0) return;
    event.stopPropagation();
    select(object.id);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: object,
      mode,
      moved: false,
    };
  }

  function move(event: React.PointerEvent) {
    const d = drag.current;
    if (!d || d.pointerId !== event.pointerId) return;
    const [lx, ly] = clientDeltaToLocal(event.clientX - d.startX, event.clientY - d.startY, rotation);
    const dx = lx / zoom;
    const dy = ly / zoom;
    if (!d.moved) {
      if (Math.hypot(lx, ly) < 3) return;
      d.moved = true;
      dispatch({ type: 'checkpoint' });
    }
    const o = d.origin;
    if (d.mode === 'resize' && (o.type === 'rect' || o.type === 'image')) {
      const w = Math.max(6, o.w + dx);
      // Pictures keep their proportions so signatures never look squashed.
      const h = o.type === 'image' ? w * (o.h / o.w) : Math.max(4, o.h + dy);
      dispatch({ type: 'object/update', id: o.id, patch: { w, h }, record: false });
      return;
    }
    if (o.type === 'ink') {
      const points = o.points.map(([x, y]) => [x + dx, y + dy] as [number, number]);
      dispatch({ type: 'object/update', id: o.id, patch: { points }, record: false });
      return;
    }
    dispatch({ type: 'object/update', id: o.id, patch: { x: o.x + dx, y: o.y + dy }, record: false });
  }

  function end(event: React.PointerEvent) {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  }

  return {
    onPointerDown: (event: React.PointerEvent) => start(event, 'move'),
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
    resizeHandlers: {
      onPointerDown: (event: React.PointerEvent) => start(event, 'resize'),
      onPointerMove: move,
      onPointerUp: end,
      onPointerCancel: end,
    },
  };
}

const selectedRing = 'outline outline-2 outline-offset-1 outline-blue-500';

function ResizeHandle(props: ReturnType<typeof useDrag>['resizeHandlers']) {
  return (
    <span
      {...props}
      role="presentation"
      className="absolute -bottom-2 -right-2 h-4 w-4 cursor-nwse-resize rounded-full border-2 border-white bg-blue-600 shadow"
    />
  );
}

function TextView({ object, rotation }: { object: TextObject; rotation: Rotation }) {
  const { zoom, selectedId, editingId, setEditingId, takeCaret, dispatch } = useEditor();
  const drag = useDrag(object, rotation);
  const selected = selectedId === object.id;
  const editing = editingId === object.id;
  const z = zoom;
  const measured = measureText(object.text || 'Type here', object.font, object.size, object.bold, object.italic);
  const style: React.CSSProperties = {
    left: object.x * z,
    top: object.y * z,
    fontFamily: CSS_FONT_STACK[object.font],
    fontSize: object.size * z,
    lineHeight: LINE_HEIGHT,
    fontWeight: object.bold ? 700 : 400,
    fontStyle: object.italic ? 'italic' : 'normal',
    color: object.color,
    // A corrected line keeps the original's width (see TextObject.scaleX).
    ...(object.scaleX && object.scaleX !== 1 ? { transform: `scaleX(${object.scaleX})`, transformOrigin: '0 0' } : {}),
  };

  return (
    <>
      {object.cover && (
        <div
          aria-hidden
          className="pointer-events-none absolute"
          style={{
            left: object.cover.x * z,
            top: object.cover.y * z,
            width: object.cover.w * z,
            height: object.cover.h * z,
            background: object.cover.color,
          }}
        />
      )}
      {editing ? (
        <textarea
          autoFocus
          aria-label="Text"
          value={object.text}
          placeholder="Type here"
          spellCheck
          onFocus={(event) => {
            const length = event.currentTarget.value.length;
            const at = Math.min(takeCaret() ?? length, length);
            event.currentTarget.setSelectionRange(at, at);
          }}
          onPointerDown={(event) => event.stopPropagation()}
          onChange={(event) =>
            dispatch({ type: 'object/update', id: object.id, patch: { text: event.target.value }, record: false })
          }
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          onBlur={() => {
            setEditingId(null);
            if (!object.text.trim() && !object.cover) {
              dispatch({ type: 'object/remove', id: object.id, record: false });
            }
          }}
          className={`absolute z-20 resize-none overflow-hidden whitespace-pre border-0 p-0 outline-2 outline-offset-1 outline-blue-500 placeholder:text-slate-400 ${object.cover ? '' : 'bg-white/70'}`}
          style={{
            ...style,
            // Over a corrected line the page colour is already painted, so the edit looks in place.
            background: object.cover ? object.cover.color : undefined,
            width: (measured.w + object.size * 1.2) * z,
            height: measured.h * z + 2,
          }}
        />
      ) : (
        <div
          data-object={object.id}
          {...drag}
          onDoubleClick={(event) => {
            event.stopPropagation();
            dispatch({ type: 'checkpoint' });
            setEditingId(object.id);
          }}
          className={`absolute z-10 cursor-move select-none whitespace-pre ${selected ? selectedRing : 'hover:outline hover:outline-1 hover:outline-blue-300'}`}
          style={style}
          title="Drag to move · double-click to edit"
        >
          {object.text || <span className="text-slate-400">Type here</span>}
        </div>
      )}
    </>
  );
}

function RectView({ object, rotation }: { object: RectObject; rotation: Rotation }) {
  const { zoom: z, selectedId } = useEditor();
  const drag = useDrag(object, rotation);
  const selected = selectedId === object.id;
  return (
    <div
      data-object={object.id}
      {...drag}
      className={`absolute z-10 cursor-move ${selected ? selectedRing : ''}`}
      style={{
        left: object.x * z,
        top: object.y * z,
        width: object.w * z,
        height: object.h * z,
        background: object.fill ?? 'transparent',
        opacity: object.kind === 'highlight' ? 1 : object.opacity,
        mixBlendMode: object.kind === 'highlight' ? 'multiply' : undefined,
        border: object.stroke ? `${Math.max(1, object.strokeWidth * z)}px solid ${object.stroke}` : undefined,
      }}
    >
      {selected && <ResizeHandle {...drag.resizeHandlers} />}
    </div>
  );
}

function ImageView({ object, rotation }: { object: ImageObject; rotation: Rotation }) {
  const { zoom: z, selectedId, assetUrl } = useEditor();
  const drag = useDrag(object, rotation);
  const selected = selectedId === object.id;
  const src = assetUrl(object.assetId);
  return (
    <div
      data-object={object.id}
      {...drag}
      className={`absolute z-10 cursor-move ${selected ? selectedRing : ''}`}
      style={{ left: object.x * z, top: object.y * z, width: object.w * z, height: object.h * z }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL */}
      {src && <img src={src} alt="" draggable={false} className="pointer-events-none h-full w-full select-none" />}
      {selected && <ResizeHandle {...drag.resizeHandlers} />}
    </div>
  );
}

function InkView({ object, rotation, interactive }: { object: InkObject; rotation: Rotation; interactive: boolean }) {
  const { zoom: z, selectedId } = useEditor();
  const drag = useDrag(object, rotation);
  const selected = selectedId === object.id;
  const points = object.points.map(([x, y]) => `${x * z},${y * z}`).join(' ');
  return (
    <g data-object={object.id} {...(interactive ? drag : {})} className={interactive ? 'cursor-move' : undefined}>
      {/* Wide invisible stroke makes thin lines easy to grab. */}
      <polyline points={points} fill="none" stroke="transparent" strokeWidth={Math.max(12, object.width * z + 8)} pointerEvents={interactive ? 'stroke' : 'none'} />
      <polyline
        points={points}
        fill="none"
        stroke={object.color}
        strokeWidth={object.width * z}
        strokeLinecap="round"
        strokeLinejoin="round"
        pointerEvents="none"
      />
      {selected && (
        <polyline points={points} fill="none" stroke="#3b82f6" strokeWidth={1} strokeDasharray="4 3" pointerEvents="none" />
      )}
    </g>
  );
}

/** Everything the user has added to one page. */
export function ObjectLayer({
  pageId,
  rotation,
  width,
  height,
  interactive,
}: {
  pageId: string;
  rotation: Rotation;
  width: number;
  height: number;
  interactive: boolean;
}) {
  const { doc } = useEditor();
  const objects = doc.objects.filter((o) => o.pageId === pageId);
  const inks = objects.filter((o): o is InkObject => o.type === 'ink');

  return (
    <div className={`absolute inset-0 ${interactive ? '' : 'pointer-events-none'}`}>
      {objects.map((object) => {
        if (object.type === 'text') return <TextView key={object.id} object={object} rotation={rotation} />;
        if (object.type === 'rect') return <RectView key={object.id} object={object} rotation={rotation} />;
        if (object.type === 'image') return <ImageView key={object.id} object={object} rotation={rotation} />;
        return null;
      })}
      {inks.length > 0 && (
        <svg className="pointer-events-none absolute inset-0 z-10 overflow-visible" width={width} height={height}>
          {inks.map((ink) => (
            <InkView key={ink.id} object={ink} rotation={rotation} interactive={interactive} />
          ))}
        </svg>
      )}
    </div>
  );
}
