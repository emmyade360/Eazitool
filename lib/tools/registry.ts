import type { Metadata } from 'next';
import { buildMetadata, shareImagePath } from '@/app/seo';
import type {
  CategoryDef,
  ToolCategoryId,
  ToolDef,
  ToolTile,
} from './types';

/**
 * Sections shown in the sidebar, the mobile tab bar, the /tools directory and
 * the category hub pages. Order here is display order.
 */
export const CATEGORIES: CategoryDef[] = [
  {
    id: 'pdf',
    label: 'PDF & Documents',
    shortLabel: 'PDF & Docs',
    icon: 'cat-pdf',
    color: 'rose',
    order: 1,
    hubHref: '/pdf-tools',
    description: 'Edit PDFs and Word documents, convert, scan, merge, split and compress them in your browser.',
  },
  {
    id: 'images',
    label: 'Image Tools',
    shortLabel: 'Image',
    icon: 'cat-image',
    color: 'emerald',
    order: 2,
    hubHref: '/image-tools',
    description: 'Convert, resize, enlarge and compress photos to an exact KB size.',
  },
  {
    id: 'cv',
    label: 'CV Tools',
    shortLabel: 'CV',
    icon: 'cat-cv',
    color: 'violet',
    order: 3,
    hubHref: '/cv-tools',
    description: 'Build an ATS-ready CV, get it reviewed, tailor it to a job and write the cover letter.',
  },
];

