'use client';

import { useState } from 'react';
import { ChevronLeft, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { OptionGroup } from '@/components/ui/OptionGroup';
import {
  CV_TEMPLATE_CATALOG,
  getCVPhotoPlacementLabel,
  getCVTemplateTheme,
  type CVTemplateCategory,
  type CVTemplateId,
} from '@/features/cv/shared/cv-document';
import { PROFESSIONAL_TEMPLATE_META, type ProfessionalTemplateId } from '@/features/cv/shared/cv-templates';
import { cn } from '@/lib/utils';
import { TemplateThumbnail } from './TemplateThumbnail';

const CATEGORIES: Array<CVTemplateCategory | 'All'> = [
  'All',
  'Minimal',
  'Corporate',
  'Executive',
  'Creative',
  'Technical',
  'Academic',
  'Graduate',
  'Healthcare',
  'Sales',
  'Bold',
];
const PER_PAGE = 12;

export type TemplateType = 'standard' | 'professional';

function StandardLibrary({ onChoose }: { onChoose: (id: CVTemplateId) => void }) {
  const [category, setCategory] = useState<CVTemplateCategory | 'All'>('All');
  const [page, setPage] = useState(0);
  const filtered = category === 'All' ? CV_TEMPLATE_CATALOG : CV_TEMPLATE_CATALOG.filter((t) => t.category === category);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const visible = filtered.slice(page * PER_PAGE, (page + 1) * PER_PAGE);

  return (
    <Card
      title="Browse all 100 templates"
      aside={<span className="text-xs font-semibold text-slate-500">{filtered.length} {category === 'All' ? 'templates' : `${category.toLowerCase()} templates`}</span>}
    >
      <p className="-mt-2 text-sm text-slate-500">100 original CV design presets: ATS-minimal, professional, creative, and high-impact.</p>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter CV templates by category">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={category === c}
            onClick={() => {
              setCategory(c);
              setPage(0);
            }}
            className={cn('rounded-full px-3 py-1.5 text-xs font-semibold transition-colors', category === c ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((template) => {
          const theme = getCVTemplateTheme(template.id);
          return (
            <article key={template.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-md">
              <TemplateThumbnail template={template} />
              <div className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">{template.label}</h3>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                      {template.category} · {template.bestFor}
                    </p>
                  </div>
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ backgroundColor: theme.accentColor }}>
                    {template.design.headerStyle.replace('-', ' ')} · {template.design.bodyStyle.replace('-', ' ')}
                  </span>
                </div>
                <p className="mt-2 min-h-8 text-xs leading-relaxed text-slate-500">{template.blurb}</p>
                <p className="mt-2 text-[11px] font-medium text-slate-500">Passport photo: {getCVPhotoPlacementLabel(template.id)}</p>
                <button
                  type="button"
                  onClick={() => onChoose(template.id)}
                  className="mt-3 w-full rounded-lg bg-slate-900 py-2 text-xs font-bold text-white transition-colors hover:bg-slate-700"
                >
                  Use this template
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <Button variant="secondary" size="sm" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
          Previous
        </Button>
        <span className="text-xs font-medium text-slate-500">
          Page {page + 1} of {pageCount}
        </span>
        <Button variant="secondary" size="sm" onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))} disabled={page >= pageCount - 1}>
          Next
        </Button>
      </div>
    </Card>
  );
}

function ProfessionalList({ generatingId, onGenerate }: { generatingId: ProfessionalTemplateId | null; onGenerate: (id: ProfessionalTemplateId) => void }) {
  return (
    <div>
      <p className="mb-5 rounded-2xl border border-violet-100 bg-violet-50 p-4 text-sm text-violet-900">
        Pick one professional style. The AI lays your CV out in that style, one template at a time.
      </p>
      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        {(Object.entries(PROFESSIONAL_TEMPLATE_META) as [ProfessionalTemplateId, (typeof PROFESSIONAL_TEMPLATE_META)[ProfessionalTemplateId]][]).map(([id, template]) => (
          <article key={id} className="flex flex-col overflow-hidden rounded-2xl border-2 border-violet-200 bg-white shadow-sm transition-shadow hover:shadow-lg">
            <div className="bg-gradient-to-br from-violet-700 via-violet-600 to-indigo-500 p-5 text-white" aria-hidden>
              <div className="mb-8 h-1.5 w-16 rounded-full bg-white/80" />
              <div className="h-3 w-3/4 rounded-full bg-white" />
              <div className="mt-2 h-2 w-1/2 rounded-full bg-violet-200" />
              <div className="mt-5 grid grid-cols-3 gap-2">
                <span className="h-12 rounded bg-white/15" />
                <span className="col-span-2 h-12 rounded bg-white/10" />
              </div>
            </div>
            <div className="flex flex-1 flex-col p-5">
              <h3 className="text-base font-bold text-violet-700">{template.label}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{template.blurb}</p>
              <p className="mt-3 text-[11px] font-medium text-slate-500">Best for: {template.bestFor}</p>
              <Button
                className="mt-auto w-full"
                onClick={() => onGenerate(id)}
                disabled={generatingId !== null && generatingId !== id}
                loading={generatingId === id}
                loadingText="Generating preview..."
              >
                Generate and preview
              </Button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function DesignStep({
  templateType,
  onTemplateType,
  onChooseTemplate,
  generatingProfessionalId,
  onGenerateProfessional,
  onBack,
}: {
  templateType: TemplateType;
  onTemplateType: (type: TemplateType) => void;
  onChooseTemplate: (id: CVTemplateId) => void;
  generatingProfessionalId: ProfessionalTemplateId | null;
  onGenerateProfessional: (id: ProfessionalTemplateId) => void;
  onBack: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Choose your CV design</h2>
          <p className="mt-0.5 text-sm text-slate-500">Your CV text is ready. Pick the design you want to use.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onBack} icon={<ChevronLeft className="h-4 w-4" aria-hidden />}>
          Edit details
        </Button>
      </div>

      <OptionGroup
        label="Template type"
        value={templateType}
        onChange={onTemplateType}
        columns="grid-cols-2"
        options={[
          { value: 'standard', label: 'Standard' },
          {
            value: 'professional',
            label: (
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4" aria-hidden />
                Professional (Harvard, Google…)
              </span>
            ),
          },
        ]}
      />

      {templateType === 'standard' ? (
        <StandardLibrary onChoose={onChooseTemplate} />
      ) : (
        <ProfessionalList generatingId={generatingProfessionalId} onGenerate={onGenerateProfessional} />
      )}

      <p className="text-center text-xs text-slate-500">Each template controls the exact visual format of the generated CV.</p>
    </div>
  );
}
