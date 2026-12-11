import { describe, expect, it } from 'vitest';
import { canRedo, canUndo, editorReducer, HISTORY_LIMIT, initialHistory, isDirty } from './reducer';
import type { EditorDoc, TextObject } from './types';

const base: EditorDoc = {
  pages: [
    { id: 'a', source: 0, rotation: 0, width: 595, height: 842 },
    { id: 'b', source: 1, rotation: 0, width: 842, height: 595 },
  ],
  objects: [],
  fields: {},
};

const text = (id: string, pageId = 'a'): TextObject => ({
  id,
  pageId,
  type: 'text',
  x: 10,
  y: 10,
  text: 'hi',
  size: 12,
  font: 'sans',
  bold: false,
  italic: false,
  color: '#000000',
});

describe('editorReducer', () => {
  it('adds objects and undoes / redoes them', () => {
    let s = initialHistory(base);
    s = editorReducer(s, { type: 'object/add', object: text('t1') });
    expect(s.present.objects).toHaveLength(1);
    expect(canUndo(s)).toBe(true);
    s = editorReducer(s, { type: 'undo' });
    expect(s.present.objects).toHaveLength(0);
    expect(canRedo(s)).toBe(true);
    s = editorReducer(s, { type: 'redo' });
    expect(s.present.objects).toHaveLength(1);
  });

  it('collapses a drag into one undo step via checkpoint + unrecorded updates', () => {
    let s = editorReducer(initialHistory(base), { type: 'object/add', object: text('t1') });
    s = editorReducer(s, { type: 'checkpoint' });
    for (let x = 11; x <= 50; x += 1) {
      s = editorReducer(s, { type: 'object/update', id: 't1', patch: { x }, record: false });
    }
    expect((s.present.objects[0] as TextObject).x).toBe(50);
    s = editorReducer(s, { type: 'undo' });
    expect((s.present.objects[0] as TextObject).x).toBe(10);
  });

  it('clears the redo stack after a new change', () => {
    let s = editorReducer(initialHistory(base), { type: 'object/add', object: text('t1') });
    s = editorReducer(s, { type: 'undo' });
    s = editorReducer(s, { type: 'object/add', object: text('t2') });
    expect(canRedo(s)).toBe(false);
  });

  it('caps history length', () => {
    let s = initialHistory(base);
    for (let i = 0; i < HISTORY_LIMIT + 20; i += 1) {
      s = editorReducer(s, { type: 'object/add', object: text(`t${i}`) });
    }
    expect(s.past.length).toBe(HISTORY_LIMIT);
  });

  it('ignores no-op updates without adding history', () => {
    const s = initialHistory(base);
    expect(editorReducer(s, { type: 'object/update', id: 'missing', patch: { x: 1 } })).toBe(s);
    expect(editorReducer(s, { type: 'object/remove', id: 'missing' })).toBe(s);
    expect(editorReducer(s, { type: 'undo' })).toBe(s);
  });

  it('rotates pages both ways and wraps around', () => {
    let s = initialHistory(base);
    s = editorReducer(s, { type: 'page/rotate', pageId: 'a', delta: -90 });
    expect(s.present.pages[0].rotation).toBe(270);
    s = editorReducer(s, { type: 'page/rotate', pageId: 'a', delta: 90 });
    s = editorReducer(s, { type: 'page/rotate', pageId: 'a', delta: 90 });
    expect(s.present.pages[0].rotation).toBe(90);
  });

  it('deletes a page together with its objects, but never the last page', () => {
    let s = editorReducer(initialHistory(base), { type: 'object/add', object: text('t1', 'a') });
    s = editorReducer(s, { type: 'object/add', object: text('t2', 'b') });
    s = editorReducer(s, { type: 'page/remove', pageId: 'a' });
    expect(s.present.pages.map((p) => p.id)).toEqual(['b']);
    expect(s.present.objects.map((o) => o.id)).toEqual(['t2']);
    const again = editorReducer(s, { type: 'page/remove', pageId: 'b' });
    expect(again).toBe(s);
  });

  it('moves pages within bounds', () => {
    let s = editorReducer(initialHistory(base), { type: 'page/move', pageId: 'a', to: 5 });
    expect(s.present.pages.map((p) => p.id)).toEqual(['b', 'a']);
    s = editorReducer(s, { type: 'page/move', pageId: 'a', to: -3 });
    expect(s.present.pages.map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('inserts a blank page sized like the displayed page before it', () => {
    let s = editorReducer(initialHistory(base), { type: 'page/rotate', pageId: 'b', delta: 90 });
    s = editorReducer(s, { type: 'page/insert-blank', afterPageId: 'b', id: 'blank' });
    const blank = s.present.pages[2];
    expect(blank).toMatchObject({ id: 'blank', source: null, rotation: 0, width: 595, height: 842 });
  });

  it('duplicates a page with copies of its objects', () => {
    let s = editorReducer(initialHistory(base), { type: 'object/add', object: text('t1', 'a') });
    s = editorReducer(s, { type: 'page/duplicate', pageId: 'a', id: 'a2', idFor: (id) => `${id}-copy` });
    expect(s.present.pages.map((p) => p.id)).toEqual(['a', 'a2', 'b']);
    expect(s.present.objects.map((o) => [o.id, o.pageId])).toEqual([
      ['t1', 'a'],
      ['t1-copy', 'a2'],
    ]);
  });

  it('records form values and tracks unsaved changes', () => {
    let s = initialHistory(base);
    expect(isDirty(s)).toBe(false);
    s = editorReducer(s, { type: 'field/set', name: 'name', value: 'Ada' });
    expect(s.present.fields).toEqual({ name: 'Ada' });
    expect(isDirty(s)).toBe(true);
    s = editorReducer(s, { type: 'mark-saved' });
    expect(isDirty(s)).toBe(false);
    expect(editorReducer(s, { type: 'field/set', name: 'name', value: 'Ada' })).toBe(s);
  });
});