export const TOOLS: ToolDef[] = [
  {
    id: 'pdf-editor',
    href: '/tools/pdf-editor',
    category: 'pdf',
    title: 'PDF Editor',
    shortDescription: 'Open any PDF to read, edit text, fill forms, sign, annotate and download.',
    runtime: 'client',
    onDevice: true,
    badges: ['NEW'],
    icon: 'file-pen',
    status: 'live',
    popular: true,
    sitemap: { priority: 0.9, changeFrequency: 'weekly' },
    seo: {
      metaTitle: 'Free PDF Editor Online: Edit Text, Fill & Sign | Eazitool',
      metaDescription:
        'Edit PDF text, fill forms, add text, images and signatures, highlight, white out and reorder pages — free, no signup, and your file never leaves your device.',
      keywords: [
        'pdf editor online free',
        'edit pdf text',
        'fill pdf form online',
        'sign pdf free',
        'add text to pdf',
        'white out pdf',
        'sign pdf online free',
        'add signature to pdf',
        'fill and sign pdf',
        'edit pdf without adobe',
        'pdf editor nigeria',
      ],
      overview:
        'Open a PDF and work on it like a document: change existing text, type on any page, tick boxes and fill in form fields, add your signature or a photo, highlight, draw, cover up mistakes and rearrange, rotate or delete pages. Everything happens in your browser — the file is never uploaded — and you download a new PDF when you are done. Ideal for admission forms, NYSC and bank documents, visa forms and contracts that arrive as PDFs.',
      steps: [
        'Open your PDF from your phone or computer.',
        'To correct existing text, double-click the line and type over it.',
        'Fill in form fields, add text, sign, highlight or white out mistakes with the tools.',
        'Reorder, rotate or delete pages if you need to.',
        'Download your edited PDF.',
      ],
      faqs: [
        {
          question: 'Can I change the text that is already in the PDF?',
          answer:
            'Yes. Choose Edit text and click any line: it becomes an editable box in a matching size and style, and the original text underneath is covered with the page colour when you save. Scanned PDFs are pictures of text, so their words cannot be edited this way — use Add text and White-out instead.',
        },
        {
          question: 'Is my PDF uploaded to a server?',
          answer:
            'No. The editor reads, renders and saves the PDF entirely inside your browser, so confidential documents stay on your device and it keeps working on a slow or offline connection once the page has loaded.',
        },
        {
          question: 'Can I fill in PDF forms?',
          answer:
            'Yes. Fillable fields — text boxes, tick boxes, radio buttons and drop-downs — are detected automatically and you type straight into them. For forms without fields, use Add text and the tick tool to write on the page.',
        },
        {
          question: 'Does it work with password-protected PDFs?',
          answer:
            'If you know the password, enter it when asked and the editor opens the file. The PDF you download is saved without the password.',
        },
        {
          question: 'Is there a file size or page limit?',
          answer:
            'There is no upload limit because nothing is uploaded. Very large files (hundreds of pages) depend on your device memory; pages are drawn only as you scroll to keep it fast on phones.',
        },
      ],
      relatedToolIds: ['pdf-merge', 'pdf-compress', 'document-converter'],
    },
  },
  {
    id: 'doc-editor',
    href: '/tools/doc-editor',
    category: 'pdf',
    title: 'Doc Editor',
    shortDescription: 'Open a Word document, type your changes on the page and download it again.',
    runtime: 'client',
    onDevice: true,
    badges: ['NEW'],
    icon: 'doc-pen',
    status: 'live',
    popular: true,
    sitemap: { priority: 0.9, changeFrequency: 'weekly' },
    seo: {
      metaTitle: 'Edit Word Documents Online Free, No Word Needed | Eazitool',
      metaDescription:
        'Open a .docx file and edit it like Microsoft Word: fix mistakes, change fonts, add tables and pictures, then download Word or PDF. Free, nothing uploaded.',
      keywords: [
        'edit word document online',
        'docx editor online free',
        'edit docx without microsoft word',
        'word editor online',
        'open docx file online',
        'edit word document on phone',
        'free word processor online',
      ],
      overview:
        'Open a Word (.docx) file and it appears page by page, the way it looks in Microsoft Word. Click anywhere and type to correct a name, a date or a whole paragraph; change fonts, bold, lists, alignment and spacing; add tables, pictures and page breaks; then download it as a Word file or a PDF. Only the paragraphs you change are rewritten, so headers, footers, logos and styles from the original stay as they were. The document never leaves your device.',
      steps: [
        'Open a Word (.docx) file.',
        'Click where you want to change something and type.',
        'Use the toolbar for fonts, lists, alignment, tables and pictures.',
        'Download it as a Word file or as a PDF.',
      ],
      faqs: [
        {
          question: 'Do I need Microsoft Word or a Microsoft account?',
          answer:
            'No. The editor opens .docx files in your browser on a phone or computer and saves them back as .docx, which Word, Google Docs and WPS all open.',
        },
        {
          question: 'Will my document keep its layout?',
          answer:
            'Yes. Pages, margins, fonts, tables, pictures, headers and footers are kept. When you download, only the paragraphs you changed are rewritten and the rest of the file is copied from your original.',
        },
        {
          question: 'Is my document uploaded?',
          answer:
            'No. The file is opened and saved inside your browser. To show and embed Word fonts such as Calibri and Times New Roman, the editor downloads free look-alike fonts; for a PDF, only the set of letters your document uses is sent to fetch them, never your text.',
        },
        {
          question: 'Can I open an old .doc file or a PDF?',
          answer:
            'Old .doc files need to be saved as .docx first (Word, Google Docs and WPS can do this). For a PDF, use the PDF Editor to correct its text directly, or the Document Converter to turn it into Word.',
        },
        {
          question: 'Can I download it as a PDF?',
          answer: 'Yes. Choose Download PDF: the PDF is made on your phone or computer, looks like the pages on screen, and its text stays selectable, so job portals and ATS software can read it.',
        },
      ],
      relatedToolIds: ['pdf-editor', 'document-converter', 'audio-to-document'],
    },
  },
  {
    id: 'cv-builder',
    href: '/tools/cv-builder',
    category: 'cv',
    title: 'ATS CV Builder',
    shortDescription: 'Fill in your details, pick from 100 designs, download PDF or Word.',
    runtime: 'server',
    icon: 'file-user',
    status: 'live',
    seo: {
      metaTitle: 'Free ATS CV Builder: 100 Designs, PDF & Word | Eazitool',
      metaDescription:
        'Build an ATS-friendly CV in minutes: fill in your details, choose from 100 designs, and download it as PDF or Word. Free, no signup, no watermark.',
      keywords: [
        'ATS resume builder',
        'free CV maker',
        'job application',
        'resume builder online',
        'ATS friendly CV',
        'CV templates',
        'create CV for job',
      ],
      overview:
        'Most employers screen applications with an applicant tracking system before a person ever reads them. This builder produces a clean, single-column CV with standard section headings and parseable text, so your experience survives that first automated pass. Fill in your details once, then try any of 100 designs (minimal, corporate, creative, technical, graduate and more) and download the one you like as PDF or DOCX. What you type is what appears: nothing is rewritten or invented. It is free and needs no signup.',
      steps: [
        'Fill in your details: contacts, work experience, education and skills.',
        'Press Choose a design and browse 100 designs, each showing your own CV.',
        'Pick the one you like and check the full preview.',
        'Download your CV as PDF or Word.',
      ],
      faqs: [
        {
          question: 'What does ATS-friendly actually mean?',
          answer:
            'An applicant tracking system reads your CV as plain text. Multi-column layouts, text inside images, tables and unusual fonts often come out scrambled or blank. An ATS-friendly CV uses a single column, standard headings like Experience and Education, and real selectable text.',
        },
        {
          question: 'Is the CV builder free?',
          answer:
            'Yes. Every tool on Eazitool is free with no signup and no watermark on your export.',
        },
        {
          question: 'Should I export as PDF or DOCX?',
          answer:
            'PDF is the safer default because it preserves layout everywhere. Use DOCX only when a job portal specifically asks for an editable Word document.',
        },
        {
          question: 'Can I add a passport photo to my CV?',
          answer:
            'Yes, adding a photo is optional. Many Nigerian employers accept one; for jobs abroad, especially in the UK, US and Canada, leave it out because photos are usually not expected.',
        },
      ],
      relatedToolIds: ['roast-cv', 'document-converter'],
    },
  },
  {
    id: 'roast-cv',
    href: '/tools/roast-cv',
    category: 'cv',
    title: 'Roast My CV',
    shortDescription: 'A blunt ATS review of your CV, with AI-suggested fixes.',
    runtime: 'server',
    badges: ['ROAST'],
    icon: 'flame',
    status: 'live',
    seo: {
      metaTitle: 'Roast My CV: Free ATS CV Review and Score | Eazitool',
      metaDescription:
        'Upload your CV for a blunt ATS review and score, then let AI rewrite it with the right keywords and download the improved CV as PDF or Word. Free, no signup.',
      keywords: [
        'CV review',
        'improve my CV',
        'AI CV rewrite',
        'resume roast',
        'free ATS check',
        'resume score',
        'CV feedback',
        'ATS resume checker',
      ],
      overview:
        'Upload a CV and get an ATS score plus a direct list of what is holding it back — missing keywords, vague bullet points, formatting an automated parser will choke on. Then press Improve my CV: AI rewrites weak bullet points, works in the keywords recruiters search for where your experience supports them, fixes the issues found and cleans up the formatting, and you download the finished CV as PDF or Word, or open it in the Doc Editor to adjust it.',
      steps: [
        'Upload your CV.',
        'Read your ATS score and the list of what is holding it back.',
        'Press Improve my CV to have it rewritten with the keywords your experience supports.',
        'Download the improved CV as PDF or Word, or open it in the Doc Editor.',
      ],
      faqs: [
        {
          question: 'How is the score calculated?',
          answer:
            'It combines parseability (can an ATS read the file at all), structure (are standard sections present), and content quality (do bullet points show measurable results rather than list duties).',
        },
        {
          question: 'Do you keep my CV?',
          answer:
            'No. The file is processed to produce your review and is never written to disk or a database.',
        },
        {
          question: 'Is Roast My CV free?',
          answer:
            'Yes. The review, the score and the improved CV are free, with no signup and no watermark.',
        },
      ],
      relatedToolIds: ['cv-builder', 'document-converter'],
    },
  },
  {
    id: 'document-converter',
    href: '/tools/document-converter',
    category: 'pdf',
    title: 'Document Converter',
    shortDescription: 'Convert between PDF, Word and text in any direction.',
    runtime: 'server',
    icon: 'file-output',
    status: 'live',
    seo: {
      metaTitle: 'PDF to Word & Word to PDF Converter, Free | Eazitool',
      metaDescription:
        'Convert PDF to Word, Word to PDF, PDF to text and text to PDF in one place. Editable Word output, nothing stored. Free, no signup, works on your phone.',
      keywords: [
        'document converter',
        'PDF to Word',
        'Word to PDF',
        'PDF to DOCX',
        'DOCX to PDF',
        'PDF to text',
        'text to PDF',
        'Word to text',
        'convert PDF to editable document',
        'free PDF to DOCX converter',
      ],
      overview:
        'Convert documents between PDF, Word and plain text. Useful when a job portal insists on one format and you only have the other. Files are converted and streamed straight back — nothing is stored.',
      steps: [
        'Upload your PDF, Word or text file.',
        'Choose what to convert it to.',
        'Download the converted file.',
      ],
      faqs: [
        {
          question: 'Which conversions can I do?',
          answer:
            'All of them between PDF, Word (DOCX) and plain text: PDF to Word, Word to PDF, PDF to text, text to PDF, Word to text and text to Word. Pick the file, choose what it should become, and download.',
        },
        {
          question: 'Will my formatting survive the conversion?',
          answer:
            'Simple documents convert cleanly. Complex layouts with columns, text boxes or unusual fonts may shift, because PDF and DOCX describe pages in fundamentally different ways. Always check the result before sending it.',
        },
        {
          question: 'Is the Word file editable after converting a PDF?',
          answer:
            'Yes. Text, headings, bold and italic styling, bullet points and page breaks are rebuilt as real Word text you can edit. A scanned PDF is different: it contains pictures of pages with no text, so each page is placed in the Word file as an image instead.',
        },
        {
          question: 'Is there a file size limit?',
          answer: 'Yes, uploads are capped at 4 MB per file.',
        },
      ],
      relatedToolIds: ['cv-builder', 'image-converter'],
    },
  },
  {
    id: 'image-converter',
    href: '/tools/image-converter',
    category: 'images',
    title: 'Image Converter',
    shortDescription: 'Convert any image to JPG, PNG, WebP, AVIF, GIF, TIFF or HEIF.',
    // Runs on the device; only HEIF output and very old browsers use the server.
    runtime: 'hybrid',
    onDevice: true,
    icon: 'image-convert',
    status: 'live',
    seo: {
      metaTitle: 'Image Converter: HEIC, PNG, WebP to JPG Free | Eazitool',
      metaDescription:
        'Convert any image to JPG, PNG, WebP, AVIF, GIF, TIFF or HEIF in one place — PNG to JPG, JPG to PNG, WebP to JPG, HEIC to JPG and more. Free, no signup.',
      keywords: [
        'image converter',
        'png to jpg',
        'jpg to png',
        'webp to jpg',
        'jpg to webp',
        'png to webp',
        'heic to jpg',
        'avif to jpg',
        'convert image to jpg',
        'image format converter',
        'free image converter',
      ],
      overview:
        'One converter for every common format: pick any image — JPG, PNG, WebP, AVIF, GIF, TIFF, HEIC/HEIF or SVG — and choose what it should become. HEIC photos straight from an iPhone are a common upload blocker; converting them to JPG fixes most portal rejections.',
      steps: [
        'Choose your photo: JPG, PNG, WebP, AVIF, GIF, TIFF, HEIC or SVG.',
        'Pick the format you need, such as JPG for most upload portals.',
        'Download the converted image.',
      ],
      faqs: [
        {
          question: 'Which formats can I convert between?',
          answer:
            'Upload JPG, PNG, WebP, AVIF, GIF, TIFF, HEIC/HEIF or SVG and convert it to JPG, PNG, WebP, AVIF, GIF, TIFF or HEIF. That covers PNG to JPG, JPG to PNG, WebP to JPG, HEIC to JPG, image to WebP and every other pair.',
        },
        {
          question: 'Which format should I upload to a job or exam portal?',
          answer:
            'JPG for photographs and PNG for anything with text or sharp edges. Both are accepted essentially everywhere. WebP and AVIF are smaller but still rejected by some older portals.',
        },
        {
          question: 'Does converting lose quality?',
          answer:
            'Converting to PNG or TIFF is lossless. Converting to JPG, WebP, AVIF or HEIF re-compresses the image, so quality drops slightly — raise the quality setting if it matters.',
        },
        {
          question: 'Is my photo uploaded? Is there a size limit?',
          answer:
            'Conversion runs on your phone or computer, so the photo is not uploaded and large camera photos work. Only HEIF output is made on our server, for photos under 4 MB. Location data (GPS) is removed and sideways phone photos come out upright.',
        },
      ],
      relatedToolIds: ['image-resizer', 'pdf-compress'],
    },
  },
  {
    id: 'image-resizer',
    href: '/tools/image-resizer',
    category: 'images',
    title: 'Image Resizer',
    shortDescription: 'Resize, enlarge, or compress a photo to an exact KB size.',
    runtime: 'hybrid',
    onDevice: true,
    icon: 'scaling',
    status: 'live',
    popular: true,
    seo: {
      metaTitle: 'Resize & Compress Photo to 20KB, 50KB Free | Eazitool',
      metaDescription:
        'Compress a photo to an exact size like 20KB, 50KB or 100KB for JAMB, NYSC and job portals, resize it to exact pixels or enlarge it up to 4x. Free.',
      keywords: [
        'resize image online',
        'image resizer',
        'resize image to exact size',
        'compress image to 50kb',
        'compress image to 20kb',
        'compress image to 100kb',
        'reduce image size in kb',
        'reduce image size for jamb',
        'nysc passport photo size',
        'image enlarger',
        'enlarge image without pixelation',
        'upscale image online',
        'increase image resolution',
        'photo resizer online',
      ],
      overview:
        'Three jobs in one tool. Resize changes the pixel size, with control over how the image fits the box. Enlarge makes a small image up to 4x bigger with high-quality resampling. Compress to KB shrinks a photo until it fits an exact limit such as 50KB — the rule JAMB, NYSC and most recruitment portals enforce. All three run on your device and accept iPhone HEIC photos.',
      steps: [
        'Choose your photo (iPhone HEIC photos work too).',
        'Pick a tab: Resize, Enlarge or Compress to KB.',
        'Enter what you need, for example 600 × 600 pixels or 50 KB.',
        'Download the new photo.',
      ],
      faqs: [
        {
          question: 'How do I compress a photo to 50KB for JAMB or NYSC?',
          answer:
            'Open Image Resizer, choose Compress to KB, pick 50KB (or type the exact limit the portal shows) and press Compress. The tool finds the highest quality that fits, only shrinking the dimensions if it has to.',
        },
        {
          question: 'Can I make a small image bigger?',
          answer:
            'Yes — choose Enlarge and pick 2x, 3x or 4x. It uses Lanczos resampling, which keeps edges cleaner than a plain stretch, but it cannot invent detail the original never captured.',
        },
        {
          question: 'What is the difference between Cover and Contain?',
          answer:
            'Cover fills the whole box and crops whatever overflows. Contain fits the entire image inside the box and pads the leftover space. Use Cover for profile photos and Contain when nothing may be cut off.',
        },
        {
          question: 'Is my photo uploaded?',
          answer:
            'No. Resize, Enlarge and Compress to KB all run on your device, so the photo never leaves it and big camera photos work. Location data (GPS) is removed and sideways phone photos come out upright. Only very old browsers fall back to our server, for photos under 4 MB, which are not kept.',
        },
      ],
      relatedToolIds: ['image-converter', 'document-scanner', 'pdf-compress'],
    },
  },
  {
    id: 'cover-letter-generator',
    href: '/tools/cover-letter-generator',
    category: 'cv',
    title: 'Application Letter Generator',
    shortDescription: 'Create a formal Nigerian-format application letter.',
    // The letter can be written and exported offline; AI tailoring needs a connection.
    runtime: 'hybrid',
    icon: 'mail',
    status: 'live',
    seo: {
      metaTitle: 'Application Letter Generator, Nigerian Format | Eazitool',
      metaDescription:
        'Generate a properly formatted application letter — addresses, salutation, subject line and closing — ready to print or export as PDF. Free.',
      keywords: ['application letter format nigeria', 'cover letter generator', 'application for the post of'],
      overview:
        'Fill in the employer, role and your details to produce a formal application letter in the layout Nigerian employers expect, ready to export as PDF alongside your CV.',
      steps: [
        'Enter your name, contact details and relevant background.',
        'Enter the position and the employer’s name and address.',
        'Paste the job post and generate your letter.',
        'Edit the letter if you want, then download it as a PDF.',
      ],
      faqs: [
        {
          question: 'What format do Nigerian application letters use?',
          answer:
            'A formal letter with your address and date at the top right, the employer’s address on the left, a subject line naming the post, and a respectful closing — which is exactly the structure this tool produces.',
        },
        {
          question: 'Can I change the letter before I download it?',
          answer:
            'Yes. The letter appears in an editable box, so you can change any word before you download the PDF.',
        },
        {
          question: 'Is the letter written by AI?',
          answer:
            'Yes. AI writes the body of the letter from your background and the job post. Read it and correct anything that is not true about you before you send it.',
        },
      ],
      relatedToolIds: ['cv-builder', 'roast-cv'],
    },
  },
  {
    id: 'document-scanner',
    href: '/tools/document-scanner',
    category: 'pdf',
    title: 'Document Scanner',
    shortDescription: 'Turn a phone photo of a document into a clean scanned PDF.',
    runtime: 'client',
    onDevice: true,
    icon: 'scan-line',
    status: 'live',
    seo: {
      metaTitle: 'Free Document Scanner: Phone Photo to PDF | Eazitool',
      metaDescription:
        'Photograph a certificate, form or receipt with your phone and get a straight, clean scanned PDF. Several pages in one file. Free, nothing uploaded.',
      keywords: ['scan document with phone', 'photo to pdf scanner', 'scan certificate online'],
      overview:
        'Photograph a certificate or form, straighten it by dragging the corners, and export a clean black-and-white scan as PDF — without a scanner or an app install.',
      steps: [
        'Take a photo of the document. On a phone this opens your camera.',
        'Drag the four handles to the corners of the page.',
        'Choose Scan (black and white), Grayscale or Color.',
        'Add more pages if you need to, then download the PDF.',
      ],
      faqs: [
        {
          question: 'Do I need to install an app?',
          answer: 'No. The scanner runs in your browser and works offline once loaded.',
        },
        {
          question: 'Can I scan several pages into one PDF?',
          answer:
            'Yes. After the first page, add the next page and repeat. All the pages are saved in one PDF.',
        },
        {
          question: 'Is my photo uploaded?',
          answer:
            'No. Straightening, cleaning and making the PDF all happen on your device, so the document never leaves your phone.',
        },
        {
          question: 'The scanned PDF is too big for the portal. What do I do?',
          answer:
            'Open it in Compress PDF and choose the size the portal allows, such as under 500KB or 1MB.',
        },
      ],
      relatedToolIds: ['audio-to-document', 'doc-editor', 'pdf-compress', 'pdf-merge'],
    },
  },
  {
    id: 'audio-to-document',
    href: '/tools/audio-to-document',
    category: 'pdf',
    title: 'Audio to Document',
    shortDescription: 'Record or upload a lecture, meeting or voice note and get typed, organised notes.',
    runtime: 'server',
    badges: ['NEW'],
    icon: 'audio-doc',
    status: 'live',
    sitemap: { priority: 0.8, changeFrequency: 'weekly' },
    seo: {
      metaTitle: 'Audio to Text: Lectures & Voice Notes to Word | Eazitool',
      metaDescription:
        'Turn a lecture, meeting or WhatsApp voice note into a transcript, notes, minutes or a summary. Record or upload, then download Word or PDF. Free.',
      keywords: [
        'audio to text',
        'transcribe audio to text free',
        'voice note to text',
        'lecture recording to notes',
        'meeting minutes from recording',
        'speech to text nigeria',
        'whatsapp voice note to text',
        'convert audio to word document',
      ],
      overview:
        'Record straight from your phone or upload a recording — a lecture, a meeting, an interview, a sermon or a WhatsApp voice note — and get it back as a document. Choose detailed notes, meeting minutes with decisions and action points, a short summary, questions and answers, or a clean word-for-word transcript. Long recordings are cut into pieces on your phone before they are sent, the audio is only used to make your document and is not stored, and you can download the result as a Word file or a PDF, copy it into WhatsApp, or open it in the Doc Editor to change it first.',
      steps: [
        'Record on your phone, or upload a recording or WhatsApp voice note.',
        'Choose what you want: notes, minutes, a summary, questions and answers or a transcript.',
        'Wait while it is typed out. Long recordings take a few minutes.',
        'Download it as Word or PDF, or open it in the Doc Editor.',
      ],
      faqs: [
        {
          question: 'Which audio files can I use?',
          answer:
            'Most recordings work: MP3, M4A, WAV, OGG and OPUS (including WhatsApp voice notes), WEBM and AAC, and the sound from MP4 videos. You can also record directly on this page.',
        },
        {
          question: 'How long can the recording be?',
          answer:
            'Up to 2 hours. Long recordings are split into short pieces on your device and typed one after another, with progress shown as it goes.',
        },
        {
          question: 'Does it understand Nigerian accents and Pidgin?',
          answer:
            'It handles Nigerian English well. Pidgin, Yoruba, Hausa and Igbo words are written as heard and may need a quick check before you share the document; you can edit the text before downloading.',
        },
        {
          question: 'Is my recording stored?',
          answer:
            'No. Each piece of audio is sent to our speech-to-text provider only to type it out, and nothing is kept on our servers after your document is made.',
        },
        {
          question: 'Can I download it as a PDF?',
          answer:
            'Yes. Choose Download PDF for a ready-to-print A4 document with headings, lists, tables and page numbers, or Download Word if you want to edit it in Microsoft Word or Google Docs.',
        },
      ],
      relatedToolIds: ['doc-editor', 'document-scanner', 'document-converter'],
    },
  },
  {
    id: 'pdf-merge',
    href: '/tools/pdf-merge',
    category: 'pdf',
    title: 'Merge PDF',
    shortDescription: 'Combine several PDFs into one file, in the order you choose.',
    runtime: 'client',
    onDevice: true,
    icon: 'combine',
    status: 'live',
    seo: {
      metaTitle: 'Merge PDF Files Online Free | Combine PDFs | Eazitool',
      metaDescription:
        'Combine CVs, certificates and letters into a single PDF in the order you choose. Runs in your browser — files are never uploaded.',
      keywords: ['merge pdf online free', 'combine pdf files', 'join pdf documents'],
      overview:
        'Job applications often demand one combined PDF. Add your files, drag them into order, and download a single merged document — processed entirely on your device.',
      steps: [
        'Add your PDF files.',
        'Drag them into the order you want.',
        'Merge them and download one PDF.',
      ],
      faqs: [
        {
          question: 'Are my PDFs uploaded to a server?',
          answer: 'No. Merging happens in your browser, so it works offline and files never leave your device.',
        },
        {
          question: 'Can I merge PDFs on my phone?',
          answer:
            'Yes. It works in the browser on Android phones and iPhones, so there is no app to install.',
        },
        {
          question: 'Will merging reduce the quality of my documents?',
          answer:
            'No. Pages are copied into the new PDF exactly as they are, without being compressed again.',
        },
        {
          question: 'The merged PDF is too big for the portal. What now?',
          answer:
            'Open it in Compress PDF and pick the size limit the portal gives, such as under 1MB or 2MB.',
        },
      ],
      relatedToolIds: ['pdf-split', 'pdf-compress'],
    },
  },
  {
    id: 'pdf-split',
    href: '/tools/pdf-split',
    category: 'pdf',
    title: 'Split PDF',
    shortDescription: 'Extract pages or split a PDF into separate files.',
    runtime: 'client',
    onDevice: true,
    icon: 'scissors',
    status: 'live',
    seo: {
      metaTitle: 'Split PDF Online Free | Extract Pages from PDF | Eazitool',
      metaDescription:
        'Extract the pages you need from a PDF into a new file, such as one page of a statement or certificate. Free, on your phone, nothing uploaded.',
      keywords: ['split pdf online', 'extract pages from pdf', 'separate pdf pages'],
      overview:
        'Choose page ranges to extract just the pages a portal asks for, or break a large PDF into parts — all processed on your device.',
      steps: [
        'Upload the PDF.',
        'Type the pages you want, for example 1-3, 5.',
        'Download a new PDF with only those pages.',
      ],
      faqs: [
        {
          question: 'Can I extract a single page?',
          answer: 'Yes — select any single page or range and download it as its own PDF.',
        },
        {
          question: 'Does extracting pages reduce quality?',
          answer:
            'No. The pages are copied into the new PDF exactly as they are.',
        },
        {
          question: 'Can I take pages out of a password-protected PDF?',
          answer:
            'Remove the password first with Unlock PDF (you need to know it), then extract the pages you want.',
        },
        {
          question: 'Can I do this on my phone?',
          answer:
            'Yes. It runs in your phone’s browser and the file never leaves your device.',
        },
      ],
      relatedToolIds: ['pdf-merge', 'pdf-compress'],
    },
  },
  {
    id: 'pdf-compress',
    href: '/tools/pdf-compress',
    category: 'pdf',
    title: 'Compress PDF',
    shortDescription: 'Shrink a PDF to fit portal upload limits.',
    runtime: 'client',
    onDevice: true,
    icon: 'shrink',
    status: 'live',
    seo: {
      metaTitle: 'Compress PDF to 500KB or 1MB Online Free | Eazitool',
      metaDescription:
        'Reduce a PDF below portal limits like 500KB or 2MB, with a mode that keeps your CV text selectable for ATS systems. Runs in your browser.',
      keywords: ['compress pdf online', 'reduce pdf size', 'pdf under 500kb'],
      overview:
        'Shrink scanned documents aggressively, or use the lossless mode that keeps CV text selectable so applicant tracking systems can still read it. Pick a target size and the tool works toward it on your device.',
      steps: [
        'Upload the PDF.',
        'Choose Safe (keeps text) for a CV, or Strong for scanned documents.',
        'Pick a target size: under 500KB, 1MB or 2MB.',
        'Download the smaller PDF.',
      ],
      faqs: [
        {
          question: 'Will compressing my CV break ATS parsing?',
          answer:
            'Not in lossless mode, which keeps text selectable. The stronger mode converts pages to images for bigger savings — good for scans, not for CVs — and the tool warns you before doing that.',
        },
        {
          question: 'Which mode should I use for scanned certificates?',
          answer:
            'Strong. It turns each page into an image, which gives the biggest savings and can hit a target size. Scanned pages are already images, so nothing is lost.',
        },
        {
          question: 'Is my PDF uploaded?',
          answer:
            'No. Compression runs in your browser, so the file stays on your device.',
        },
      ],
      relatedToolIds: ['pdf-merge', 'document-scanner'],
    },
  },
  {
    id: 'pdf-unlock',
    href: '/tools/pdf-unlock',
    category: 'pdf',
    title: 'Unlock PDF',
    shortDescription: 'Remove the password from a bank statement or any PDF you have the password for.',
    runtime: 'client',
    onDevice: true,
    badges: ['NEW'],
    icon: 'unlock',
    status: 'live',
    sitemap: { priority: 0.8, changeFrequency: 'monthly' },
    seo: {
      metaTitle: 'Remove PDF Password: Unlock Bank Statements | Eazitool',
      metaDescription:
        'Remove the password from a bank statement, payslip or any PDF you know the password for, so portals accept it. Free and done on your device.',
      keywords: [
        'remove password from pdf',
        'unlock pdf',
        'remove password from bank statement pdf',
        'pdf password remover',
        'decrypt pdf',
        'remove pdf restrictions',
        'unlock bank statement',
        'pdf without password',
      ],
      overview:
        'Banks, pension funds and employers send statements and payslips as password-protected PDFs, but visa, loan, school and job portals often reject locked files. Choose the PDF, type the password you were given, and download a copy that opens without a password and has no print, copy or edit restrictions. The text and layout stay exactly as they were. The password is checked on your device and the file is never uploaded.',
      steps: [
        'Choose the password-protected PDF.',
        'Type the password you were given.',
        'Download a copy that opens without a password.',
      ],
      faqs: [
        {
          question: 'Can it remove a password I don’t know?',
          answer:
            'No. You must type the correct password once; the tool then saves a copy that no longer needs it. It does not guess or crack passwords.',
        },
        {
          question: 'What is my bank statement password?',
          answer:
            'It is usually in the email or SMS that came with the statement. Many Nigerian banks use your date of birth, the last digits of your account or phone number, or a combination; check your bank’s message for the exact format.',
        },
        {
          question: 'Will the unlocked PDF look the same?',
          answer:
            'Yes. Pages, text, images and layout are unchanged, and the text stays selectable. Only the password and the print, copy and edit restrictions are removed.',
        },
        {
          question: 'Is my statement uploaded anywhere?',
          answer:
            'No. The PDF is opened and saved inside your browser, and the password never leaves your device.',
        },
        {
          question: 'The portal still says my file is too large. What now?',
          answer: 'Use Compress PDF on the unlocked copy to bring it under the portal’s size limit.',
        },
      ],
      relatedToolIds: ['pdf-compress', 'pdf-merge', 'pdf-editor'],
    },
  },
  {
    id: 'cv-tailor',
    href: '/tools/cv-tailor',
    category: 'cv',
    title: 'CV Tailor',
    shortDescription: 'Rewrite your CV for one job advert with its keywords, then download it.',
    runtime: 'hybrid',
    badges: ['NEW'],
    icon: 'wand',
    status: 'live',
    seo: {
      metaTitle: 'Tailor Your CV to a Job Advert, Free | Eazitool',
      metaDescription:
        'Paste your CV and a job advert to get your CV rewritten with the advert’s keywords, only where your experience backs them. Download PDF or Word.',
      keywords: [
        'tailor cv to job description',
        'cv keyword checker',
        'match cv to job advert',
        'ats keywords for cv',
        'cover letter for specific job',
        'tailored cv download',
      ],
      overview:
        'Recruiters and ATS software compare your CV against the advert. Paste your CV and the advert: you see straight away which of its keywords your CV is missing, then your CV is rewritten for that job, leading with what the employer asks for and using the advert’s own words wherever your experience shows you have the skill. Keywords your CV gives no evidence for are listed, not invented. Pick a clean design and download the tailored CV as PDF or Word.',
      steps: [
        'Paste your CV, or upload it as a PDF.',
        'Paste the job advert.',
        'See your keyword match, then let it tailor your CV.',
        'Pick a design and download PDF or Word.',
      ],
      faqs: [
        {
          question: 'How does the keyword match work?',
          answer:
            'The advert is analysed on your device for skills, qualifications and recurring terms, which are compared against your CV text. Matched and missing keywords are listed so you can close the gaps honestly — never claim skills you do not have.',
        },
        {
          question: 'Should I use one CV for every application?',
          answer:
            'No — that is the main reason strong candidates get filtered out. Tailoring the summary and bullet emphasis to each advert dramatically improves your pass rate through automated screening.',
        },
        {
          question: 'Will it add skills I don’t have?',
          answer:
            'No. Keywords your CV gives no evidence for are listed separately under what was left out, so you decide. Nothing is invented.',
        },
      ],
      relatedToolIds: ['cv-builder', 'roast-cv', 'cover-letter-generator'],
    },
  },

];

