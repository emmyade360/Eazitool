/**
 * The download name for an edited document: the title the user gave it, with
 * characters that file systems reject removed and exactly one .docx ending.
 */
export function docxFileName(name: string): string {
  const base = name
    .replace(/\.(docx?|dotx)$/i, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return `${base || 'Document'}.docx`;
}
