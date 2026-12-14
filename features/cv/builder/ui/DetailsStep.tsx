'use client';

import type { ChangeEvent } from 'react';
import {
  Award,
  BookOpen,
  BriefcaseBusiness,
  ChevronDown,
  ChevronUp,
  Code,
  GraduationCap,
  HeartHandshake,
  Languages,
  Lightbulb,
  PenLine,
  Plus,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { ErrorBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextAreaField, TextField } from '@/components/ui/Field';
import { Switch } from '@/components/ui/Switch';
import { cn } from '@/lib/utils';
import {
  SECTIONS,
  TEXT_SECTIONS,
  emptyEducation,
  emptyExperience,
  moveSection,
  toggleSection,
  type CvDraft,
  type Education,
  type Experience,
  type Personal,
  type SectionId,
} from '../logic/draft';

const SECTION_ICONS: Record<SectionId, LucideIcon> = {
  summary: PenLine,
  experience: BriefcaseBusiness,
  education: GraduationCap,
  skills: Lightbulb,
  certifications: ShieldCheck,
  projects: Code,
  languages: Languages,
  volunteer: HeartHandshake,
  awards: Award,
  publications: BookOpen,
  references: Users,
};

const PERSONAL_FIELDS: { key: keyof Personal; label: string; placeholder: string; type?: string; wide?: boolean }[] = [
  { key: 'name', label: 'Full Name *', placeholder: 'Emmanuel Adejoh', wide: true },
  { key: 'email', label: 'Email *', placeholder: 'you@email.com', type: 'email' },
  { key: 'phone', label: 'Phone', placeholder: '+234 800 000 0000', type: 'tel' },
  { key: 'location', label: 'Address / Location', placeholder: '12 Marina Road, Lagos or leave blank' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'linkedin.com/in/you' },
  { key: 'website', label: 'Website / Portfolio', placeholder: 'yourportfolio.com', wide: true },
];

export interface PhotoState {
  enabled: boolean;
  dataUrl: string;
  setEnabled: (enabled: boolean) => void;
  onPick: (event: ChangeEvent<HTMLInputElement>) => void;
}

type Update = (change: (draft: CvDraft) => CvDraft) => void;

function RemoveButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-xs font-medium text-red-500 hover:text-red-700">
      Remove
    </button>
  );
}

function AddButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-200 py-2 text-sm font-medium text-slate-500 transition-colors hover:border-violet-300 hover:text-violet-600"
    >
      <Plus className="h-4 w-4" aria-hidden />
      {children}
    </button>
  );
}

function ExperienceFields({ items, onChange }: { items: Experience[]; onChange: (items: Experience[]) => void }) {
  const set = (index: number, key: keyof Experience, value: string) =>
    onChange(items.map((item, i) => (i === index ? { ...item, [key]: value } : item)));
  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <div key={index} className="space-y-2.5 rounded-xl border border-slate-100 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Position {index + 1}</span>
            {items.length > 1 && <RemoveButton onClick={() => onChange(items.filter((_, i) => i !== index))} />}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <TextField label="Company" value={item.company} onChange={(e) => set(index, 'company', e.target.value)} placeholder="Acme Corp" />
            <TextField label="Job Title" value={item.role} onChange={(e) => set(index, 'role', e.target.value)} placeholder="Senior Developer" />
          </div>
          <TextField label="Duration" value={item.duration} onChange={(e) => set(index, 'duration', e.target.value)} placeholder="Jan 2022 - Present" />
          <TextAreaField
            label="Achievements and Responsibilities"
            rows={3}
            value={item.bullets}
            onChange={(e) => set(index, 'bullets', e.target.value)}
            placeholder="Led a team of 6 engineers to deliver a platform rewrite that cut latency by 40%."
          />
        </div>
      ))}
      <AddButton onClick={() => onChange([...items, emptyExperience()])}>Add position</AddButton>
    </div>
  );
}