const TOOLS_BY_ID = new Map(TOOLS.map((tool) => [tool.id, tool]));

export function getTool(id: string): ToolDef | undefined {
  return TOOLS_BY_ID.get(id);
}

export function requireTool(id: string): ToolDef {
  const tool = TOOLS_BY_ID.get(id);
  if (!tool) throw new Error(`Unknown tool id: ${id}`);
  return tool;
}

export function getLiveTools(): ToolDef[] {
  return TOOLS.filter((tool) => tool.status === 'live');
}

export function getSitemapEntries() {
  return getLiveTools()
    .filter((tool) => tool.sitemap?.include !== false)
    .map((tool) => ({
      path: tool.href,
      priority: tool.sitemap?.priority ?? 0.8,
      changeFrequency: tool.sitemap?.changeFrequency ?? ('monthly' as const),
    }));
}

export function getCategory(id: ToolCategoryId): CategoryDef {
  const category = CATEGORIES.find((c) => c.id === id);
  if (!category) throw new Error(`Unknown category: ${id}`);
  return category;
}

export function getSortedCategories(): CategoryDef[] {
  return [...CATEGORIES].sort((a, b) => a.order - b.order);
}

/**
 * The launcher tiles for one section: its own live tools, then tools from
 * other sections that are also listed here (Document Converter under PDF).
 * Each tool is one tile; its options (formats, modes) live inside the tool.
 */
