'use client';

import { useState, type ChangeEvent } from 'react';
import { ErrorBanner } from '@/components/tool/ToolStatus';
import { CV_TEMPLATE_META, getCVPhotoPlacementLabel, type CVTemplateId, type CVVariant } from '@/features/cv/shared/cv-document';
import { filenameFromDisposition } from '@/lib/download';
import { useDownload } from '@/components/tool/DownloadProvider';
import { responseError } from '@/lib/report-problem';
import { canGenerate, draftToMarkdown, initialDraft, type CvDraft } from '../logic/draft';
import { compressPassportPhoto } from '../logic/photo';
import { CvPdfPreview } from '@/features/cv/shared/CvPdfPreview';
import { DesignStep } from './DesignStep';
import { DetailsStep } from './DetailsStep';
import { PreviewStep, type ExportFormat } from './PreviewStep';
import { Steps } from './Steps';

const STEP_LABELS = ['Fill in your details', 'Choose a design', 'Preview and export'] as const;
const PHOTO_TYPES = ['image/jpeg', 'image/png'];
const MAX_PHOTO_BYTES = 6 * 1024 * 1024;

async function readError(response: Response, fallback: string): Promise<string> {
  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  return payload.error ?? fallback;
}

export function CvBuilder() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draft, setDraft] = useState<CvDraft>(initialDraft);
  const [photoEnabled, setPhotoEnabled] = useState(false);
  const [photo, setPhoto] = useState('');
  const [error, setError] = useState('');
  const [variants, setVariants] = useState<CVVariant[]>([]);
  const [selected, setSelected] = useState<CVVariant | null>(null);
  const [templateId, setTemplateId] = useState<CVTemplateId>('executive');
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [exporting, setExporting] = useState(false);
  const { download: offerDownload } = useDownload();

  const content = selected?.content ?? variants[0]?.content ?? '';
  const passportPhoto = photoEnabled ? photo || undefined : undefined;
  const update = (change: (d: CvDraft) => CvDraft) => setDraft(change);

  async function pickPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) return setError('Use a JPG or PNG passport photo.');
    if (file.size > MAX_PHOTO_BYTES) return setError('Use a passport photo smaller than 6 MB.');
    try {
      setError('');
      setPhoto(await compressPassportPhoto(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The passport photo could not be processed.');
    }
  }

  /** The CV is made from exactly what was typed (no AI), then the person picks a design. */
  function generate() {
    setError('');
    const cv: CVVariant = {
      style: 'classic',
      title: 'CV',
      badge: '',
      description: '',
      color: 'blue',
      content: draftToMarkdown(draft),
    };
    setVariants([cv]);
    setSelected(cv);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** Server export of the CV text in a standard template. */
  async function exportStandard(exportFormat: ExportFormat, templateForExport: CVTemplateId, fileBaseName: string) {
    const response = await fetch('/api/cv/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, templateId: templateForExport, format: exportFormat, passportPhoto, fileBaseName }),
    });
    if (!response.ok) throw responseError(response.status, await readError(response, 'Export failed'));
    return { blob: await response.blob(), name: filenameFromDisposition(response.headers.get('Content-Disposition'), `${fileBaseName}.${exportFormat}`) };
  }

  async function download() {
    setExporting(true);
    setError('');
    try {
      const name = draft.personal.name || 'CV';
      if (selected) {
        await offerDownload({ tool: 'cv-builder', prepare: () => exportStandard(format, templateId, `${name} CV ${CV_TEMPLATE_META[templateId].label}`) });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  }

  function renderPreview() {
    if (!selected) return null;
    const meta = CV_TEMPLATE_META[templateId];
    return (
      <PreviewStep
        badge={selected.title}
        title={meta.label}
        blurb={meta.blurb}
        note={passportPhoto ? `Passport photo position: ${getCVPhotoPlacementLabel(templateId)}` : undefined}
        frameLabel={`${draft.personal.name}: ${meta.label}, exactly as it will download`}
        preview={<CvPdfPreview content={selected.content} templateId={templateId} passportPhoto={passportPhoto} label={`Your CV in the ${meta.label} design`} className="mx-auto max-w-[820px]" />}
        format={format}
        onFormat={setFormat}
        formatHint="Export the selected CV as a professionally styled PDF or DOCX."
        exporting={exporting}
        onDownload={download}
        onBack={() => setStep(2)}
        backLabel="See all designs"
      />
    );
  }

  return (
    <>
      <Steps current={step} labels={STEP_LABELS} />

      {step === 1 && (
        <DetailsStep
          draft={draft}
          update={update}
          photo={{
            enabled: photoEnabled,
            dataUrl: photo,
            setEnabled: (enabled) => {
              setPhotoEnabled(enabled);
              if (!enabled) setPhoto('');
            },
            onPick: pickPhoto,
          }}
          error={error}
          onDismissError={() => setError('')}
          canGenerate={canGenerate(draft)}
          onGenerate={generate}
        />
      )}

      {step === 2 && (
        <DesignStep
          content={content}
          onChooseTemplate={(id) => {
            if (!content) return;
            setSelected(selected ?? variants[0]);
            setTemplateId(id);
            setStep(3);
          }}
          onBack={() => {
            setStep(1);
            setVariants([]);
          }}
        />
      )}

      {step === 3 && renderPreview()}

      {step !== 1 && error && (
        <div className="mt-6">
          <ErrorBanner message={error} onDismiss={() => setError('')} />
        </div>
      )}
    </>
  );
}
