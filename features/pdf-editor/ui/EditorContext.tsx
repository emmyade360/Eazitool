'use client';

import { createContext, useContext, type Dispatch } from 'react';
import type { EditorAction, HistoryState } from '../model/reducer';
import type { EditorDoc, FontFamily, ImageAsset, Tool } from '../model/types';
import type { OpenedPdf } from '../logic/pdfjs';

export interface StyleDefaults {
  color: string;
  size: number;
  font: FontFamily;
  bold: boolean;
  italic: boolean;
  highlight: string;
  inkWidth: number;
  shapeColor: string;
}

export const DEFAULT_STYLE: StyleDefaults = {
  color: '#111827',
  size: 14,
  font: 'sans',
  bold: false,
  italic: false,
  highlight: '#fde047',
  inkWidth: 2.5,
  shapeColor: '#dc2626',
};

export interface EditorApi {
  history: HistoryState;
  doc: EditorDoc;
  dispatch: Dispatch<EditorAction>;
  opened: OpenedPdf;
  tool: Tool;
  setTool: (tool: Tool) => void;
  selectedId: string | null;
  select: (id: string | null) => void;
  editingId: string | null;
  /** Starts editing a text box; `caret` puts the cursor at that character. */
  setEditingId: (id: string | null, caret?: number) => void;
  /** Read once by the text box that starts editing, then cleared. */
  takeCaret: () => number | null;
  zoom: number;
  style: StyleDefaults;
  setStyle: (patch: Partial<StyleDefaults>) => void;
  assets: ReadonlyMap<string, ImageAsset>;
  assetUrl: (id: string) => string | undefined;
  newId: (prefix?: string) => string;
  /** A page found fillable fields (enables the flatten option). */
  reportForm: () => void;
}

export const EditorContext = createContext<EditorApi | null>(null);

export function useEditor(): EditorApi {
  const api = useContext(EditorContext);
  if (!api) throw new Error('useEditor must be used inside the PDF editor.');
  return api;
}
