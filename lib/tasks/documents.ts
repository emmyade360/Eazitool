import type { TaskPage } from './types';

const CONVERTER_PRIVACY =
  'The file is sent to our server only to convert it and is sent straight back; it is not stored. Files up to 4 MB are accepted.';
const SCANNER_ON_DEVICE = 'No. The photo is turned into a scan in your browser and never uploaded. It keeps working on a weak connection once the page has loaded.';

export const DOCUMENT_TASKS: TaskPage[] = [
  {
    slug: 'pdf-to-word',
    toolId: 'document-converter',
    preset: { from: 'pdf', to: 'docx' },
    heading: 'Convert PDF to Word',
    subtitle: 'Get an editable Word file from a PDF, so you can change it without retyping.',
    metaTitle: 'PDF to Word Converter Online Free | Editable DOCX | Eazitool',
    metaDescription: 'Convert a PDF into an editable Word (.docx) document with headings, bold text and bullet points kept. Free, no signup, files not stored.',
    keywords: ['pdf to word', 'convert pdf to word', 'pdf to docx', 'pdf to editable word', 'pdf to word free'],
    intro:
      'Use this when you have a CV, letter or form as a PDF and need to change it. Text, headings, bold and italic, bullet points and page breaks become real Word text. A scanned PDF has no text inside, so its pages are placed in the Word file as pictures.',
    steps: ['PDF → Word is already selected.', 'Choose your PDF.', 'Press Convert and download the Word file.', 'Open it and check the layout before you send it.'],
    faqs: [
      {
        question: 'Why is my Word file just pictures?',
        answer: 'The PDF was a scan, a photo of each page. A tool that reads text from pictures is coming; for now, retype or use the PDF Editor to change the scan directly.',
      },
      {
        question: 'Will the layout be exactly the same?',
        answer: 'Simple documents come out close. Columns, text boxes and unusual fonts may move, because PDF and Word store pages differently.',
      },
      { question: 'Is my file stored?', answer: CONVERTER_PRIVACY },
    ],
    related: ['word-to-pdf', 'edit-pdf-text', 'pdf-to-text'],
  },
  {
    slug: 'word-to-pdf',
    toolId: 'document-converter',
    preset: { from: 'docx', to: 'pdf' },
    heading: 'Convert Word to PDF',
    subtitle: 'Turn a .docx file into a PDF that looks the same on every phone and computer.',
    metaTitle: 'Word to PDF Converter Online Free | DOCX to PDF | Eazitool',
    metaDescription: 'Convert Word documents (.docx) to PDF for job and school portals that only accept PDF. Free, no signup, files not stored.',
    keywords: ['word to pdf', 'docx to pdf', 'convert word to pdf', 'word to pdf free', 'cv word to pdf'],
    intro:
      'Most portals ask for PDF because it looks the same everywhere and can’t be changed by accident. Convert your CV, letter or project here without needing Microsoft Word on your phone.',
    steps: ['Word → PDF is already selected.', 'Choose your .docx file.', 'Press Convert and download the PDF.'],
    faqs: [
      { question: 'Can I convert an old .doc file?', answer: 'Not yet; only .docx. Open the .doc in Word or Google Docs and save it as .docx first.' },
      { question: 'Will my fonts stay the same?', answer: 'Common fonts are matched closely. An unusual font may be replaced with a similar one, so check the PDF before you send it.' },
      { question: 'Is my file stored?', answer: CONVERTER_PRIVACY },
    ],
    related: ['pdf-to-word', 'compress-cv-pdf', 'merge-pdf-for-job-application'],
  },
  {
    slug: 'pdf-to-text',
    toolId: 'document-converter',
    preset: { from: 'pdf', to: 'txt' },
    heading: 'Copy all the text out of a PDF',
    subtitle: 'Get a PDF’s words as plain text you can paste anywhere.',
    metaTitle: 'PDF to Text Converter Online Free | Extract Text from PDF | Eazitool',
    metaDescription: 'Extract all the text from a PDF into a plain .txt file to paste into forms, messages or notes. Free, no signup, files not stored.',
    keywords: ['pdf to text', 'extract text from pdf', 'copy text from pdf', 'pdf to txt'],
    intro: 'Handy for pasting a PDF’s words into an online form, a message or your notes, without fighting with copy and paste page by page.',
    steps: ['PDF → Text is already selected.', 'Choose your PDF.', 'Press Convert and download the text file.'],
    faqs: [
      { question: 'Does it work on scanned PDFs?', answer: 'No, a scan is a picture with no text inside. Reading text from pictures is coming to the Document Scanner.' },
      { question: 'Is my file stored?', answer: CONVERTER_PRIVACY },
    ],
    related: ['pdf-to-word', 'extract-pages-from-pdf'],
  },
  {
    slug: 'text-to-word',
    toolId: 'document-converter',
    preset: { from: 'txt', to: 'docx' },
    heading: 'Turn a text file into a Word document',
    subtitle: 'Open plain notes in Word to format and share them.',
    metaTitle: 'Text to Word Converter Online Free | TXT to DOCX | Eazitool',
    metaDescription: 'Convert a plain .txt file into a Word document you can format, print and send. Free, no signup.',
    keywords: ['txt to docx', 'text to word', 'convert notepad to word', 'txt to word online'],
    intro: 'Notes typed in a phone notes app or Notepad become a Word document you can style, number and print.',
    steps: ['Text → Word is already selected.', 'Choose your .txt file.', 'Press Convert and download the Word file.'],
    faqs: [{ question: 'Is my file stored?', answer: CONVERTER_PRIVACY }],
    related: ['word-to-pdf', 'pdf-to-text'],
  },
  {
    slug: 'scan-document-to-pdf',
    toolId: 'document-scanner',
    heading: 'Scan a document to PDF with your phone',
    subtitle: 'Photograph the pages, straighten them and get a clean scanned PDF. No scanner needed.',
    metaTitle: 'Scan Document to PDF with Phone Free | Online Scanner | Eazitool',
    metaDescription: 'Turn phone photos of documents into a straight, clean, multi-page scanned PDF. Free, no app to install, nothing uploaded.',
    keywords: ['scan document to pdf', 'scan with phone', 'phone scanner online', 'photo to scanned pdf', 'scanner app without install'],
    intro:
      'Take a photo of each page, drag the four corners to the edges of the paper, and the page is straightened and cleaned into a crisp scan. Add as many pages as you need and get one PDF, ready to upload or send.',
    steps: [
      'Put the page on a dark, flat surface in good light.',
      'Take a photo or choose one from your gallery.',
      'Drag the corners to the edges of the paper and pick Scan (B&W), Grayscale or Color.',
      'Add the next page, then make the PDF and download it.',
    ],
    faqs: [
      { question: 'Which look should I choose?', answer: 'Scan (B&W) for typed or printed text: it is crisp and makes the smallest file. Grayscale or Color for documents with photos, stamps or coloured seals.' },
      { question: 'Do I need to install an app?', answer: 'No. It works in your phone’s browser.' },
      { question: 'Is my document uploaded?', answer: SCANNER_ON_DEVICE },
    ],
    related: ['scan-certificate-to-pdf', 'compress-pdf-to-1mb', 'merge-pdf-for-job-application', 'photo-to-pdf'],
  },
  {
    slug: 'scan-certificate-to-pdf',
    toolId: 'document-scanner',
    heading: 'Scan a certificate to PDF',
    subtitle: 'Get a clean, straight copy of your certificate or result for applications.',
    metaTitle: 'Scan Certificate to PDF with Phone | Free Online | Eazitool',
    metaDescription: 'Make a clean scanned PDF of a certificate, statement of result or ID with your phone camera. Free, nothing uploaded.',
    keywords: ['scan certificate to pdf', 'scan result with phone', 'certificate scanner online', 'scan o level result'],
    intro:
      'Applications often want a scanned copy of a certificate, a statement of result or an ID card. Photograph it, straighten it and save a clean PDF. Choose Color to keep stamps, seals and signatures visible.',
    steps: [
      'Lay the certificate flat in daylight, without shadows across it.',
      'Take the photo from straight above.',
      'Drag the corners to the certificate’s edges and pick Color.',
      'Make the PDF and download it. Compress it if the portal has a size limit.',
    ],
    faqs: [
      { question: 'Will the scan be accepted as an original?', answer: 'It is a copy, like any scan. Portals that ask for a scanned copy accept it; for verification, institutions still check the original.' },
      { question: 'Is my certificate uploaded?', answer: SCANNER_ON_DEVICE },
    ],
    related: ['scan-document-to-pdf', 'compress-pdf-to-500kb', 'merge-pdf-for-job-application'],
  },
  {
    slug: 'photo-to-pdf',
    toolId: 'document-scanner',
    heading: 'Convert photos to PDF',
    subtitle: 'Put one or more photos into a single PDF, straightened and cleaned.',
    metaTitle: 'Photo to PDF Converter Free | JPG to PDF on Phone | Eazitool',
    metaDescription: 'Turn photos or screenshots into one PDF, with each page straightened and cleaned. Free, no app, nothing uploaded.',
    keywords: ['photo to pdf', 'jpg to pdf', 'image to pdf', 'pictures to pdf', 'screenshot to pdf'],
    intro: 'Each photo becomes a page. Straighten the page by its corners and choose Color to keep it as it looks, or Scan (B&W) for clean text.',
    steps: ['Choose a photo.', 'Adjust the corners and pick a look.', 'Add the next photo, then make the PDF and download it.'],
    faqs: [
      { question: 'Can I put many photos in one PDF?', answer: 'Yes. Add as many pages as you need; they appear in the order you add them.' },
      { question: 'Are my photos uploaded?', answer: SCANNER_ON_DEVICE },
    ],
    related: ['scan-document-to-pdf', 'merge-pdf-files', 'heic-to-jpg'],
  },
];
