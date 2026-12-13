import type { ToolWidth } from '@/components/tool/ToolPage';

/**
 * How each tool sits on a task page, matching the tool's own page. The PDF
 * editor places its own heading (hidden once a file is open).
 */
export const TOOL_LAYOUT: Record<string, { width: ToolWidth; placesHeader?: boolean }> = {
  'image-resizer': { width: 'xl' },
  'image-converter': { width: 'xl' },
  'document-converter': { width: 'md' },
  'document-scanner': { width: 'md' },
  'pdf-merge': { width: 'sm' },
  'pdf-split': { width: 'sm' },
  'pdf-compress': { width: 'sm' },
  'pdf-editor': { width: 'lg', placesHeader: true },
  'cv-builder': { width: 'xl' },
  'roast-cv': { width: 'lg' },
  'cv-tailor': { width: 'md' },
  'cover-letter-generator': { width: 'md' },
};
