export type ProfessionalTemplateId =
  | 'harvard'
  | 'stanford'
  | 'mckinsey'
  | 'google'
  | 'mit'
  | 'forbes';

export const PROFESSIONAL_TEMPLATE_META: Record<
  ProfessionalTemplateId,
  { label: string; blurb: string; bestFor: string }
> = {
  harvard: {
    label: 'Harvard Classic',
    blurb: 'Clean, traditional layout inspired by Harvard career services.',
    bestFor: 'Academia, law, corporate, conservative industries',
  },
  stanford: {
    label: 'Stanford Modern',
    blurb: 'Modern, tech-forward design with strong visual hierarchy.',
    bestFor: 'Tech, startups, engineering, product management',
  },
  mckinsey: {
    label: 'McKinsey Executive',
    blurb: 'Sophisticated, results-driven layout for senior roles.',
    bestFor: 'Consulting, executive leadership, strategy roles',
  },
  google: {
    label: 'Google Minimal',
    blurb: 'Clean, minimalist design following Google\'s design principles.',
    bestFor: 'Tech, design, UX/UI, creative tech roles',
  },
  mit: {
    label: 'MIT Technical',
    blurb: 'Structured, technical-focused layout for engineering roles.',
    bestFor: 'Engineering, research, scientific, technical roles',
  },
  forbes: {
    label: 'Forbes Bold',
    blurb: 'Bold, attention-grabbing design for business leaders.',
    bestFor: 'Business development, sales, entrepreneurship, finance',
  },
};
