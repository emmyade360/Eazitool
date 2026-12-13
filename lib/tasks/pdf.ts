import type { TaskPage } from './types';

const PDF_ON_DEVICE = 'No. The PDF is processed in your browser on your phone or computer and never uploaded, so it also works on a weak connection once the page has loaded.';

function compressPdfTo(target: '500kb' | '1mb' | '2mb', label: string, use: string): TaskPage {
  return {
    slug: `compress-pdf-to-${target}`,
    toolId: 'pdf-compress',
    preset: { target },
    heading: `Compress a PDF to under ${label}`,
    subtitle: `Shrink a scanned or large PDF below ${label} for upload portals and email.`,
    metaTitle: `Compress PDF to ${label} Online Free | Reduce PDF Size | Eazitool`,
    metaDescription: `Reduce a PDF to under ${label} for application portals and email. Scans shrink the most. Free, in your browser, nothing uploaded.`,
    keywords: [`compress pdf to ${label.toLowerCase()}`, `reduce pdf size to ${label.toLowerCase()}`, `pdf under ${label.toLowerCase()}`, 'compress scanned pdf'],
    intro: `${use} Scanned PDFs (pictures of pages) shrink the most: Strong mode redraws each page at the quality that fits under ${label}. PDFs with real text, like a CV typed in Word, are usually small already; Safe mode trims them without touching the text.`,
    steps: [
      'Choose your PDF.',
      'The tool checks whether it is a scan or has real text and picks the right mode.',
      `For a scan, "Under ${label}" is already selected. Press Compress PDF.`,
      'Download it and check the size shown before you upload it.',
    ],
    faqs: [
      {
        question: `Why didn’t my PDF get under ${label}?`,
        answer:
          'A PDF with many pages may not fit at a readable quality. Remove pages the portal doesn’t need with Split PDF first, then compress again.',
      },
      {
        question: 'Will my CV still be readable by employers’ systems?',
        answer:
          'Use Safe mode for a CV: it keeps the text selectable. Strong mode turns pages into pictures, which applicant tracking systems can’t read, and the tool warns you before doing that to a PDF with text.',
      },
      { question: 'Is my PDF uploaded?', answer: PDF_ON_DEVICE },
    ],
    related: ['compress-pdf-to-500kb', 'compress-pdf-to-1mb', 'compress-pdf-to-2mb', 'extract-pages-from-pdf', 'scan-document-to-pdf'].filter(
      (slug) => slug !== `compress-pdf-to-${target}`,
    ),
  };
}

