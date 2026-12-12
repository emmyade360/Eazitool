import { describe, expect, it } from 'vitest';
import { canGenerate, generatePayload, initialDraft, moveSection, toggleSection } from './draft';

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

  it('sends only the enabled sections', () => {
    const draft = initialDraft();
    draft.text.summary = 'Accountant';
    draft.text.awards = 'Hidden';
    const payload = generatePayload(draft);
    expect(payload.summary).toBe('Accountant');
    expect(payload.awards).toBeUndefined();
    expect(payload.experience).toHaveLength(1);
    expect(payload.sections).toEqual(draft.sections);
  });
});
