'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { CircleCheck, LockKeyhole } from 'lucide-react';
import { ErrorBanner } from '@/components/tool/ToolStatus';
import { useDownload } from '@/components/tool/DownloadProvider';
import { clamp } from '../logic/geometry';
import { imageFileToAsset } from '../logic/image-asset';
import type { OpenedPdf } from '../logic/pdfjs';
import { buildEditedPdf, type UnicodeFontFile } from '../logic/save';
import { editorReducer, initialHistory, isDirty } from '../model/reducer';
import type { EditorDoc, ImageAsset, Tool } from '../model/types';
import { DEFAULT_STYLE, EditorContext, type EditorApi, type StyleDefaults } from './EditorContext';
import { PageView } from './PageView';
import { PropertiesBar } from './PropertiesBar';
import { SignatureDialog } from './SignatureDialog';
import { Thumbnails } from './Thumbnails';
import { Toolbar } from './Toolbar';


export type StartTool = 'sign' | 'fill' | 'edit' | null;

const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];

async function fetchFont(file: UnicodeFontFile) {
  const response = await fetch(`/fonts/${file}`);
  if (!response.ok) throw new Error('Could not load the font for special characters. Check your connection and try again.');
  return new Uint8Array(await response.arrayBuffer());
}

function initialDoc(opened: OpenedPdf): EditorDoc {
  return {
    pages: opened.pages.map((page) => ({
      id: `p${page.index}`,
      source: page.index,
      rotation: 0,
      width: page.width,
      height: page.height,
    })),
    objects: [],
    fields: {},
  };
}