export const PDF_TASKS: TaskPage[] = [
  compressPdfTo('500kb', '500KB', 'Many school and job portals limit each document to 500KB.'),
  compressPdfTo('1mb', '1MB', '1MB is a common limit for certificates and supporting documents on application portals.'),
  compressPdfTo('2mb', '2MB', '2MB is a common limit for attachments on job and admission forms.'),
  {
    slug: 'compress-cv-pdf',
    toolId: 'pdf-compress',
    heading: 'Compress a CV PDF without breaking it',
    subtitle: 'Make your CV smaller while employers’ software can still read every word.',
    metaTitle: 'Compress CV PDF Without Losing Text | ATS Safe | Eazitool',
    metaDescription:
      'Reduce your CV PDF’s size while keeping its text readable for applicant tracking systems (ATS). Free, in your browser, nothing uploaded.',
    keywords: ['compress cv pdf', 'reduce resume pdf size', 'compress pdf keep text', 'ats friendly pdf compress'],
    intro:
      'Many employers screen CVs with software that reads the text in the PDF. Some compressors turn pages into pictures, and then the software sees a blank CV. Safe mode keeps your text as text and only trims what can be trimmed.',
    steps: [
      'Choose your CV PDF.',
      'Safe mode is selected automatically because the CV has text.',
      'Press Compress PDF and download.',
      'Open the result and try selecting a line of text: if you can select it, software can read it.',
    ],
    faqs: [
      {
        question: 'My CV is still too big after Safe mode. What now?',
        answer:
          'Large CVs are usually large because of a big photo or embedded fonts. Make the CV again with a smaller photo, or export it from Word with "Minimum size". Avoid Strong mode for a CV.',
      },
      { question: 'Is my CV uploaded?', answer: PDF_ON_DEVICE },
    ],
    related: ['compress-pdf-to-500kb', 'check-cv-ats-score', 'merge-pdf-for-job-application'],
  },
  {
    slug: 'merge-pdf-files',
    toolId: 'pdf-merge',
    heading: 'Merge PDF files into one',
    subtitle: 'Join several PDFs into a single file in the order you choose.',
    metaTitle: 'Merge PDF Files Online Free | Combine PDFs into One | Eazitool',
    metaDescription: 'Combine two or more PDFs into one document, in your chosen order. Free, no signup, files never leave your device.',
    keywords: ['merge pdf', 'combine pdf files into one', 'join pdf online free', 'merge pdf on phone'],
    intro: 'Choose all the PDFs at once or add them one by one, put them in the right order with the up and down buttons and download one combined PDF. Nothing is uploaded, so private documents stay on your device.',
    steps: ['Choose your PDFs.', 'Use the up and down buttons to put them in order.', 'Press Merge and download the combined PDF.'],
    faqs: [
      { question: 'Can I merge PDFs on my phone?', answer: 'Yes. It works in the browser on Android and iPhone; no app is needed.' },
      { question: 'Can I add photos too?', answer: 'Turn photos into a PDF with the Document Scanner first, then merge that PDF with the others.' },
      { question: 'Are my files uploaded?', answer: PDF_ON_DEVICE },
    ],
    related: ['merge-pdf-for-job-application', 'extract-pages-from-pdf', 'compress-pdf-to-2mb', 'scan-document-to-pdf'],
  },
  {
    slug: 'merge-pdf-for-job-application',
    toolId: 'pdf-merge',
    heading: 'Combine your CV, letter and certificates into one PDF',
    subtitle: 'For applications that allow only one upload: one tidy file, in the right order.',
    metaTitle: 'Combine CV and Certificates into One PDF | Job Application | Eazitool',
    metaDescription:
      'Put your application letter, CV and certificates into a single PDF for a job or scholarship portal that takes one file. Free, nothing uploaded.',
    keywords: ['combine cv and certificates into one pdf', 'merge documents for job application', 'one pdf for application', 'merge certificates pdf'],
    intro:
      'Many job and scholarship portals give you one upload box. Put everything in one PDF in the order a reader expects: application letter, CV, then certificates from highest to lowest.',
    steps: [
      'Have each document as a PDF. Photograph paper certificates with the Document Scanner to get PDFs.',
      'Choose all the PDFs here.',
      'Put them in order: letter, CV, degree, then other certificates.',
      'Merge and download. If the portal has a size limit, compress the result.',
    ],
    faqs: [
      {
        question: 'The combined file is too big for the portal.',
        answer: 'Compress it with Compress PDF. Scanned certificates shrink a lot; choose Safe mode if the portal’s software needs to read your CV text.',
      },
      { question: 'Are my documents uploaded?', answer: PDF_ON_DEVICE },
    ],
    related: ['scan-document-to-pdf', 'compress-pdf-to-1mb', 'write-application-letter', 'merge-pdf-files'],
  },
  {
    slug: 'extract-pages-from-pdf',
    toolId: 'pdf-split',
    heading: 'Extract pages from a PDF',
    subtitle: 'Save just the pages you need as a new PDF.',
    metaTitle: 'Extract Pages from PDF Online Free | Split PDF | Eazitool',
    metaDescription: 'Pull out one page or a range of pages from a PDF and save them as a new file. Free, in your browser, nothing uploaded.',
    keywords: ['extract pages from pdf', 'split pdf', 'save one page of pdf', 'separate pdf pages'],
    intro:
      'Useful when a portal wants one page of a long document, such as the result page of a transcript or the data page of a form. Type the pages you want, like 1-3, 5, and they are saved in that order.',
    steps: ['Choose your PDF.', 'Type the pages, for example 2 or 1-3, 5, 8-10.', 'Press Split and download the new PDF.'],
    faqs: [
      { question: 'Can I change the page order?', answer: 'Yes. Pages are saved in the order you type them, so 3, 1, 2 puts page 3 first.' },
      { question: 'Is my PDF uploaded?', answer: PDF_ON_DEVICE },
    ],
    related: ['merge-pdf-files', 'delete-pages-from-pdf', 'compress-pdf-to-500kb'],
  },
  {
    slug: 'sign-pdf',
    toolId: 'pdf-editor',
    preset: { tool: 'sign' },
    heading: 'Sign a PDF',
    subtitle: 'Draw your signature, or use a photo of it, and place it on any page. No printing or scanning.',
    metaTitle: 'Sign PDF Online Free | Add Signature to PDF | Eazitool',
    metaDescription: 'Add your signature to a PDF form, offer letter or contract on your phone or computer. Free, no signup, the file never leaves your device.',
    keywords: ['sign pdf online free', 'add signature to pdf', 'sign pdf on phone', 'electronic signature pdf'],
    intro: 'Open the PDF, draw your signature with your finger or mouse, or upload a photo of it signed on white paper, then drag it to the line and resize it. You download a new PDF with the signature on the page.',
    steps: ['Choose your PDF. The Sign tool opens straight away.', 'Draw your signature, or upload a photo of it.', 'Place it on the signature line and resize it.', 'Download the signed PDF.'],
    faqs: [
      {
        question: 'Is a signature added this way legally valid?',
        answer: 'It is accepted for most everyday forms and letters. For contracts with legal weight, check what the other side requires; some ask for a certified digital signature or a wet signature.',
      },
      { question: 'Is my document uploaded?', answer: PDF_ON_DEVICE },
    ],
    related: ['fill-pdf-form', 'edit-pdf-text', 'merge-pdf-for-job-application'],
  },
  {
    slug: 'fill-pdf-form',
    toolId: 'pdf-editor',
    preset: { tool: 'fill' },
    heading: 'Fill in a PDF form',
    subtitle: 'Type into the boxes and tick the checkboxes of any PDF form, then download it.',
    metaTitle: 'Fill PDF Form Online Free | Type on PDF | Eazitool',
    metaDescription: 'Fill in admission, bank and visa forms that come as PDFs: type into fields, tick boxes, add text anywhere. Free, nothing uploaded.',
    keywords: ['fill pdf form online', 'type on pdf', 'fill pdf on phone', 'tick box in pdf'],
    intro:
      'Forms with real fields are detected, so you just type into them. Forms that are only a printed page still work: tap where you need to write with the Fill tool, and use Tick for boxes. No printing, writing by hand and scanning again.',
    steps: ['Choose the PDF form.', 'With Fill selected, type into each field, or tap the page to write where there are no fields.', 'Choose Tick and tap the boxes you need.', 'Download the filled form.'],
    faqs: [
      { question: 'The form is a scan with no boxes to click. Can I still fill it?', answer: 'Yes. Use Fill and tap on each line to type there, and Tick for check boxes.' },
      { question: 'Can I sign it too?', answer: 'Yes, the Sign tool is in the same editor.' },
      { question: 'Is my form uploaded?', answer: PDF_ON_DEVICE },
    ],
    related: ['sign-pdf', 'edit-pdf-text', 'compress-pdf-to-1mb'],
  },
  {
    slug: 'edit-pdf-text',
    toolId: 'pdf-editor',
    preset: { tool: 'edit' },
    heading: 'Edit the text in a PDF',
    subtitle: 'Fix a name, date or typo in a PDF without the original Word file.',
    metaTitle: 'Edit PDF Text Online Free | Change Words in a PDF | Eazitool',
    metaDescription: 'Change existing text in a PDF in a matching font size and style, without Adobe Acrobat. Free, no signup, the file stays on your device.',
    keywords: ['edit pdf text', 'change text in pdf', 'edit pdf without adobe', 'correct pdf typo'],
    intro: 'Tap any line and it becomes an editable box in a matching size and style. When you download, the old words are covered and your new words sit in their place.',
    steps: ['Choose your PDF. Edit text is already on.', 'Tap the line you want to change and type.', 'Download the corrected PDF.'],
    faqs: [
      {
        question: 'Why can’t I edit the text in my PDF?',
        answer: 'A scanned PDF is a picture of a page, with no real text inside. Cover the old words with White-out, then tap there with Fill to type the new words.',
      },
      { question: 'Is my PDF uploaded?', answer: PDF_ON_DEVICE },
    ],
    related: ['fill-pdf-form', 'sign-pdf', 'pdf-to-word'],
  },
  {
    slug: 'delete-pages-from-pdf',
    toolId: 'pdf-editor',
    heading: 'Delete, rotate or reorder PDF pages',
    subtitle: 'Remove blank or wrong pages, turn sideways pages upright and fix the order.',
    metaTitle: 'Delete Pages from PDF Online Free | Rotate & Reorder | Eazitool',
    metaDescription: 'Remove unwanted pages, rotate sideways pages and rearrange a PDF on your phone or computer. Free, nothing uploaded.',
    keywords: ['delete pages from pdf', 'rotate pdf page', 'reorder pdf pages', 'remove blank page pdf'],
    intro: 'Open the PDF and use the buttons above each page to delete it, rotate it, move it up or down, duplicate it or add a blank page after it. Then download the fixed PDF.',
    steps: ['Choose your PDF.', 'Use the buttons above a page to delete, rotate or move it.', 'Download the new PDF.'],
    faqs: [
      { question: 'Can I keep only some pages instead?', answer: 'Yes. Extract pages from a PDF saves just the pages you type, in the order you type them.' },
      { question: 'Is my PDF uploaded?', answer: PDF_ON_DEVICE },
    ],
    related: ['extract-pages-from-pdf', 'merge-pdf-files', 'edit-pdf-text'],
  },
];
