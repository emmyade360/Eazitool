'use client';

import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { CV_TEMPLATE_CATALOG, type CVTemplateCategory, type CVTemplateId } from '@/features/cv/shared/cv-document';
import { CvPdfPreview } from '@/features/cv/shared/CvPdfPreview';
import { cn } from '@/lib/utils';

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

/**
 * The 100 designs, each showing the person's own CV (page one) exactly as it
 * will download, filtered by kind and paged twelve at a time.
 */
function DesignLibrary({ content, onChoose }: { content: string; onChoose: (id: CVTemplateId) => void }) {
  const [category, setCategory] = useState<CVTemplateCategory | 'All'>('All');
  const [page, setPage] = useState(0);
  const filtered = category === 'All' ? CV_TEMPLATE_CATALOG : CV_TEMPLATE_CATALOG.filter((t) => t.category === category);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const visible = filtered.slice(page * PER_PAGE, (page + 1) * PER_PAGE);

  return (
    <Card
      title="100 designs"
      aside={<span className="text-xs font-semibold text-slate-500">{filtered.length} {category === 'All' ? 'designs' : `${category.toLowerCase()} designs`}</span>}
    >
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Kind of CV">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={category === c}
            onClick={() => {
              setCategory(c);
              setPage(0);
            }}
            className={cn(
              'min-h-10 shrink-0 rounded-full px-3.5 text-sm font-semibold transition-colors',
              category === c ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
            )}
          >
            {c}
          </button>
        ))}
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {visible.map((template) => (
          <li key={template.id}>
            <article className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-md">
              <div className="bg-slate-100 p-2.5 sm:p-3">
                <CvPdfPreview content={content} templateId={template.id} pages="first" lazy label={`Your CV in the ${template.label} design`} />
              </div>
              <div className="flex flex-1 flex-col p-3">
                <h3 className="text-sm font-bold text-slate-900">{template.label}</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {template.category} · {template.bestFor}
                </p>
                <div className="mt-auto pt-3">
                  <button
                    type="button"
                    onClick={() => onChoose(template.id)}
                    aria-label={`Use the ${template.label} design`}
                    className="min-h-11 w-full rounded-lg bg-slate-900 text-sm font-bold text-white transition-colors hover:bg-slate-700"
                  >
                    Use this design
                  </button>
                </div>
              </div>
            </article>
          </li>
        ))}
      </ul>

      {pageCount > 1 && (
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <Button variant="secondary" size="sm" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
            Previous
          </Button>
          <span className="text-sm font-medium text-slate-500">
            Page {page + 1} of {pageCount}
          </span>
          <Button variant="secondary" size="sm" onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))} disabled={page >= pageCount - 1}>
            Next
          </Button>
        </div>
      )}
    </Card>
  );
}

export function DesignStep({ content, onChooseTemplate, onBack }: { content: string; onChooseTemplate: (id: CVTemplateId) => void; onBack: () => void }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Choose your CV design</h2>
          <p className="mt-0.5 text-sm text-slate-500">Each design below is your own CV, exactly as it will download. Tap one to see it in full.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onBack} icon={<ChevronLeft className="h-4 w-4" aria-hidden />}>
          Edit details
        </Button>
      </div>
      <DesignLibrary content={content} onChoose={onChooseTemplate} />
    </div>
  );
}
