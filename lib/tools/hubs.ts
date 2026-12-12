import type { Metadata } from 'next';
import { buildMetadata, type FaqItem } from '@/app/seo';
import { getCategory } from './registry';
import type { ToolCategoryId } from './types';

interface HubCopy {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  heading: string;
  intro: string;
  faqs: FaqItem[];
}

/** Landing-page copy for each sidebar section (/pdf-tools, /image-tools, …). */
export const HUB_COPY: Record<ToolCategoryId, HubCopy> = {
  pdf: {
    metaTitle: 'Free PDF Tools Online | Edit, Sign, Merge & Compress PDF | Eazitool',
    metaDescription:
      'Edit PDF text, fill forms, sign, merge, split, compress and convert PDFs free in your browser. No signup, no watermark, files stay on your device.',
    keywords: ['pdf tools online free', 'edit pdf', 'merge pdf', 'compress pdf', 'sign pdf', 'pdf to word'],
    heading: 'Free PDF tools',
    intro:
      'Everything you need to work with PDFs: edit the text, fill and sign forms, join or split files, shrink them for upload portals and convert to and from Word. Most tools run entirely in your browser, so your documents are never uploaded.',
    faqs: [
      {
        question: 'Do I need Adobe Acrobat to edit a PDF?',
        answer:
          'No. The Eazitool PDF Editor lets you change text, fill forms, add signatures and images, and reorder pages for free in any modern browser, including on your phone.',
      },
      {
        question: 'How do I make a PDF small enough for a portal upload limit?',
        answer:
          'Use Compress PDF and choose a stronger level. Scanned documents shrink the most; text-only PDFs are usually already small.',
      },
    ],
  },
  images: {
    metaTitle: 'Free Image Tools Online | Compress, Resize, Convert Photos | Eazitool',
    metaDescription:
      'Resize, enlarge or compress images to an exact KB size, convert between JPG, PNG, WebP and HEIC, and make passport photos and digital signatures. Free, no signup.',
    keywords: ['image tools online', 'compress image to 20kb', 'resize photo', 'jpg to png', 'passport photo maker'],
    heading: 'Free image tools',
    intro:
      'Get photos ready for exam portals, visa forms and websites: hit an exact file size, change dimensions, convert formats, enlarge small images and make passport photos and transparent signatures.',
    faqs: [
      {
        question: 'How do I compress a photo to 20 KB or 50 KB for JAMB or NYSC?',
        answer:
          'Open the Image Resizer, choose Compress to KB, pick the size the portal asks for and download. It keeps the best quality that still fits under the limit.',
      },
      {
        question: 'Can I convert iPhone HEIC photos?',
        answer: 'Yes. The Image Converter turns HEIC/HEIF photos into JPG, PNG, WebP or any other common format.',
      },
    ],
  },
  documents: {
    metaTitle: 'Free Document Converter | PDF to Word, Word to PDF, Scan to PDF | Eazitool',
    metaDescription:
      'Convert PDF to editable Word, Word to PDF, PDF to text and scan paper documents into clean PDFs with your phone camera. Free, no signup.',
    keywords: ['pdf to word', 'word to pdf', 'document converter', 'scan to pdf', 'pdf to text'],
    heading: 'Free document tools',
    intro:
      'Move documents between PDF, Word and plain text without losing the text, and turn photos of paper documents into straight, readable PDFs.',
    faqs: [
      {
        question: 'Will the converted Word document be editable?',
        answer:
          'Yes for PDFs that contain real text: headings, paragraphs, bullets and bold or italic styling come through as editable Word text. Scanned PDFs are images, so they are placed into Word as pictures.',
      },
    ],
  },
  cv: {
    metaTitle: 'Free CV Tools | ATS CV Builder, CV Review & Cover Letter | Eazitool',
    metaDescription:
      'Build an ATS-friendly CV, get a blunt review with an ATS score, tailor it to a job description and generate a matching cover letter. Free, no signup.',
    keywords: ['ats cv builder', 'cv review', 'tailor cv to job', 'cover letter generator'],
    heading: 'CV & job application tools',
    intro:
      'Build a CV that applicant tracking systems can read, find out what is holding it back, tailor it to each job and write the cover letter to go with it.',
    faqs: [
      {
        question: 'Are these CV tools really free?',
        answer: 'Yes. No signup, no watermark and no paywall on downloads.',
      },
    ],
  },
  'job-safety': {
    metaTitle: 'Job Scam Checker & Employer Verification Tools | Eazitool',
    metaDescription:
      'Check a job offer or recruiter message for scam signs, verify an employer and go through a pre-acceptance checklist before you pay or share documents.',
    keywords: ['job scam checker', 'fake job offer nigeria', 'verify employer', 'recruitment scam'],
    heading: 'Job safety tools',
    intro:
      'Fake job offers cost applicants money and personal data. Paste a message to check it for known scam patterns, verify the company behind it and walk through the checks to do before accepting.',
    faqs: [
      {
        question: 'Should I ever pay to get a job?',
        answer:
          'No. Requests for "processing", "training" or "medical" fees before you start are the most common sign of a recruitment scam.',
      },
    ],
  },
};

export function hubMetadata(id: ToolCategoryId): Metadata {
  const copy = HUB_COPY[id];
  return buildMetadata({
    title: copy.metaTitle,
    description: copy.metaDescription,
    path: getCategory(id).hubHref,
    keywords: copy.keywords,
  });
}