export function getCategoryTiles(categoryId: ToolCategoryId): ToolTile[] {
  const tile = (tool: ToolDef): ToolTile => ({
    key: tool.id,
    href: tool.href,
    title: tool.title,
    description: tool.shortDescription,
    icon: tool.icon,
    badge: tool.badges?.[0],
    categoryId,
  });
  const live = TOOLS.filter((tool) => tool.status === 'live');
  return [
    ...live.filter((tool) => tool.category === categoryId).map(tile),
    ...live.filter((tool) => tool.category !== categoryId && tool.alsoIn?.includes(categoryId)).map(tile),
  ];
}

/** Every launcher tile once, for search. Cross-listed tools keep their home section. */
export function getAllTiles(): ToolTile[] {
  const seen = new Set<string>();
  const tiles: ToolTile[] = [];
  for (const category of getSortedCategories()) {
    for (const tile of getCategoryTiles(category.id)) {
      if (seen.has(tile.key) || TOOLS_BY_ID.get(tile.key)?.category !== category.id) continue;
      seen.add(tile.key);
      tiles.push(tile);
    }
  }
  return tiles;
}

/** Which sidebar section a URL belongs to, so it can be highlighted. */
export function getCategoryIdForPath(pathname: string): ToolCategoryId | null {
  const hub = CATEGORIES.find((c) => c.hubHref === pathname);
  if (hub) return hub.id;
  const tool = TOOLS.find((t) => pathname === t.href || pathname.startsWith(`${t.href}/`));
  return tool?.category ?? null;
}

