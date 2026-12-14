import { describe, expect, it } from 'vitest';
import { parseResumeMarkdown } from '@/features/cv/shared/cv-document';
import { canGenerate, draftToMarkdown, initialDraft, moveSection, toggleSection } from './draft';

describe('CV draft', () => {
  it('starts with the default sections on', () => {
    expect(initialDraft().sections).toEqual(['summary', 'experience', 'education', 'skills']);
  });

  it('needs a name, an email and at least one section', () => {
    const draft = initialDraft();
    expect(canGenerate(draft)).toBe(false);
    draft.personal.name = 'Ngozi Okafor';
    draft.personal.email = 'ngozi@example.com';
    expect(canGenerate(draft)).toBe(true);
    expect(canGenerate({ ...draft, sections: [] })).toBe(false);
  });

  it('toggles and reorders sections', () => {
    expect(toggleSection(['summary', 'skills'], 'skills')).toEqual(['summary']);
    expect(toggleSection(['summary'], 'awards')).toEqual(['summary', 'awards']);
    expect(moveSection(['a', 'b', 'c'] as never, 'c' as never, -1)).toEqual(['a', 'c', 'b']);
    expect(moveSection(['a', 'b'] as never, 'a' as never, -1)).toEqual(['a', 'b']);
  });

  it('turns the form into the CV exactly as typed, with no AI and nothing invented', () => {
    const draft = initialDraft();
    draft.personal = { name: 'Ngozi Okafor', email: 'ngozi@example.com', phone: '0803 123 4567', location: 'Ikeja, Lagos', linkedin: '', website: '' };
    draft.text.summary = 'Accountant with 5 years in audit.';
    draft.experience = [{ role: 'Senior Accountant', company: 'Ade & Co', duration: '2021 - Present', bullets: '- Closed the books monthly\n• Cut audit queries by 30%' }];
    draft.education = [{ institution: 'University of Lagos', degree: 'BSc Accounting', year: '2018' }];
    draft.text.skills = 'Excel, IFRS,  Sage';
    draft.text.awards = 'Hidden because awards are off';

    const cv = parseResumeMarkdown(draftToMarkdown(draft));
    expect(cv.header).toEqual({ name: 'Ngozi Okafor', tagline: 'Senior Accountant', contacts: ['ngozi@example.com', '0803 123 4567', 'Ikeja, Lagos'] });
    expect(cv.sections.map((s) => s.title)).toEqual(['Professional Summary', 'Work Experience', 'Education', 'Skills']);
    expect(cv.sections[1].entries[0]).toEqual({ heading: 'Senior Accountant', meta: 'Ade & Co | 2021 - Present', bullets: ['Closed the books monthly', 'Cut audit queries by 30%'] });
    expect(cv.sections[2].entries[0]).toMatchObject({ heading: 'BSc Accounting', meta: 'University of Lagos | 2018' });
    expect(cv.sections[3].paragraphs).toEqual(['Excel, IFRS, Sage']);
  });

  it('leaves out empty sections, follows the chosen order, and cannot be broken by typed markers', () => {
    const draft = initialDraft();
    draft.personal.name = '## **Tunde**';
    draft.personal.email = 'tunde@example.com';
    draft.sections = ['skills', 'summary', 'experience'];
    draft.text.skills = 'Driving';
    const cv = parseResumeMarkdown(draftToMarkdown(draft));
    expect(cv.header.name).toBe('Tunde');
    // No role: the contacts share one line rather than one being read as a headline.
    expect(cv.header.tagline).toBe('tunde@example.com');
    expect(cv.sections.map((s) => s.title)).toEqual(['Skills']);
  });
});
