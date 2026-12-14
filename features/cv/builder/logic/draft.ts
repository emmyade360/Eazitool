/** Everything the person types into the CV Builder, and the CV text made from it (no AI: what you type is what you get). */

export type SectionId =
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'certifications'
  | 'projects'
  | 'languages'
  | 'volunteer'
  | 'awards'
  | 'publications'
  | 'references';

export interface Experience {
  company: string;
  role: string;
  duration: string;
  bullets: string;
}

export interface Education {
  institution: string;
  degree: string;
  year: string;
}

export interface Personal {
  name: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  website: string;
}

/** Sections that are a single block of text. */
export type TextSectionId = Exclude<SectionId, 'experience' | 'education'>;

export interface CvDraft {
  personal: Personal;
  /** Enabled sections, in the order they appear on the CV. */
  sections: SectionId[];
  experience: Experience[];
  education: Education[];
  text: Record<TextSectionId, string>;
}

export const SECTIONS: { id: SectionId; label: string; defaultOn: boolean }[] = [
  { id: 'summary', label: 'Professional Summary', defaultOn: true },
  { id: 'experience', label: 'Work Experience', defaultOn: true },
  { id: 'education', label: 'Education', defaultOn: true },
  { id: 'skills', label: 'Skills', defaultOn: true },
  { id: 'certifications', label: 'Certifications', defaultOn: false },
  { id: 'projects', label: 'Projects', defaultOn: false },
  { id: 'languages', label: 'Languages', defaultOn: false },
  { id: 'volunteer', label: 'Volunteer Work', defaultOn: false },
  { id: 'awards', label: 'Awards & Achievements', defaultOn: false },
  { id: 'publications', label: 'Publications', defaultOn: false },
  { id: 'references', label: 'References', defaultOn: false },
];

/** Label, example and size for each single-text section. */
export const TEXT_SECTIONS: Record<TextSectionId, { label: string; placeholder: string; rows: number; singleLine?: boolean }> = {
  summary: { label: 'Professional Summary', placeholder: 'Results-driven software engineer with 5+ years delivering scalable web applications.', rows: 4 },
  skills: { label: 'Skills (comma-separated)', placeholder: 'React, Node.js, TypeScript, PostgreSQL, AWS', rows: 1, singleLine: true },
  certifications: { label: 'Certifications', placeholder: 'AWS Certified Developer Associate (2023)', rows: 3 },
  projects: { label: 'Projects', placeholder: 'Eazitool - SaaS productivity platform built with Next.js and TypeScript.', rows: 4 },
  languages: { label: 'Languages', placeholder: 'English (Native), Yoruba (Fluent), French (Conversational)', rows: 3 },
  volunteer: { label: 'Volunteer Work', placeholder: 'Mentor - Google Developer Student Clubs. Coached students on web development fundamentals.', rows: 4 },
  awards: { label: 'Awards and Achievements', placeholder: 'Best Tech Startup - Nigeria Tech Summit 2023', rows: 3 },
  publications: { label: 'Publications', placeholder: 'Conference talk or publication details', rows: 3 },
  references: { label: 'References', placeholder: 'Available on request', rows: 3 },
};

export const emptyExperience = (): Experience => ({ company: '', role: '', duration: '', bullets: '' });
export const emptyEducation = (): Education => ({ institution: '', degree: '', year: '' });

export function initialDraft(): CvDraft {
  return {
    personal: { name: '', email: '', phone: '', location: '', linkedin: '', website: '' },
    sections: SECTIONS.filter((s) => s.defaultOn).map((s) => s.id),
    experience: [emptyExperience()],
    education: [emptyEducation()],
    text: { summary: '', skills: '', certifications: '', projects: '', languages: '', volunteer: '', awards: '', publications: '', references: '' },
  };
}

export function canGenerate(draft: CvDraft): boolean {
  return Boolean(draft.personal.name.trim() && draft.personal.email.trim() && draft.sections.length > 0);
}

/** Turns a section on or off; a newly enabled section goes to the end. */
export function toggleSection(sections: SectionId[], id: SectionId): SectionId[] {
  return sections.includes(id) ? sections.filter((s) => s !== id) : [...sections, id];
}

/** Moves an enabled section up (-1) or down (1). Out-of-range moves change nothing. */
export function moveSection(sections: SectionId[], id: SectionId, direction: -1 | 1): SectionId[] {
  const index = sections.indexOf(id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= sections.length) return sections;
  const next = [...sections];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** One line of the person's text, safe inside the CV format: no Markdown markers they didn't mean. */
function clean(value: string): string {
  return value.replace(/\*\*/g, '').replace(/^#+\s*/, '').replace(/\s+/g, ' ').trim();
}

/** Lines typed one per line (or with "-", "•", "*" markers) as list items. */
function lines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => clean(line.replace(/^\s*(?:[-•*▪●–]|\d{1,2}[.)])\s+/, '')))
    .filter(Boolean);
}

const SECTION_TITLES: Record<SectionId, string> = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  education: 'Education',
  skills: 'Skills',
  certifications: 'Certifications',
  projects: 'Projects',
  languages: 'Languages',
  volunteer: 'Volunteer Work',
  awards: 'Awards & Achievements',
  publications: 'Publications',
  references: 'References',
};

/**
 * The CV, exactly as entered, in the text format every template reads:
 * the name, a headline (the latest role), contact lines, then one "##"
 * section per enabled section in the chosen order. Empty fields and empty
 * sections are left out; nothing is invented.
 */
export function draftToMarkdown(draft: CvDraft): string {
  const p = draft.personal;
  const roles = draft.experience.filter((e) => e.role.trim() || e.company.trim());
  const out: string[] = [clean(p.name)];
  const headline = clean(roles[0]?.role ?? '');
  const contacts = [p.email, p.phone, p.location, p.linkedin, p.website].map(clean).filter(Boolean);
  // The second line is the headline; without a role, the contacts share one line so none is mistaken for it.
  if (headline) out.push(headline, ...contacts);
  else if (contacts.length) out.push(contacts.join(' | '));

  for (const id of draft.sections) {
    const body: string[] = [];
    if (id === 'experience') {
      for (const e of roles) {
        body.push(['**' + (clean(e.role) || clean(e.company)) + '**', e.role.trim() ? clean(e.company) : '', clean(e.duration)].filter(Boolean).join(' | '));
        body.push(...lines(e.bullets).map((b) => `- ${b}`));
      }
    } else if (id === 'education') {
      for (const e of draft.education.filter((e) => e.institution.trim() || e.degree.trim())) {
        body.push(['**' + (clean(e.degree) || clean(e.institution)) + '**', e.degree.trim() ? clean(e.institution) : '', clean(e.year)].filter(Boolean).join(' | '));
      }
    } else if (id === 'skills') {
      const skills = draft.text.skills.split(/[,\n]/).map(clean).filter(Boolean);
      if (skills.length) body.push(skills.join(', '));
    } else {
      const items = lines(draft.text[id]);
      if (items.length === 1) body.push(items[0]);
      else body.push(...items.map((item) => `- ${item}`));
    }
    if (body.length) out.push('', `## ${SECTION_TITLES[id]}`, ...body);
  }
  return out.join('\n').trim();
}