/** Case-insensitive match on title, description and SEO keywords. */
export function searchTiles(query: string, tiles: ToolTile[] = getAllTiles()): ToolTile[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return tiles;
  const scored: { tile: ToolTile; score: number }[] = [];
  for (const tile of tiles) {
    const tool = TOOLS_BY_ID.get(tile.key);
    const title = tile.title.toLowerCase();
    const haystack = [
      title,
      tile.description.toLowerCase(),
      getCategory(tile.categoryId).label.toLowerCase(),
      ...(tool?.seo.keywords ?? []).map((k) => k.toLowerCase()),
    ].join(' \n ');
    if (!terms.every((term) => haystack.includes(term))) continue;
    const phrase = terms.join(' ');
    // Whole words only: "to" must not count as a title match inside "editor".
    const titleWords = title.split(/[^a-z0-9]+/);
    const inTitle = (term: string) => titleWords.some((word) => word.startsWith(term));
    const score =
      (terms.length > 1 && (tool?.seo.keywords ?? []).some((k) => k.toLowerCase().includes(phrase)) ? 3 : 0) +
      (title.startsWith(terms[0]) ? 4 : 0) +
      terms.filter(inTitle).length * 2 +
      (tool?.popular ? 1 : 0);
    scored.push({ tile, score });
  }
  return scored.sort((a, b) => b.score - a.score).map((entry) => entry.tile);
}

export function getHubSitemapEntries() {
  return getSortedCategories().map((category) => ({
    path: category.hubHref,
    priority: 0.85,
    changeFrequency: 'weekly' as const,
  }));
}

export function getRelatedTools(id: string) {
  const tool = getTool(id);
  if (!tool) return [];

  return tool.seo.relatedToolIds
    .map((relatedId) => getTool(relatedId))
    .filter((related): related is ToolDef => related?.status === 'live')
    .map((related) => ({
      href: related.href,
      title: related.title,
      description: related.shortDescription,
    }));
}

export function toolMetadata(id: string): Metadata {
  const tool = requireTool(id);
  return buildMetadata({
    title: tool.seo.metaTitle,
    description: tool.seo.metaDescription,
    path: tool.href,
    keywords: tool.seo.keywords,
    image: shareImagePath(tool.id),
    imageAlt: `${tool.title}: ${tool.shortDescription}`,
  });
}
