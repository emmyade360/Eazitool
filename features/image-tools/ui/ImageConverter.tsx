'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { ErrorBanner } from '@/components/tool-ui/ToolStatus';
import { Spinner } from '@/components/ui/Spinner';
import { useDownloadResult } from '@/lib/hooks/use-download-result';
import { useReviewPrompt } from '@/lib/hooks/use-review-prompt';
import {
  CONVERT_TARGETS,
  SOURCE_LABEL,
  baseName,
  defaultTargetFor,
  detectImageFormat,
  isConvertTarget,
  targetMatchesSource,
  type ConvertTarget,
} from '../formats';
import { ImageDrop, OptionGroup, PreviewPanel, QualitySlider, Section, postForImage, usePickedImage, type ImageResult } from './parts';

const ReviewModal = dynamic(() => import('@/components/ReviewModal'), { ssr: false });

const EXTENSION: Record<ConvertTarget, string> = {
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
  avif: 'avif',
  gif: 'gif',
  tiff: 'tiff',
  heif: 'heif',
};

/**
 * One converter for every pair: pick any image, choose what it should become.
 * `?to=` preselects the target, so old "PNG to JPG"-style links still work.
 */
export function ImageConverter() {
  const params = useSearchParams();
  const requested = params.get('to');
  const [target, setTarget] = useState<ConvertTarget>(isConvertTarget(requested) ? requested : 'jpeg');
  const [targetChosen, setTargetChosen] = useState(isConvertTarget(requested));
  const [quality, setQuality] = useState(85);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImageResult | null>(null);
  const download = useDownloadResult();
  const { promptReview, reviewModalProps } = useReviewPrompt();
  const { picked, pick, clear } = usePickedImage();

  const targetDef = CONVERT_TARGETS.find((t) => t.id === target)!;
  const sameFormat = targetMatchesSource(target, picked?.format ?? null);

  function onPick(file: File) {
    pick(file);
    setResult(null);
    download.clear();
    // Suggest the usual target (HEIC → JPG, JPG → PNG) unless the user picked one.
    if (!targetChosen) setTarget(defaultTargetFor(detectImageFormat(file)));
  }

  function chooseTarget(next: ConvertTarget) {
    setTarget(next);
    setTargetChosen(true);
    setResult(null);
    download.clear();
  }

  async function convert() {
    if (!picked || sameFormat) return;
    setBusy(true);
    setError('');
    setResult(null);
    download.clear();
    try {
      const form = new FormData();
      form.append('file', picked.file);
      form.append('to', target);
      form.append('quality', String(quality));
      const out = await postForImage('/api/convert/image', form, `${baseName(picked.file.name)}.${EXTENSION[target]}`);
      download.setResultFromBlob(out.blob, out.name);
      setResult({ ...out, width: out.width ?? picked.width, height: out.height ?? picked.height });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="space-y-4">
          <ImageDrop picked={picked} onPick={onPick} onError={setError} />

          <Section
            title="Convert to"
            aside={
              picked?.format ? (
                <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  {SOURCE_LABEL[picked.format]} <ArrowRight className="h-3.5 w-3.5" aria-hidden /> {targetDef.label}
                </span>
              ) : undefined
            }
          >
            <OptionGroup
              label="Convert to"
              value={target}
              onChange={chooseTarget}
              columns="grid-cols-4 sm:grid-cols-7"
              options={CONVERT_TARGETS.map((t) => {
                const current = targetMatchesSource(t.id, picked?.format ?? null);
                return {
                  value: t.id,
                  label: t.label,
                  disabled: current,
                  title: current ? `Your image is already ${t.label}` : t.description,
                };
              })}
            />
            <p className="mt-3 text-sm text-slate-500">
              {sameFormat ? `Your image is already ${targetDef.label}. Pick another format.` : targetDef.description}
            </p>
          </Section>

          {targetDef.lossy && <QualitySlider value={quality} onChange={setQuality} />}

          <ErrorBanner message={error} onDismiss={() => setError('')} />

          <button
            type="button"
            onClick={convert}
            disabled={!picked || busy || sameFormat}
            aria-busy={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && <Spinner className="h-4 w-4" />}
            {busy ? 'Converting…' : `Convert to ${targetDef.label}`}
          </button>
        </div>

        <PreviewPanel
          picked={picked}
          result={result}
          resultUrl={download.result?.url ?? null}
          onDownload={() => promptReview(`image-converter-${target}`)}
          downloadLabel={`Download ${targetDef.label}`}
          onReset={() => {
            clear();
            setResult(null);
            download.clear();
          }}
        />
      </div>
      <ReviewModal {...reviewModalProps} />
    </>
  );
}
