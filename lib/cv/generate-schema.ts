import { z } from 'zod';

/**
 * Validates /api/cv/generate input. Besides rejecting malformed requests
 * (a missing `sections` used to crash the prompt builder), the length caps
 * bound the AI prompt — the 2 MB body limit alone would allow a very costly one.
 */

export const CV_SECTION_IDS = [
  'summary', 'experience', 'education', 'skills', 'certifications', 'projects',
  'languages', 'volunteer', 'awards', 'publications', 'references',
] as const;

const text = (max: number) => z.string().trim().max(max, `must be at most ${max} characters`);
const optionalText = (max: number) => text(max).optional();

export const cvGenerateSchema = z.object({
  name: text(200).min(1, 'is required'),
  email: text(254).min(1, 'is required'),
  phone: optionalText(50).default(''),
  location: optionalText(200),
  linkedin: optionalText(300),
  website: optionalText(300),
  sections: z.array(z.enum(CV_SECTION_IDS)).min(1, 'choose at least one section').max(CV_SECTION_IDS.length),
  summary: optionalText(3000),
  experience: z
    .array(z.object({
      company: text(200),
      role: text(200),
      duration: text(100),
      bullets: text(4000),
    }))
    .max(20, 'at most 20 roles')
    .optional(),
  education: z
    .array(z.object({
      institution: text(200),
      degree: text(200),
      year: text(50),
    }))
    .max(15, 'at most 15 entries')
    .optional(),
  skills: optionalText(3000),
  certifications: optionalText(3000),
  projects: optionalText(5000),
  languages: optionalText(1000),
  volunteer: optionalText(3000),
  awards: optionalText(3000),
  publications: optionalText(3000),
  references: optionalText(2000),
  style: z.enum(['classic', 'impact', 'story']).default('classic'),
});

export type CVGeneratePayload = z.infer<typeof cvGenerateSchema>;

/** One readable sentence for the first problem, e.g. "name is required". */
export function describeIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  const field = issue.path.length ? issue.path.join('.') : 'request';
  return `Invalid CV details: ${field} ${issue.message}.`;
}
