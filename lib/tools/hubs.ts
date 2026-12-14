import type { Metadata } from 'next';
import { buildMetadata, shareImagePath, type FaqItem } from '@/app/seo';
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
    metaTitle: 'Free PDF & Word Tools Online: Edit, Convert | Eazitool',
    metaDescription:
      'Edit PDF and Word files, fill and sign forms, convert PDF to Word, scan paper to PDF, and merge, split or compress PDFs. Free, no signup, works on phones.',
    keywords: [
      'pdf tools online free',
      'edit pdf',
      'edit word document online',
      'pdf to word',
      'word to pdf',
      'scan to pdf',
      'audio to text',
      'merge pdf',
      'compress pdf',
      'sign pdf',
    ],
    heading: 'Free PDF & document tools',
    intro:
      'Everything you would take to a business centre: correct the text in a PDF or Word file, fill and sign forms, convert between PDF, Word and text, scan paper with your phone camera, turn a recording into typed notes, and join, split or shrink files for upload portals. Most of these tools run entirely in your browser, so your documents are never uploaded.',
    faqs: [
      {
        question: 'Do I need Adobe Acrobat or Microsoft Word to edit my documents?',
        answer:
          'No. The PDF Editor lets you double-click any line of a PDF and correct it, fill forms, sign and reorder pages, and the Word Editor opens a .docx so you can type into it and download it again. Both work in a modern browser, including on your phone.',
      },
      {
        question: 'How do I make a PDF small enough for a portal upload limit?',
        answer:
          'Use Compress PDF and choose the size the portal allows. Scanned documents shrink the most; text-only PDFs are usually already small.',
      },
      {
        question: 'Will a PDF converted to Word be editable?',
        answer:
          'Yes for PDFs that contain real text: headings, paragraphs, bullets and bold or italic styling come through as editable Word text. Scanned PDFs are pictures, so they are placed into Word as images.',
      },
    ],
  },
  images: {
    metaTitle: 'Free Image Tools: Compress, Resize, Convert | Eazitool',
    metaDescription:
      'Compress photos to an exact KB size for JAMB, NYSC and job portals, resize or enlarge them, and convert HEIC, PNG and WebP to JPG. Free, no signup.',
    keywords: ['image tools online', 'compress image to 20kb', 'resize photo', 'jpg to png', 'heic to jpg'],
    heading: 'Free image tools',
    intro:
      'Get photos ready for exam portals, visa forms and websites: hit an exact file size, change dimensions, convert formats and enlarge small images.',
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
      {
        question: 'Are my photos uploaded?',
        answer:
          'No. The Image Resizer and Image Converter run on your phone or computer, so your photos stay on your device and large camera photos work.',
      },
      {
        question: 'Do I need to install an app?',
        answer: 'No. Everything works in your phone’s browser, on Android and iPhone.',
      },
    ],
  },
  cv: {
    metaTitle: 'Free CV Tools: ATS CV Builder & Review | Eazitool',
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
      {
        question: 'What is an ATS and why does it matter?',
        answer:
          'An applicant tracking system is software many employers use to sort CVs before a person reads them. It reads the text of your CV and looks for the job’s keywords, so a clear layout and the right words decide whether you get seen.',
      },
      {
        question: 'Should I change my CV for every job?',
        answer:
          'Yes, for jobs you really want. CV Tailor rewrites your CV around one job advert’s keywords, using only experience you already have, and you can download it as PDF or Word.',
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
    image: shareImagePath(getCategory(id).hubHref.slice(1)),
    imageAlt: copy.heading,
  });
}