export function Workspace({
  opened,
  bytes,
  password,
  fileName,
  startTool,
  onOpenAnother,
}: {
  opened: OpenedPdf;
  bytes: Uint8Array;
  password?: string;
  fileName: string;
  startTool: StartTool;
  onOpenAnother: () => void;
}) {
  const [history, dispatch] = useReducer(editorReducer, opened, (o) => initialHistory(initialDoc(o)));
  const doc = history.present;
  const [tool, setToolState] = useState<Tool>(startTool === 'fill' ? 'text' : startTool === 'edit' ? 'edit-text' : 'select');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingState] = useState<string | null>(null);
  const caret = useRef<number | null>(null);
  const setEditingId = useCallback((id: string | null, at?: number) => {
    caret.current = id && at !== undefined ? at : null;
    setEditingState(id);
  }, []);
  const takeCaret = useCallback(() => {
    const at = caret.current;
    caret.current = null;
    return at;
  }, []);
  const [style, setStyleState] = useState<StyleDefaults>(DEFAULT_STYLE);
  const [zoom, setZoom] = useState<number | null>(null);
  const [current, setCurrent] = useState(0);
  const [signOpen, setSignOpen] = useState(startTool === 'sign');
  const [saving, setSaving] = useState(false);
  const [flatten, setFlatten] = useState(false);
  const [hasForm, setHasForm] = useState(opened.hasForm);
  const reportForm = useCallback(() => setHasForm(true), []);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [assetVersion, setAssetVersion] = useState(0);
  const assets = useRef(new Map<string, ImageAsset>());
  const assetUrls = useRef(new Map<string, string>());
  const idCounter = useRef(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const { download: offerDownload } = useDownload();

  const fitZoom = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return 1;
    const widest = Math.max(...doc.pages.map((p) => (p.rotation % 180 ? p.height : p.width)));
    return clamp((el.clientWidth - 40) / widest, 0.3, 1.5);
  }, [doc.pages]);

  // Measure once the scroll area exists: start at "fit width".
  const attachScroll = useCallback(
    (node: HTMLDivElement | null) => {
      scrollRef.current = node;
      if (node && zoom === null) {
        const widest = Math.max(...opened.pages.map((p) => p.width));
        setZoom(clamp((node.clientWidth - 40) / widest, 0.3, 1.5));
      }
    },
    [zoom, opened.pages],
  );

  useEffect(() => {
    const urls = assetUrls.current;
    return () => {
      for (const url of urls.values()) URL.revokeObjectURL(url);
    };
  }, []);

  // Warn before leaving with edits that haven't been downloaded.
  const dirty = isDirty(history);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    // In-app links (sidebar, search) navigate without unloading the page.
    const guardLinks = (event: MouseEvent) => {
      const link = (event.target as HTMLElement | null)?.closest('a[href]');
      if (!link || link.hasAttribute('download') || link.getAttribute('target') === '_blank') return;
      if (!window.confirm('Leave the editor? Changes you haven’t downloaded will be lost.')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', guardLinks, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', guardLinks, true);
    };
  }, [dirty]);

  const newId = useCallback((prefix = 'o') => {
    idCounter.current += 1;
    return `${prefix}-${Date.now().toString(36)}-${idCounter.current}`;
  }, []);

  const setTool = useCallback((next: Tool) => {
    setToolState(next);
    setEditingId(null);
    if (next !== 'select') setSelectedId(null);
  }, [setEditingId]);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    setEditingState((editing) => (editing && editing !== id ? null : editing));
  }, []);

  const setStyle = useCallback((patch: Partial<StyleDefaults>) => setStyleState((s) => ({ ...s, ...patch })), []);

  const addAsset = useCallback((asset: ImageAsset) => {
    const id = `asset-${assets.current.size + 1}-${Date.now().toString(36)}`;
    assets.current.set(id, asset);
    const mime = asset.kind === 'png' ? 'image/png' : 'image/jpeg';
    assetUrls.current.set(id, URL.createObjectURL(new Blob([asset.bytes as BlobPart], { type: mime })));
    setAssetVersion((v) => v + 1);
    return id;
  }, []);

  /** Drops a picture in the middle of the page currently in view, selected. */
  const placeImage = useCallback(
    async (blob: Blob, kind: 'signature' | 'image') => {
      const asset = await imageFileToAsset(blob);
      const assetId = addAsset(asset);
      const page = doc.pages[Math.min(current, doc.pages.length - 1)];
      const maxW = kind === 'signature' ? Math.min(170, page.width * 0.35) : Math.min(260, page.width * 0.5);
      const w = Math.min(maxW, asset.width);
      const h = w * (asset.height / asset.width);
      const id = newId(kind);
      dispatch({
        type: 'object/add',
        object: { id, pageId: page.id, type: 'image', x: (page.width - w) / 2, y: (page.height - h) / 2, w, h, assetId },
      });
      setToolState('select');
      setSelectedId(id);
      setNotice(kind === 'signature' ? 'Signature added — drag it into place, use the corner to resize.' : 'Picture added — drag it into place.');
    },
    [addAsset, current, doc.pages, newId],
  );

  const scrollToPage = useCallback((index: number) => {
    const el = scrollRef.current?.querySelector<HTMLElement>(`[data-page-index="${index}"]`);
    el?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, []);

  // Track which page is in view (for thumbnails and where to drop pictures).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const probe = el.getBoundingClientRect().top + el.clientHeight / 3;
        const pages = el.querySelectorAll<HTMLElement>('[data-page-index]');
        let index = 0;
        pages.forEach((page, i) => {
          if (page.getBoundingClientRect().top <= probe) index = i;
        });
        setCurrent(index);
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [zoom]);

  const download = useCallback(async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const name = `${fileName.replace(/\.pdf$/i, '') || 'document'}-edited.pdf`;
      await offerDownload({
        tool: 'pdf-editor',
        onDownload: () => dispatch({ type: 'mark-saved' }),
        prepare: async () => {
          const out = await buildEditedPdf({
            bytes,
            password,
            doc,
            assets: assets.current,
            loadFont: fetchFont,
            flattenForms: flatten,
          });
          return { blob: new Blob([out as BlobPart], { type: 'application/pdf' }), name };
        },
      });
      setNotice(`${name} is ready to download`);
    } catch (err) {
      console.error('pdf-editor save failed', err);
      setError(
        err instanceof Error && err.message.startsWith('Could not load the font')
          ? err.message
          : 'Saving failed. This PDF may use a structure the editor can’t rewrite — try removing the last change, or report the file to us.',
      );
    } finally {
      setSaving(false);
    }
  }, [bytes, password, doc, flatten, fileName, offerDownload]);

  // Keyboard shortcuts. Typing in a field only ever gets Escape.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (document.querySelector('dialog[open]')) return;
      const target = event.target as HTMLElement | null;
      const typing = !!target?.closest('input, textarea, select, [contenteditable="true"]');
      const mod = event.ctrlKey || event.metaKey;
      if (typing) return;
      if (document.querySelector('dialog[open]')) return;

      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        dispatch({ type: event.shiftKey ? 'redo' : 'undo' });
        return;
      }
      if (mod && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        dispatch({ type: 'redo' });
        return;
      }
      if (mod && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void download();
        return;
      }
      if (mod) return;

      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId) {
        event.preventDefault();
        dispatch({ type: 'object/remove', id: selectedId });
        setSelectedId(null);
        return;
      }
      if (event.key === 'Escape') {
        if (selectedId) setSelectedId(null);
        else setTool('select');
        return;
      }
      if (event.key === 'Enter' && selectedId) {
        const object = doc.objects.find((o) => o.id === selectedId);
        if (object?.type === 'text') {
          event.preventDefault();
          dispatch({ type: 'checkpoint' });
          setEditingId(selectedId);
        }
        return;
      }
      const arrows: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      if (arrows[event.key] && selectedId) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const [dx, dy] = arrows[event.key];
        const object = doc.objects.find((o) => o.id === selectedId);
        if (!object) return;
        if (object.type === 'ink') {
          dispatch({
            type: 'object/update',
            id: object.id,
            patch: { points: object.points.map(([x, y]) => [x + dx * step, y + dy * step] as [number, number]) },
          });
        } else {
          dispatch({ type: 'object/update', id: object.id, patch: { x: object.x + dx * step, y: object.y + dy * step } });
        }
        return;
      }
      const keys: Record<string, Tool> = { v: 'select', e: 'edit-text', t: 'text', d: 'draw', h: 'highlight', w: 'whiteout' };
      const next = keys[event.key.toLowerCase()];
      if (next) setTool(next);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, doc.objects, setTool, setEditingId, download]);

  const effectiveZoom = zoom ?? 1;
  const api = useMemo<EditorApi>(
    () => ({
      history,
      doc,
      dispatch,
      opened,
      tool,
      setTool,
      selectedId,
      select,
      editingId,
      setEditingId,
      takeCaret,
      zoom: effectiveZoom,
      style,
      setStyle,
      assets: assets.current,
      assetUrl: (id: string) => assetUrls.current.get(id),
      newId,
      reportForm,
    }),
    // assetVersion re-creates the API so new pictures render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history, doc, opened, tool, setTool, selectedId, select, editingId, setEditingId, takeCaret, effectiveZoom, style, setStyle, newId, reportForm, assetVersion],
  );

  function stepZoom(direction: 1 | -1) {
    const now = effectiveZoom;
    const next =
      direction > 0 ? ZOOM_STEPS.find((s) => s > now + 0.001) ?? ZOOM_STEPS.at(-1)! : [...ZOOM_STEPS].reverse().find((s) => s < now - 0.001) ?? ZOOM_STEPS[0];
    setZoom(next);
  }

  return (
    <EditorContext.Provider value={api}>
      <div className="flex h-[calc(100dvh-var(--topbar-h)-4rem-env(safe-area-inset-bottom))] flex-col bg-slate-100 md:h-[calc(100dvh-var(--topbar-h))]">
        <Toolbar
          onSign={() => setSignOpen(true)}
          onImage={() => imageInput.current?.click()}
          onDownload={() => void download()}
          onOpenAnother={() => {
            if (!dirty || window.confirm('Open another PDF? Changes you haven’t downloaded will be lost.')) onOpenAnother();
          }}
          saving={saving}
          zoomIn={() => stepZoom(1)}
          zoomOut={() => stepZoom(-1)}
          zoomFit={() => setZoom(fitZoom())}
          currentPage={current}
        />
        <PropertiesBar />
        <input
          ref={imageInput}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Insert image"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) placeImage(file, 'image').catch((err) => setError(err instanceof Error ? err.message : 'Could not add that picture.'));
          }}
        />

        <div className="flex min-h-0 flex-1">
          <Thumbnails current={current} onPick={scrollToPage} />
          <div ref={attachScroll} className="relative min-w-0 flex-1 overflow-auto px-3 py-4 sm:px-5" data-editor-scroll>
            {error && (
              <div className="sticky top-0 z-50 mx-auto mb-3 max-w-xl">
                <ErrorBanner message={error} onDismiss={() => setError('')} />
              </div>
            )}
            {zoom !== null &&
              doc.pages.map((entry, index) => (
                <PageView key={entry.id} entry={entry} index={index} total={doc.pages.length} scrollRoot={scrollRef} />
              ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <LockKeyhole className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
            Your PDF never leaves this device.
          </span>
          {hasForm && (
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={flatten} onChange={(event) => setFlatten(event.target.checked)} className="accent-blue-600" />
              Lock form fields when downloading
            </label>
          )}
          <span className="ml-auto truncate" role="status" aria-live="polite">
            {notice && (
              <span className="flex items-center gap-1.5 text-emerald-700">
                <CircleCheck className="h-3.5 w-3.5" aria-hidden />
                {notice}
              </span>
            )}
          </span>
        </div>
      </div>

      <SignatureDialog
        open={signOpen}
        onClose={() => setSignOpen(false)}
        onUse={(blob) => placeImage(blob, 'signature')}
      />
    </EditorContext.Provider>
  );
}
