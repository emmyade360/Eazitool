import { describe, expect, it } from 'vitest';
import { handOff, takeHandoff } from './handoff';

describe('handoff', () => {
  it('gives the file to the named tool once', () => {
    const file = new File(['x'], 'notes.docx');
    handOff('doc-editor', file);
    expect(takeHandoff('pdf-editor')).toBeNull();
    expect(takeHandoff('doc-editor')).toBe(file);
    expect(takeHandoff('doc-editor')).toBeNull();
  });
});
