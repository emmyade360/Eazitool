'use client';

import dynamic from 'next/dynamic';
import type { ComponentType, ReactNode } from 'react';

type Intro = { intro?: ReactNode };

/**
 * The interactive part of each tool, for task pages. A client module with
 * `next/dynamic`, so a task page downloads only the one tool it shows.
 */
const TOOL_UI: Record<string, ComponentType<Intro>> = {
  'image-resizer': dynamic(() => import('@/features/image-tools/ui/ImageResizer').then((m) => m.ImageResizer)),
  'image-converter': dynamic(() => import('@/features/image-tools/ui/ImageConverter').then((m) => m.ImageConverter)),
  'document-converter': dynamic(() => import('@/features/document-converter/ui/DocumentConverter').then((m) => m.DocumentConverter)),
  'document-scanner': dynamic(() => import('@/features/document-scanner/ui/DocumentScanner').then((m) => m.DocumentScanner)),
  'pdf-merge': dynamic(() => import('@/features/pdf-tools/ui/PdfMerge').then((m) => m.PdfMerge)),
  'pdf-split': dynamic(() => import('@/features/pdf-tools/ui/PdfSplit').then((m) => m.PdfSplit)),
  'pdf-compress': dynamic(() => import('@/features/pdf-tools/ui/PdfCompress').then((m) => m.PdfCompress)),
  'pdf-editor': dynamic(() => import('@/features/pdf-editor/ui/PdfEditor').then((m) => m.PdfEditor)),
  'cv-builder': dynamic(() => import('@/features/cv/builder/ui/CvBuilder').then((m) => m.CvBuilder)),
  'roast-cv': dynamic(() => import('@/features/cv/roast/ui/RoastCv').then((m) => m.RoastCv)),
  'cv-tailor': dynamic(() => import('@/features/cv/tailor/ui/CvTailor').then((m) => m.CvTailor)),
  'cover-letter-generator': dynamic(() => import('@/features/cv/cover-letter/ui/CoverLetterGenerator').then((m) => m.CoverLetterGenerator)),
};

export function TaskTool({ toolId, intro }: { toolId: string; intro?: ReactNode }) {
  const Component = TOOL_UI[toolId];
  return Component ? <Component intro={intro} /> : null;
}
