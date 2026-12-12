'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { FileDropZone } from '@/components/tool/FileDropZone';
import { ResultCard } from '@/components/tool/ResultCard';
import { ErrorBanner, LoadingBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { canvasToBlob } from '@/lib/canvas/encode';
import { formatBytes } from '@/lib/format';
import { useDownloadResult } from '@/lib/hooks/use-download-result';
import { useReviewPrompt } from '@/lib/hooks/use-review-prompt';
import type { EnhanceMode, Point } from '../logic/pipeline';

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SOURCE_EDGE = 2200;
const HANDLE_HIT_RADIUS = 28;
const HANDLE_COLOUR = 'rgba(37, 99, 235, 0.95)';

const MODES: { value: EnhanceMode; label: string; title: string }[] = [
  { value: 'scan', label: 'Scan (B&W)', title: 'Crisp black-and-white — best for text documents' },
  { value: 'grayscale', label: 'Grayscale', title: 'Softer look for photos on documents' },
  { value: 'color', label: 'Color', title: 'Keep original colors, straightened' },
];

interface ScannedPage {
  id: number;
  blob: Blob;
  previewUrl: string;
}

let nextPageId = 1;

export function DocumentScanner() {
  const [source, setSource] = useState<{ data: ImageData; width: number; height: number } | null>(null);
  const [corners, setCorners] = useState<Point[]>([]);
  const [mode, setMode] = useState<EnhanceMode>('scan');
  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [processing, setProcessing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragIndex = useRef<number>(-1);
  const { result, setResultFromBlob, clear: clearResult } = useDownloadResult();
  const { promptReview, reviewModal } = useReviewPrompt();

  // Draw the source image with the corner overlay.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(source.data, 0, 0);
    if (corners.length !== 4) return;

    ctx.strokeStyle = HANDLE_COLOUR;
    ctx.lineWidth = Math.max(2, source.width / 300);
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i <= 4; i++) ctx.lineTo(corners[i % 4].x, corners[i % 4].y);
    ctx.stroke();
    for (const corner of corners) {
      ctx.fillStyle = HANDLE_COLOUR;
      ctx.beginPath();
      ctx.arc(corner.x, corner.y, Math.max(8, source.width / 80), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(corner.x, corner.y, Math.max(3, source.width / 220), 0, Math.PI * 2);
      ctx.fill();
    }
  }, [source, corners]);

  const pagesRef = useRef(pages);
  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);
  useEffect(() => () => pagesRef.current.forEach((page) => URL.revokeObjectURL(page.previewUrl)), []);

  async function handleFile(picked: File) {
    setError('');
    try {
      const bitmap = await createImageBitmap(picked);
      const scale = Math.min(1, MAX_SOURCE_EDGE / Math.max(bitmap.width, bitmap.height));
      const width = Math.round(bitmap.width * scale);
      const height = Math.round(bitmap.height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      setSource({ data: ctx.getImageData(0, 0, width, height), width, height });
      // Default corners: 5% inset — always draggable, never a gate.
      const inset = 0.05;
      setCorners([
        { x: width * inset, y: height * inset },
        { x: width * (1 - inset), y: height * inset },
        { x: width * (1 - inset), y: height * (1 - inset) },
        { x: width * inset, y: height * (1 - inset) },
      ]);
    } catch {
      setError('Could not read this image.');
    }
  }

  function canvasPoint(event: React.PointerEvent<HTMLCanvasElement>): Point {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!source) return;
    const point = canvasPoint(event);
    const scaledHit = (HANDLE_HIT_RADIUS / 600) * source.width;
    let best = -1;
    let bestDist = Infinity;
    corners.forEach((corner, index) => {
      const dist = Math.hypot(corner.x - point.x, corner.y - point.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = index;
      }
    });
    if (bestDist <= Math.max(scaledHit, 40)) {
      dragIndex.current = best;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (dragIndex.current < 0 || !source) return;
    const point = canvasPoint(event);
    setCorners((prev) =>
      prev.map((corner, index) =>
        index === dragIndex.current
          ? { x: Math.min(source.width, Math.max(0, point.x)), y: Math.min(source.height, Math.max(0, point.y)) }
          : corner,
      ),
    );
  }

  function onPointerUp() {
    dragIndex.current = -1;
  }

  async function capturePage() {
    if (!source || corners.length !== 4) return;
    setProcessing(true);
    setError('');
    clearResult();
    try {
      // Yield a frame so the busy state paints before the heavy loop.
      await new Promise((resolve) => setTimeout(resolve, 30));
      const { scanPage } = await import('../logic/pipeline');
      const output = scanPage(source.data, corners, mode);
      const canvas = document.createElement('canvas');
      canvas.width = output.width;
      canvas.height = output.height;
      canvas.getContext('2d')!.putImageData(output, 0, 0);
      // Keep whichever encoding is smaller — bilevel scans usually win as PNG.
      const jpeg = await canvasToBlob(canvas, 'image/jpeg', 0.8);
      const png = await canvasToBlob(canvas, 'image/png');
      const blob = mode === 'scan' && png.size < jpeg.size ? png : jpeg;
      setPages((prev) => [...prev, { id: nextPageId++, blob, previewUrl: URL.createObjectURL(blob) }]);
      setSource(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scanning failed.');
    } finally {
      setProcessing(false);
    }
  }

  function removePage(id: number) {
    setPages((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
    clearResult();
  }

  async function exportPdf() {
    if (pages.length === 0) return;
    setExporting(true);
    setError('');
    try {
      const { imagesToPdf } = await import('../logic/pipeline');
      const bytes = await imagesToPdf(pages.map((p) => p.blob));
      setResultFromBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), 'scanned-document.pdf');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF export failed.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      {!source && (
        <FileDropZone
          accept="image/*"
          allowedTypes={IMAGE_TYPES}
          kindLabel="a JPG, PNG or WebP photo"
          capture="environment"
          title={pages.length ? 'Add the next page' : 'Photograph or upload a document'}
          hint="On a phone this opens your camera — processed entirely on your device"
          icon={<Camera strokeWidth={1.5} />}
          onFiles={(picked) => handleFile(picked[0])}
          onError={setError}
        />
      )}

      {source && (
        <Card as="div" className="p-4">
          <canvas
            ref={canvasRef}
            width={source.width}
            height={source.height}
            className="w-full touch-none rounded-xl"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            aria-label="Document photo — drag the corner handles to the page edges"
          />
          <p className="mt-2 text-xs text-slate-500">Drag the four handles to the corners of the document.</p>
          <OptionGroup label="Scan style" value={mode} onChange={setMode} columns="grid-cols-3" options={MODES} className="mt-3" />
          <div className="mt-3 flex gap-2">
            <Button variant="secondary" onClick={() => setSource(null)}>
              Cancel
            </Button>
            <Button className="flex-1" onClick={capturePage} loading={processing} loadingText="Straightening & cleaning...">
              Scan this page
            </Button>
          </div>
        </Card>
      )}

      {pages.length > 0 && (
        <Card title={`Scanned pages (${pages.length})`} className="p-4">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {pages.map((page, index) => (
              <div key={page.id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={page.previewUrl} alt={`Scanned page ${index + 1}`} className="w-full rounded-lg border border-slate-200 object-cover" />
                <span className="absolute left-1.5 top-1.5 rounded bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-bold text-white">{index + 1}</span>
                <button
                  type="button"
                  onClick={() => removePage(page.id)}
                  aria-label={`Remove page ${index + 1}`}
                  className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-slate-500 shadow hover:text-red-500"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {result && (
        <ResultCard title="Scanned PDF ready." download={result} onDownload={() => promptReview('document-scanner')}>
          <p>
            {pages.length} page{pages.length === 1 ? '' : 's'}
            {result.sizeBytes ? ` — ${formatBytes(result.sizeBytes)}` : ''}.
          </p>
        </ResultCard>
      )}

      {exporting && <LoadingBanner messages={['Assembling your PDF...']} />}

      {pages.length > 0 && !source && (
        <Button size="lg" block onClick={exportPdf} loading={exporting} loadingText="Exporting...">
          {`Make ${pages.length}-page PDF`}
        </Button>
      )}
      {reviewModal}
    </div>
  );
}