function EducationFields({ items, onChange }: { items: Education[]; onChange: (items: Education[]) => void }) {
  const set = (index: number, key: keyof Education, value: string) =>
    onChange(items.map((item, i) => (i === index ? { ...item, [key]: value } : item)));
  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={index} className="space-y-2.5 rounded-xl border border-slate-100 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Entry {index + 1}</span>
            {items.length > 1 && <RemoveButton onClick={() => onChange(items.filter((_, i) => i !== index))} />}
          </div>
          <TextField label="Institution" value={item.institution} onChange={(e) => set(index, 'institution', e.target.value)} placeholder="University of Lagos" />
          <div className="grid grid-cols-2 gap-2">
            <TextField label="Degree" value={item.degree} onChange={(e) => set(index, 'degree', e.target.value)} placeholder="B.Sc. Computer Science" />
            <TextField label="Year" value={item.year} onChange={(e) => set(index, 'year', e.target.value)} placeholder="2021" />
          </div>
        </div>
      ))}
      <AddButton onClick={() => onChange([...items, emptyEducation()])}>Add education entry</AddButton>
    </div>
  );
}

function SectionsPanel({ draft, update, photo }: { draft: CvDraft; update: Update; photo: PhotoState }) {
  return (
    <Card className="h-fit xl:sticky xl:top-[calc(var(--topbar-h)+1rem)]" title="CV sections">
      <p className="-mt-2 mb-4 text-xs text-slate-500">Toggle sections on or off and reorder them.</p>

      <div className={cn('mb-3 rounded-xl border p-3 transition-colors', photo.enabled ? 'border-violet-200 bg-violet-50' : 'border-slate-200 bg-slate-50')}>
        <div className="flex items-center gap-2">
          <UserRound className={cn('h-4 w-4 shrink-0', photo.enabled ? 'text-violet-500' : 'text-slate-400')} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-700">Passport photo</p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">Optional photo for the selected CV design.</p>
          </div>
          <Switch checked={photo.enabled} onChange={photo.setEnabled} label="Include a passport photo" />
        </div>
        {photo.enabled && (
          <div className="mt-3 border-t border-violet-100 pt-3">
            <div className="flex items-center gap-3">
              {photo.dataUrl ? (
                // A local data URL, compressed in the browser; next/image can't optimise it.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo.dataUrl} alt="Selected passport photo" className="h-12 w-12 rounded-lg border-2 border-white object-cover shadow-sm" />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-dashed border-violet-200 bg-white text-[10px] font-semibold text-slate-400">
                  Photo
                </div>
              )}
              <input
                id="passport-photo"
                type="file"
                accept="image/jpeg,image/png"
                aria-label="Choose a passport photo"
                onChange={photo.onPick}
                className="block min-w-0 max-w-full text-[11px] text-slate-500 file:mr-2 file:rounded-md file:border-0 file:bg-violet-600 file:px-2 file:py-1.5 file:text-[11px] file:font-bold file:text-white hover:file:bg-violet-700"
              />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">JPG or PNG, up to 6 MB. The selected template decides where the photo goes.</p>
          </div>
        )}
      </div>

      <ul className="space-y-1">
        {SECTIONS.map((section) => {
          const on = draft.sections.includes(section.id);
          const index = draft.sections.indexOf(section.id);
          const Icon = SECTION_ICONS[section.id];
          const move = (direction: -1 | 1) => update((d) => ({ ...d, sections: moveSection(d.sections, section.id, direction) }));
          return (
            <li key={section.id} className={cn('flex items-center gap-2 rounded-xl px-3 py-2', on ? 'bg-violet-50' : 'hover:bg-slate-50')}>
              <Icon className={cn('h-4 w-4 shrink-0', on ? 'text-violet-500' : 'text-slate-300')} aria-hidden />
              <span className={cn('flex-1 text-xs font-medium', on ? 'text-slate-700' : 'text-slate-500')}>{section.label}</span>
              {on && (
                <span className="flex gap-0.5">
                  <button type="button" aria-label={`Move ${section.label} up`} onClick={() => move(-1)} disabled={index === 0} className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-20 sm:h-8 sm:w-8">
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${section.label} down`}
                    onClick={() => move(1)}
                    disabled={index === draft.sections.length - 1}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-20 sm:h-8 sm:w-8"
                  >
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </span>
              )}
              <Switch checked={on} onChange={() => update((d) => ({ ...d, sections: toggleSection(d.sections, section.id) }))} label={section.label} />
            </li>
          );
        })}
      </ul>
      <p className="mt-4 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
        {draft.sections.length} / {SECTIONS.length} sections active
      </p>
    </Card>
  );
}

export function DetailsStep({
  draft,
  update,
  photo,
  error,
  onDismissError,
  generating,
  canGenerate,
  onGenerate,
  improvingSummary,
  onImproveSummary,
}: {
  draft: CvDraft;
  update: Update;
  photo: PhotoState;
  error: string;
  onDismissError: () => void;
  generating: boolean;
  canGenerate: boolean;
  onGenerate: () => void;
  improvingSummary: boolean;
  onImproveSummary: () => void;
}) {
  const setText = (id: keyof CvDraft['text'], value: string) => update((d) => ({ ...d, text: { ...d.text, [id]: value } }));

  function fields(id: SectionId) {
    if (id === 'experience') return <ExperienceFields items={draft.experience} onChange={(experience) => update((d) => ({ ...d, experience }))} />;
    if (id === 'education') return <EducationFields items={draft.education} onChange={(education) => update((d) => ({ ...d, education }))} />;
    const spec = TEXT_SECTIONS[id];
    const field = spec.singleLine ? (
      <TextField label={spec.label} value={draft.text[id]} onChange={(e) => setText(id, e.target.value)} placeholder={spec.placeholder} />
    ) : (
      <TextAreaField label={spec.label} rows={spec.rows} value={draft.text[id]} onChange={(e) => setText(id, e.target.value)} placeholder={spec.placeholder} />
    );
    if (id !== 'summary') return field;
    return (
      <div className="space-y-2">
        {field}
        <Button variant="secondary" size="sm" onClick={onImproveSummary} loading={improvingSummary} loadingText="Improving..." icon={<Sparkles className="h-4 w-4" aria-hidden />}>
          Improve with AI
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[280px_1fr]">
      <SectionsPanel draft={draft} update={update} photo={photo} />

      <div className="space-y-5">
        <Card title="Personal information">
          <div className="grid gap-3 sm:grid-cols-2">
            {PERSONAL_FIELDS.map((f) => (
              <TextField
                key={f.key}
                className={f.wide ? 'sm:col-span-2' : undefined}
                label={f.label}
                type={f.type}
                value={draft.personal[f.key]}
                onChange={(e) => update((d) => ({ ...d, personal: { ...d.personal, [f.key]: e.target.value } }))}
                placeholder={f.placeholder}
              />
            ))}
          </div>
        </Card>

        {draft.sections.map((id) => {
          const section = SECTIONS.find((s) => s.id === id)!;
          return (
            <Card
              key={id}
              title={section.label}
              aside={
                <button type="button" onClick={() => update((d) => ({ ...d, sections: toggleSection(d.sections, id) }))} className="text-xs font-medium text-slate-500 hover:text-red-500">
                  Remove section
                </button>
              }
            >
              {fields(id)}
            </Card>
          );
        })}

        {draft.sections.length === 0 && (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Enable sections from the left panel to get started.
          </div>
        )}

        <ErrorBanner message={error} onDismiss={onDismissError} />

        <Button size="lg" block onClick={onGenerate} disabled={!canGenerate} loading={generating} loadingText="Generating your CV with AI..." icon={<Zap className="h-4 w-4" aria-hidden />}>
          Generate CV
        </Button>
      </div>
    </div>
  );
}
