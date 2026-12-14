'use client';

import { useState, type ChangeEvent } from 'react';
import { ErrorBanner } from '@/components/tool/ToolStatus';
import { CV_TEMPLATE_META, getCVPhotoPlacementLabel, type CVTemplateId, type CVVariant } from '@/features/cv/shared/cv-document';
import { PROFESSIONAL_TEMPLATE_META, type ProfessionalTemplateId } from '@/features/cv/shared/cv-templates';
import { filenameFromDisposition } from '@/lib/download';
import { useDownload } from '@/components/tool/DownloadProvider';
import { reportProblem, responseError } from '@/lib/report-problem';
import { canGenerate, generatePayload, initialDraft, type CvDraft } from '../logic/draft';
import { compressPassportPhoto } from '../logic/photo';
import { CVPreviewCard, HtmlTemplatePreview } from './CvPreview';
import { DesignStep, type TemplateType } from './DesignStep';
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
  const [generating, setGenerating] = useState(false);
  const [improvingSummary, setImprovingSummary] = useState(false);
  const [variants, setVariants] = useState<CVVariant[]>([]);
  const [selected, setSelected] = useState<CVVariant | null>(null);
  const [templateId, setTemplateId] = useState<CVTemplateId>('executive');
  const [templateType, setTemplateType] = useState<TemplateType>('standard');
  const [generatingProfessionalId, setGeneratingProfessionalId] = useState<ProfessionalTemplateId | null>(null);
  const [professional, setProfessional] = useState<{ id: ProfessionalTemplateId; html: string } | null>(null);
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

  async function generate() {
    setError('');
    setGenerating(true);
    setVariants([]);
    setSelected(null);
    setProfessional(null);
    try {
      const response = await fetch('/api/cv/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(generatePayload(draft)),
      });
      const data = (await response.json()) as { variants?: CVVariant[]; error?: string };
      if (!response.ok || data.error) throw new Error(data.error ?? 'Generation failed');
      const next = data.variants ?? [];
      setVariants(next);
      setSelected(next[0] ?? null);
      setTemplateId('executive');
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setGenerating(false);
    }
  }

  async function improveSummary() {
    const { text, experience, personal } = draft;
    if (!text.summary.trim() && !experience.some((e) => e.role.trim() || e.company.trim())) {
      setError('Please add some work experience or a basic summary to improve.');
      return;
    }
    setImprovingSummary(true);
    setError('');
    try {
      const response = await fetch('/api/cv/improve-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: text.summary, name: personal.name, experience, skills: text.skills }),
      });
      const data = (await response.json()) as { summary?: string; error?: string };
      if (!response.ok || data.error) throw new Error(data.error ?? 'Failed to improve summary');
      if (data.summary) setDraft((d) => ({ ...d, text: { ...d.text, summary: data.summary! } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setImprovingSummary(false);
    }
  }

  async function generateProfessional(id: ProfessionalTemplateId) {
    if (!content) {
      setError('Generate your CV content before choosing a professional template.');
      return;
    }
    setError('');
    setGeneratingProfessionalId(id);
    try {
      const response = await fetch('/api/cv/generate-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, templateId: id }),
      });
      const data = (await response.json().catch(() => ({}))) as { htmlTemplate?: string; error?: string };
      if (!response.ok || !data.htmlTemplate?.trim()) {
        if (response.status >= 500 || response.ok) {
          reportProblem({ source: 'export', tool: 'cv-builder', where: 'professional template', message: data.error ?? `HTTP ${response.status}` });
        }
        throw new Error(data.error ?? `Could not generate the ${PROFESSIONAL_TEMPLATE_META[id].label} template.`);
      }
      setProfessional({ id, html: data.htmlTemplate });
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate the professional template.');
    } finally {
      setGeneratingProfessionalId(null);
    }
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
      if (templateType === 'professional' && professional) {
        await offerDownload({
          tool: 'cv-builder',
          prepare: async () => {
            const base = `${name}_${professional.id}`;
            if (format === 'docx') return exportStandard(format, 'executive', base);
            const { templateToPdf } = await import('@/lib/pdf/pages-to-pdf');
            const bytes = await templateToPdf(professional.html, name);
            return { blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }), name: `${base}.pdf` };
          },
        });
      } else if (selected) {
        await offerDownload({ tool: 'cv-builder', prepare: () => exportStandard(format, templateId, `${name}_${selected.title}_${CV_TEMPLATE_META[templateId].label}`) });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  }

  function renderPreview() {
    if (templateType === 'professional' && professional) {
      const meta = PROFESSIONAL_TEMPLATE_META[professional.id];
      return (
        <PreviewStep
          badge="Professional"
          onPrint={async () => {
            try {
              const { printHtml } = await import('../logic/print-html');
              await printHtml(professional.html);
            } catch {
              setError('Could not open the print dialog. Try downloading a file instead.');
            }
          }}
          title={meta.label}
          blurb={meta.blurb}
          frameLabel={`${draft.personal.name} — ${meta.label} preview`}
          preview={<HtmlTemplatePreview htmlTemplate={professional.html} />}
          format={format}
          onFormat={setFormat}
          formatHint={format === 'pdf' ? 'Download the design shown above as a PDF.' : 'Word downloads use the Executive layout.'}
          exporting={exporting}
          onDownload={download}
          onBack={() => setStep(2)}
          backLabel="Back to templates"
        />
      );
    }
    if (!selected) return null;
    const meta = CV_TEMPLATE_META[templateId];
    return (
      <PreviewStep
        badge={selected.title}
        title={meta.label}
        blurb={meta.blurb}
        note={passportPhoto ? `Passport photo position: ${getCVPhotoPlacementLabel(templateId)}` : undefined}
        frameLabel={`${draft.personal.name} — ${meta.label} preview`}
        preview={<CVPreviewCard variant={selected} templateId={templateId} passportPhoto={passportPhoto} />}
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
          generating={generating}
          canGenerate={canGenerate(draft)}
          onGenerate={generate}
          improvingSummary={improvingSummary}
          onImproveSummary={improveSummary}
        />
      )}

      {step === 2 && (
        <DesignStep
          templateType={templateType}
          onTemplateType={setTemplateType}
          onChooseTemplate={(id) => {
            if (!content) return;
            setSelected(selected ?? variants[0]);
            setTemplateId(id);
            setStep(3);
          }}
          generatingProfessionalId={generatingProfessionalId}
          onGenerateProfessional={generateProfessional}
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
