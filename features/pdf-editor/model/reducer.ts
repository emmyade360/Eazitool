import type { EditorDoc, EditorObject, FieldValue, PageEntry, Rotation } from './types';

export interface HistoryState {
  past: EditorDoc[];
  present: EditorDoc;
  future: EditorDoc[];
  /** Number of the version last downloaded, to warn about unsaved work. */
  savedRevision: number;
  revision: number;
}

export const HISTORY_LIMIT = 100;

/**
 * `record: false` changes the document without adding an undo step — used
 * for the stream of updates during a drag or while typing, after a single
 * `checkpoint` taken when the gesture started.
 */
export type EditorAction =
  | { type: 'load'; doc: EditorDoc }
  | { type: 'checkpoint' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'mark-saved' }
  | { type: 'object/add'; object: EditorObject }
  | { type: 'object/update'; id: string; patch: Partial<EditorObject>; record?: boolean }
  | { type: 'object/remove'; id: string; record?: boolean }
  | { type: 'field/set'; name: string; value: FieldValue; record?: boolean }
  | { type: 'page/rotate'; pageId: string; delta: 90 | -90 }
  | { type: 'page/remove'; pageId: string }
  | { type: 'page/move'; pageId: string; to: number }
  | { type: 'page/insert-blank'; afterPageId: string; id: string }
  | { type: 'page/duplicate'; pageId: string; id: string; idFor: (oldId: string) => string };

export function initialHistory(doc: EditorDoc): HistoryState {
  return { past: [], present: doc, future: [], savedRevision: 0, revision: 0 };
}

export const EMPTY_DOC: EditorDoc = { pages: [], objects: [], fields: {} };

function commit(state: HistoryState, next: EditorDoc, record = true): HistoryState {
  if (next === state.present) return state;
  if (!record) return { ...state, present: next, revision: state.revision + 1 };
  return {
    ...state,
    past: [...state.past, state.present].slice(-HISTORY_LIMIT),
    present: next,
    future: [],
    revision: state.revision + 1,
  };
}

function rotate(r: Rotation, delta: 90 | -90): Rotation {
  return ((((r + delta) % 360) + 360) % 360) as Rotation;
}

function updatePages(doc: EditorDoc, pages: PageEntry[]): EditorDoc {
  const alive = new Set(pages.map((p) => p.id));
  return { ...doc, pages, objects: doc.objects.filter((o) => alive.has(o.pageId)) };
}

export function editorReducer(state: HistoryState, action: EditorAction): HistoryState {
  const doc = state.present;
  switch (action.type) {
    case 'load':
      return initialHistory(action.doc);

    case 'checkpoint':
      return {
        ...state,
        past: [...state.past, doc].slice(-HISTORY_LIMIT),
        future: [],
      };

    case 'undo': {
      const previous = state.past.at(-1);
      if (!previous) return state;
      return {
        ...state,
        past: state.past.slice(0, -1),
        present: previous,
        future: [doc, ...state.future],
        revision: state.revision + 1,
      };
    }

    case 'redo': {
      const [next, ...rest] = state.future;
      if (!next) return state;
      return {
        ...state,
        past: [...state.past, doc],
        present: next,
        future: rest,
        revision: state.revision + 1,
      };
    }

    case 'mark-saved':
      return { ...state, savedRevision: state.revision };

    case 'object/add':
      return commit(state, { ...doc, objects: [...doc.objects, action.object] });

    case 'object/update': {
      let changed = false;
      const objects = doc.objects.map((object) => {
        if (object.id !== action.id) return object;
        changed = true;
        return { ...object, ...action.patch } as EditorObject;
      });
      return changed ? commit(state, { ...doc, objects }, action.record ?? true) : state;
    }

    case 'object/remove': {
      const objects = doc.objects.filter((o) => o.id !== action.id);
      return objects.length === doc.objects.length
        ? state
        : commit(state, { ...doc, objects }, action.record ?? true);
    }

    case 'field/set': {
      if (doc.fields[action.name] === action.value) return state;
      return commit(
        state,
        { ...doc, fields: { ...doc.fields, [action.name]: action.value } },
        action.record ?? true,
      );
    }

    case 'page/rotate':
      return commit(state, {
        ...doc,
        pages: doc.pages.map((p) =>
          p.id === action.pageId ? { ...p, rotation: rotate(p.rotation, action.delta) } : p,
        ),
      });

    case 'page/remove': {
      // A PDF needs at least one page.
      if (doc.pages.length <= 1) return state;
      const pages = doc.pages.filter((p) => p.id !== action.pageId);
      return pages.length === doc.pages.length ? state : commit(state, updatePages(doc, pages));
    }

    case 'page/move': {
      const from = doc.pages.findIndex((p) => p.id === action.pageId);
      const to = Math.max(0, Math.min(doc.pages.length - 1, action.to));
      if (from === -1 || from === to) return state;
      const pages = [...doc.pages];
      const [moved] = pages.splice(from, 1);
      pages.splice(to, 0, moved);
      return commit(state, { ...doc, pages });
    }

    case 'page/insert-blank': {
      const index = doc.pages.findIndex((p) => p.id === action.afterPageId);
      if (index === -1) return state;
      const like = doc.pages[index];
      // Blank pages take the size of the page they follow, as displayed.
      const width = like.rotation % 180 === 0 ? like.width : like.height;
      const height = like.rotation % 180 === 0 ? like.height : like.width;
      const blank: PageEntry = { id: action.id, source: null, rotation: 0, width, height };
      const pages = [...doc.pages];
      pages.splice(index + 1, 0, blank);
      return commit(state, { ...doc, pages });
    }

    case 'page/duplicate': {
      const index = doc.pages.findIndex((p) => p.id === action.pageId);
      if (index === -1) return state;
      const copy: PageEntry = { ...doc.pages[index], id: action.id };
      const pages = [...doc.pages];
      pages.splice(index + 1, 0, copy);
      const copiedObjects = doc.objects
        .filter((o) => o.pageId === action.pageId)
        .map((o) => ({ ...o, id: action.idFor(o.id), pageId: action.id }) as EditorObject);
      return commit(state, { ...doc, pages, objects: [...doc.objects, ...copiedObjects] });
    }
  }
}

export const canUndo = (state: HistoryState) => state.past.length > 0;
export const canRedo = (state: HistoryState) => state.future.length > 0;
export const isDirty = (state: HistoryState) => state.revision !== state.savedRevision;
