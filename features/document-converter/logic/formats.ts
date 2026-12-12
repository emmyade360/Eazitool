/** The three document formats the converter handles, in every direction. */
export const DOC_FORMATS = ['pdf', 'docx', 'txt'] as const;
export type DocFormat = (typeof DOC_FORMATS)[number];

export const DOC_LABELS: Record<DocFormat, string> = { pdf: 'PDF', docx: 'Word', txt: 'Text' };

export const DOC_ACCEPT = '.pdf,.docx,.txt';

export function isDocFormat(value: string | null | undefined): value is DocFormat {
  return DOC_FORMATS.includes(value as DocFormat);
}

/** The format of a picked file, so people can drop anything and just choose the target. */
export function detectDocFormat(file: { name: string; type: string }): DocFormat | null {
  const name = file.name.toLowerCase();
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (name.endsWith('.docx') || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
  if (file.type === 'text/plain' || name.endsWith('.txt')) return 'txt';
  return null;
}

/** What a file of each format is most often converted to. */
export const DEFAULT_TARGET: Record<DocFormat, DocFormat> = { pdf: 'docx', docx: 'pdf', txt: 'pdf' };
