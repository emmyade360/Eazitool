import type { Metadata } from 'next';
import { buildMetadata } from '@/app/seo';
import type {
  CategoryDef,
  ListingEntry,
  ToolCategoryId,
  ToolDef,
  ToolTile,
  ToolVariant,
} from './types';

/**
 * Sections shown in the sidebar, the mobile tab bar, the /tools directory and
 * the category hub pages. Order here is display order.
 */
export const CATEGORIES: CategoryDef[] = [
  {
    id: 'pdf',
    label: 'PDF Tools',
    shortLabel: 'PDF',
    icon: 'cat-pdf',
    color: 'rose',
    order: 1,
    hubHref: '/pdf-tools',
    description: 'Edit, fill, sign, merge, split and compress PDFs right in your browser.',
  },
  {
    id: 'images',
    label: 'Image Tools',
    shortLabel: 'Image',
    icon: 'cat-image',
    color: 'emerald',
    order: 2,
    hubHref: '/image-tools',
    description: 'Compress, resize, convert and upscale photos — passport photos and signatures too.',
  },
  {
    id: 'documents',
    label: 'Document Tools',
    shortLabel: 'Docs',
    icon: 'cat-docs',
    color: 'blue',
    order: 3,
    hubHref: '/document-tools',
    description: 'Convert between PDF, Word and text, and scan paper documents with your phone.',
  },
  {
    id: 'cv',
    label: 'CV & Jobs',
    shortLabel: 'CV',
    icon: 'cat-cv',
    color: 'violet',
    order: 4,
    hubHref: '/cv-tools',
    description: 'Build an ATS-ready CV, get it reviewed, tailor it to a job and write the cover letter.',
  },
  {
    id: 'job-safety',
    label: 'Job Safety',
    shortLabel: 'Safety',
    icon: 'cat-safety',
    color: 'amber',
    order: 5,
    hubHref: '/job-safety-tools',
    description: 'Check job offers, recruiters and employers for the signs of a scam before you pay or share anything.',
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
    badges: ['NEW'],
    icon: 'file-pen',
    status: 'live',
    popular: true,
    sitemap: { priority: 0.9, changeFrequency: 'weekly' },
    seo: {
      metaTitle: 'Free PDF Editor Online | Edit Text, Fill & Sign PDFs | Eazitool',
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
      relatedToolIds: ['pdf-merge', 'pdf-compress', 'signature-maker'],
    },
  },
  {
    id: 'cv-builder',
    href: '/tools/cv-builder',
    category: 'cv',
    title: 'ATS CV Builder',
    shortDescription: 'Build an ATS-compliant CV with AI assistance.',
    runtime: 'server',
    badges: ['AI'],
    icon: 'file-user',
    status: 'live',
    seo: {
      metaTitle: 'Free ATS Resume Builder Online | AI CV Maker | Eazitool',
      metaDescription:
        'Build ATS-friendly resumes that get past applicant tracking systems. AI-powered CV builder for job applications. 100% free, no signup required.',
      keywords: [
        'ATS resume builder',
        'free CV maker',
        'job application',
        'resume builder online',
        'ATS friendly CV',
        'AI resume builder',
        'create CV for job',
      ],
      overview:
        'Most employers screen applications with an applicant tracking system before a person ever reads them. This builder produces a clean, single-column CV with standard section headings and parseable text, so your experience survives that first automated pass. It is free, needs no signup, and exports to PDF or DOCX.',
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
      ],
      relatedToolIds: ['roast-cv', 'document-converter'],
    },
  },
  {
    id: 'roast-cv',
    href: '/roast-cv',
    category: 'cv',
    title: 'Roast My CV',
    shortDescription: 'A blunt ATS review of your CV, with AI-suggested fixes.',
    runtime: 'server',
    badges: ['ROAST'],
    icon: 'flame',
    status: 'live',
    seo: {
      metaTitle: 'Roast My CV | Brutally Honest Free ATS Resume Review | Eazitool',
      metaDescription:
        'Upload your CV and get a blunt, specific ATS review with an score and AI-powered rewrites of your weakest bullet points. Free, no signup.',
      keywords: [
        'CV review',
        'resume roast',
        'free ATS check',
        'resume score',
        'CV feedback',
        'ATS resume checker',
      ],
      overview:
        'Upload a CV and get an ATS score plus a direct list of what is holding it back — missing keywords, vague bullet points, formatting an automated parser will choke on. Weak bullets are rewritten so you can see the difference rather than guess at it.',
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
      ],
      relatedToolIds: ['cv-builder', 'document-converter'],
    },
  },
  {
    id: 'document-converter',
    href: '/tools/document-converter',
    category: 'documents',
    title: 'Document Converter',
    shortDescription: 'Convert between PDF, DOCX and TXT.',
    runtime: 'server',
    icon: 'file-output',
    status: 'live',
    seo: {
      metaTitle: 'Free PDF to DOCX Converter Online | Document Converter | Eazitool',
      metaDescription:
        'Convert PDF to DOCX, DOCX to PDF, PDF to TXT instantly. 100% free, no signup required. Fast document conversion tool for job applications and workflows.',
      keywords: [
        'free PDF to DOCX converter',
        'PDF to Word',
        'DOCX to PDF',
        'convert PDF to editable document',
        'PDF to TXT converter',
        'document conversion online',
      ],
      overview:
        'Convert documents between PDF, Word and plain text. Useful when a job portal insists on one format and you only have the other. Files are converted and streamed straight back — nothing is stored.',
      faqs: [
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
    shortDescription: 'Convert between PNG, JPEG, WebP, AVIF, TIFF and HEIF.',
    runtime: 'server',
    icon: 'image-convert',
    status: 'live',
    seo: {
      metaTitle: 'Free Image Format Converter Online | PNG, JPEG, WebP | Eazitool',
      metaDescription:
        'Convert images between PNG, JPEG, WebP, AVIF, TIFF, and HEIF instantly. 100% free, no signup required. Batch convert images online.',
      keywords: [
        'image format converter',
        'PNG to JPEG',
        'JPEG to PNG',
        'WebP converter',
        'convert image to WebP',
        'image conversion online',
        'free image converter',
      ],
      overview:
        'Convert images between the formats sites and application portals actually accept. HEIF photos straight from an iPhone are a common blocker — converting to JPEG fixes most upload rejections.',
      faqs: [
        {
          question: 'Which format should I upload to a job portal?',
          answer:
            'JPEG for photographs and PNG for anything with text or sharp edges. Both are accepted essentially everywhere. WebP and AVIF are smaller but still rejected by some older portals.',
        },
        {
          question: 'Does converting lose quality?',
          answer:
            'Converting to PNG is lossless. Converting to JPEG, WebP or AVIF re-compresses the image, so quality drops slightly — raise the quality setting if it matters.',
        },
      ],
      relatedToolIds: ['image-resizer', 'image-upscaler'],
    },
  },
  {
    id: 'image-resizer',
    href: '/tools/image-resizer',
    category: 'images',
    title: 'Image Resizer',
    shortDescription: 'Resize images to exact dimensions with fit controls.',
    runtime: 'server',
    icon: 'scaling',
    status: 'live',
    seo: {
      metaTitle: 'Free Image Resizer Online | Resize Images to Exact Dimensions | Eazitool',
      metaDescription:
        'Resize images to exact dimensions with fit controls. Supports PNG, JPEG, WebP, AVIF, TIFF. Preserve aspect ratio or stretch. No quality loss.',
      keywords: [
        'resize image online',
        'image resizer',
        'resize for social media',
        'resize image to exact size',
        'photo resizer online',
        'resize image without losing quality',
      ],
      overview:
        'Resize to an exact pixel size with control over how the image fits the box — preserve the aspect ratio, crop to fill, or pad the edges. Useful for portals that demand a precise photo size.',
      faqs: [
        {
          question: 'What is the difference between Cover and Contain?',
          answer:
            'Cover fills the whole box and crops whatever overflows. Contain fits the entire image inside the box and pads the leftover space. Use Cover for profile photos and Contain when nothing may be cut off.',
        },
        {
          question: 'Can I enlarge a small image here?',
          answer:
            'You can, but resizing up just stretches the existing pixels. Use the Image Upscaler instead — it resamples for a noticeably sharper result.',
        },
      ],
      relatedToolIds: ['image-upscaler', 'image-converter'],
    },
  },
  {
    id: 'image-upscaler',
    href: '/tools/image-upscaler',
    category: 'images',
    title: 'Image Enlarger',
    shortDescription: 'Enlarge images up to 4x with high-quality resampling.',
    runtime: 'server',
    icon: 'zoom-in',
    status: 'live',
    seo: {
      metaTitle:
        'Free Image Enlarger Online | Enlarge Images with High-Quality Resampling | Eazitool',
      metaDescription:
        'Enlarge images up to 4x with high-quality Lanczos resampling. The result has cleaner edges, but the tool does not invent missing detail. Supports PNG, JPEG, WebP and more. 100% free.',
      keywords: [
        'image enlarger',
        'enlarge image without pixelation',
        'upscale image online',
        'increase image resolution',
        'image enlarger',
        'free image upscaler',
      ],
      overview:
        'Enlarge an image up to 4x using Lanczos resampling, which keeps edges cleaner than a plain stretch. This is high-quality resampling, not generative AI enhancement, so it cannot recreate detail that the original never captured.',
      faqs: [
        {
          question: 'Can upscaling recover detail that is not there?',
          answer:
            'No. Upscaling reconstructs a larger image from the pixels you already have — it cannot invent detail the original never captured. It removes the blocky look, but a very low-resolution source stays soft.',
        },
        {
          question: 'How much can I enlarge an image?',
          answer: 'Up to 4x the original width and height.',
        },
      ],
      relatedToolIds: ['image-resizer', 'image-converter'],
    },
  },
  {
    id: 'image-compressor',
    href: '/tools/image-compressor',
    category: 'images',
    title: 'Image Compressor (to exact KB)',
    shortDescription: 'Compress a photo to fit a portal limit like 50KB or 100KB.',
    runtime: 'client',
    badges: ['NEW'],
    icon: 'minimize',
    status: 'live',
    seo: {
      metaTitle: 'Compress Image to 20KB, 50KB or 100KB Online Free | Eazitool',
      metaDescription:
        'Compress a passport photo or picture to an exact size like 20KB, 50KB or 100KB for JAMB, NYSC and job portals. Works offline in your browser — nothing is uploaded.',
      keywords: [
        'compress image to 50kb',
        'compress image to 20kb',
        'reduce image size for jamb',
        'nysc passport photo size',
        'compress passport photograph online',
        'image size reducer kb',
      ],
      overview:
        'Registration portals such as JAMB, NYSC and government recruitment sites reject photos above a strict size limit — often 50KB or less. This tool compresses your image to fit the exact limit you choose, adjusting quality and dimensions automatically. Everything runs in your browser, so the photo never leaves your device and it works even without internet.',
      faqs: [
        {
          question: 'How do I compress a photo to 50KB for JAMB or NYSC?',
          answer:
            'Upload the photo, choose the 50KB target (or type a custom limit), and press Compress. The tool lowers JPEG quality first and only shrinks dimensions if the quality floor is not enough, then gives you a download that fits the limit.',
        },
        {
          question: 'Does compressing reduce my photo quality?',
          answer:
            'Some quality is always traded for a smaller file. The tool searches for the highest quality that still fits your target, which usually looks fine at the sizes portals ask for.',
        },
        {
          question: 'Is my photo uploaded to a server?',
          answer:
            'No. Compression happens entirely in your browser, so it works offline and your photo never leaves your device.',
        },
      ],
      relatedToolIds: ['image-resizer', 'signature-maker', 'passport-photo'],
    },
  },
  {
    id: 'signature-maker',
    href: '/tools/signature-maker',
    category: 'images',
    title: 'Signature Maker',
    shortDescription: 'Draw your signature and export it at the size portals accept.',
    runtime: 'client',
    badges: ['NEW'],
    icon: 'pen-tool',
    status: 'live',
    seo: {
      metaTitle: 'Free Online Signature Maker | Draw & Download for JAMB, NYSC | Eazitool',
      metaDescription:
        'Draw your signature, then download it as a clean JPEG or PNG under 20KB or 50KB for JAMB, NYSC, bank and job application portals. Runs offline in your browser.',
      keywords: [
        'signature maker online',
        'draw signature for jamb',
        'signature for nysc portal',
        'scan signature online free',
        'signature 20kb jpeg',
        'e-signature drawing tool',
      ],
      overview:
        'Many Nigerian portals ask for an image of your signature within a tight size range — commonly 10KB to 50KB. Instead of photographing paper and fighting shadows, draw your signature here with your finger or mouse, trim it automatically, and export a clean image that fits the required size. Nothing is uploaded.',
      faqs: [
        {
          question: 'What signature size do JAMB and NYSC accept?',
          answer:
            'Requirements vary by portal and year, but most ask for a JPEG between about 10KB and 50KB. Check the exact figure on the portal, pick that target here, and the export will fit it.',
        },
        {
          question: 'Can I get a transparent background?',
          answer:
            'Yes — choose PNG for a transparent background, or JPEG for a white background, which is what most registration portals expect.',
        },
      ],
      relatedToolIds: ['image-compressor', 'passport-photo'],
    },
  },
  {
    id: 'job-offer-checklist',
    href: '/tools/job-offer-checklist',
    category: 'job-safety',
    title: 'Job Offer Safety Checklist',
    shortDescription: 'Score a job offer against common scam warning signs.',
    runtime: 'client',
    icon: 'clipboard-check',
    status: 'live',
    seo: {
      metaTitle: 'Is This Job Offer Legit? Free Job Scam Checklist | Eazitool',
      metaDescription:
        'Answer quick questions about a job offer — fees, interviews, contact channels — and get a risk score with clear advice. Free and works offline.',
      keywords: ['job scam checklist', 'is this job offer legit', 'fake job offer signs nigeria'],
      overview:
        'A guided checklist that scores a job offer against the warning signs used in real recruitment scams — upfront fees, WhatsApp-only contact, no interview — and tells you what to verify before responding.',
      faqs: [
        {
          question: 'What is the biggest sign a job offer is a scam?',
          answer:
            'Any request for money — registration, training, medical or courier fees. Legitimate employers do not charge you to be hired.',
        },
      ],
      relatedToolIds: ['scam-checker', 'verify-employer'],
    },
  },
  {
    id: 'scam-checker',
    href: '/tools/scam-checker',
    category: 'job-safety',
    title: 'Scam Message Checker',
    shortDescription: 'Paste a suspicious message and get an instant risk verdict.',
    runtime: 'hybrid',
    icon: 'shield-alert',
    status: 'live',
    seo: {
      metaTitle: 'Job Scam Message Checker | Paste & Verify Suspicious Offers | Eazitool',
      metaDescription:
        'Paste a suspicious job message to see the scam signals it contains, with your personal information hidden on your device before any analysis. Free.',
      keywords: ['job scam checker', 'check scam message', 'fake recruitment message nigeria'],
      overview:
        'Paste any suspicious job or recruitment message. Your personal details are redacted on your device first, then the message is scored against known scam patterns with a plain-language explanation of what was found.',
      faqs: [
        {
          question: 'Is my message kept private?',
          answer:
            'Personal information like phone numbers, account numbers and names is hidden on your device before any analysis, and messages are never stored.',
        },
      ],
      relatedToolIds: ['job-offer-checklist', 'verify-employer'],
    },
  },
  {
    id: 'verify-employer',
    href: '/tools/verify-employer',
    category: 'job-safety',
    title: 'Employer Website Checker',
    shortDescription: 'Check whether a careers link looks like the official site.',
    runtime: 'client',
    icon: 'badge-check',
    status: 'live',
    seo: {
      metaTitle: 'Employer Website Checker | Spot Fake Careers Portals | Eazitool',
      metaDescription:
        'Paste a job link to check for lookalike domains, misleading subdomains and other signs of a fake careers portal, with steps to verify the real site.',
      keywords: ['fake recruitment website check', 'verify company website', 'fake careers portal nigeria'],
      overview:
        'Scammers imitate well-known employers with lookalike web addresses. Paste a link to check for the patterns they use — brand names buried in subdomains, misspelt domains, suspicious endings — plus steps to find the official site yourself.',
      faqs: [
        {
          question: 'Can this tell me a site is definitely fake?',
          answer:
            'No tool can. It flags suspicious patterns and shows you how to verify the official domain independently before entering any details.',
        },
      ],
      relatedToolIds: ['scam-checker', 'job-offer-checklist'],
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
    badges: ['AI'],
    icon: 'mail',
    status: 'live',
    seo: {
      metaTitle: 'Application Letter Generator | Formal Nigerian Format | Eazitool',
      metaDescription:
        'Generate a properly formatted application letter — addresses, salutation, subject line and closing — ready to print or export as PDF. Free.',
      keywords: ['application letter format nigeria', 'cover letter generator', 'application for the post of'],
      overview:
        'Fill in the employer, role and your details to produce a formal application letter in the layout Nigerian employers expect, ready to export as PDF alongside your CV.',
      faqs: [
        {
          question: 'What format do Nigerian application letters use?',
          answer:
            'A formal letter with your address and date at the top right, the employer’s address on the left, a subject line naming the post, and a respectful closing — which is exactly the structure this tool produces.',
        },
      ],
      relatedToolIds: ['cv-builder', 'roast-cv'],
    },
  },
  {
    id: 'document-scanner',
    href: '/tools/document-scanner',
    category: 'documents',
    title: 'Document Scanner',
    shortDescription: 'Turn a phone photo of a document into a clean scanned PDF.',
    runtime: 'client',
    icon: 'scan-line',
    status: 'live',
    seo: {
      metaTitle: 'Free Document Scanner Online | Photo to Scanned PDF | Eazitool',
      metaDescription:
        'Photograph a certificate or document and get a straightened, clean, scanned-look PDF — all in your browser with nothing uploaded.',
      keywords: ['scan document with phone', 'photo to pdf scanner', 'scan certificate online'],
      overview:
        'Photograph a certificate or form, straighten it by dragging the corners, and export a clean black-and-white scan as PDF — without a scanner or an app install.',
      faqs: [
        {
          question: 'Do I need to install an app?',
          answer: 'No. The scanner runs in your browser and works offline once loaded.',
        },
      ],
      relatedToolIds: ['pdf-compress', 'pdf-merge'],
    },
  },
  {
    id: 'pdf-merge',
    href: '/tools/pdf-merge',
    category: 'pdf',
    title: 'Merge PDF',
    shortDescription: 'Combine several PDFs into one file, in the order you choose.',
    runtime: 'client',
    icon: 'combine',
    status: 'live',
    seo: {
      metaTitle: 'Merge PDF Files Online Free | Combine PDFs | Eazitool',
      metaDescription:
        'Combine CVs, certificates and letters into a single PDF in the order you choose. Runs in your browser — files are never uploaded.',
      keywords: ['merge pdf online free', 'combine pdf files', 'join pdf documents'],
      overview:
        'Job applications often demand one combined PDF. Add your files, drag them into order, and download a single merged document — processed entirely on your device.',
      faqs: [
        {
          question: 'Are my PDFs uploaded to a server?',
          answer: 'No. Merging happens in your browser, so it works offline and files never leave your device.',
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
    icon: 'scissors',
    status: 'live',
    seo: {
      metaTitle: 'Split PDF Online Free | Extract Pages from PDF | Eazitool',
      metaDescription:
        'Pull out the pages you need or split a PDF into separate files, entirely in your browser with nothing uploaded.',
      keywords: ['split pdf online', 'extract pages from pdf', 'separate pdf pages'],
      overview:
        'Choose page ranges to extract just the pages a portal asks for, or break a large PDF into parts — all processed on your device.',
      faqs: [
        {
          question: 'Can I extract a single page?',
          answer: 'Yes — select any single page or range and download it as its own PDF.',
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
    icon: 'shrink',
    status: 'live',
    seo: {
      metaTitle: 'Compress PDF Online Free | Reduce PDF Size for Uploads | Eazitool',
      metaDescription:
        'Reduce a PDF below portal limits like 500KB or 2MB, with a mode that keeps your CV text selectable for ATS systems. Runs in your browser.',
      keywords: ['compress pdf online', 'reduce pdf size', 'pdf under 500kb'],
      overview:
        'Shrink scanned documents aggressively, or use the lossless mode that keeps CV text selectable so applicant tracking systems can still read it. Pick a target size and the tool works toward it on your device.',
      faqs: [
        {
          question: 'Will compressing my CV break ATS parsing?',
          answer:
            'Not in lossless mode, which keeps text selectable. The stronger mode converts pages to images for bigger savings — good for scans, not for CVs — and the tool warns you before doing that.',
        },
      ],
      relatedToolIds: ['pdf-merge', 'document-scanner'],
    },
  },
  {
    id: 'passport-photo',
    href: '/tools/passport-photo',
    category: 'images',
    title: 'Passport Photo Maker',
    shortDescription: 'Crop photos to NYSC, JAMB, ICAO and visa photo sizes.',
    runtime: 'client',
    icon: 'id-card',
    status: 'live',
    seo: {
      metaTitle: 'Passport Photo Maker Online | NYSC, JAMB & Visa Sizes | Eazitool',
      metaDescription:
        'Crop a photo to exact passport sizes — Nigerian, ICAO 35×45mm, US 2×2in and more — with a face guide and correct print resolution. Free, in your browser.',
      keywords: ['passport photo maker online', 'nysc passport photo', 'jamb passport photograph', '35x45 photo'],
      overview:
        'Crop any photo to the exact passport dimensions a portal or embassy demands, with a face-position guide and output at true print resolution — then compress it to the required file size.',
      faqs: [
        {
          question: 'Which photo sizes are supported?',
          answer:
            'Common presets including the ICAO 35×45mm standard, US 2×2 inches, and the square formats Nigerian portals like JAMB and NYSC accept, plus custom sizes.',
        },
      ],
      relatedToolIds: ['image-compressor', 'image-resizer'],
    },
  },
  {
    id: 'cv-tailor',
    href: '/tools/cv-tailor',
    category: 'cv',
    title: 'CV Tailor',
    shortDescription: 'Match your CV to a specific job advert, with a letter and interview prep.',
    runtime: 'hybrid',
    badges: ['AI', 'NEW'],
    icon: 'wand',
    status: 'live',
    seo: {
      metaTitle: 'Tailor Your CV to a Job Advert Free | Keyword Match & Rewrite | Eazitool',
      metaDescription:
        'Paste a job advert and your CV to see which keywords you are missing, get AI-tailored suggestions, a matching application letter and likely interview questions. Free.',
      keywords: [
        'tailor cv to job description',
        'cv keyword checker',
        'match cv to job advert',
        'ats keywords for cv',
        'cover letter for specific job',
        'interview questions for job advert',
      ],
      overview:
        'Recruiters and ATS software compare your CV against the advert. This tool shows exactly which skills and keywords from the advert are missing from your CV — instantly, on your device — then adds AI-tailored bullet suggestions, a matching application letter draft and the interview questions this advert is likely to produce.',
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
      ],
      relatedToolIds: ['cv-builder', 'roast-cv', 'cover-letter-generator'],
    },
  },

];

export const TOOL_VARIANTS: ToolVariant[] = [
  // Sign, fill and edit are tools inside the one PDF editor; these shortcuts
  // open it with that tool ready, so people searching for them land there.
  { id: 'pdf-sign', toolId: 'pdf-editor', href: '/tools/pdf-editor?tool=sign', title: 'Sign PDF', shortDescription: 'Draw or upload your signature and place it on any page.', icon: 'signature' },
  { id: 'pdf-fill', toolId: 'pdf-editor', href: '/tools/pdf-editor?tool=fill', title: 'Fill PDF Form', shortDescription: 'Type into form fields, tick boxes and add text anywhere.', icon: 'form' },
  { id: 'pdf-docx', toolId: 'document-converter', href: '/tools/document-converter?from=pdf&to=docx', title: 'PDF to Word', shortDescription: 'Turn a PDF into an editable Word document.', icon: 'file-type', alsoIn: ['pdf'] },
  { id: 'docx-pdf', toolId: 'document-converter', href: '/tools/document-converter?from=docx&to=pdf', title: 'Word to PDF', shortDescription: 'Convert a Word document to PDF.', icon: 'file-output', alsoIn: ['pdf'] },
  { id: 'pdf-txt', toolId: 'document-converter', href: '/tools/document-converter?from=pdf&to=txt', title: 'PDF to Text', shortDescription: 'Extract plain text from a PDF.', icon: 'file-text' },
  { id: 'txt-pdf', toolId: 'document-converter', href: '/tools/document-converter?from=txt&to=pdf', title: 'Text to PDF', shortDescription: 'Convert a plain text file to PDF.', icon: 'file-output' },
  { id: 'docx-txt', toolId: 'document-converter', href: '/tools/document-converter?from=docx&to=txt', title: 'Word to Text', shortDescription: 'Extract plain text from a Word document.', icon: 'file-text' },
  { id: 'png-jpeg', toolId: 'image-converter', href: '/tools/image-converter?from=png&to=jpeg', title: 'PNG to JPG', shortDescription: 'Convert PNG images to smaller JPGs.', icon: 'image-convert' },
  { id: 'jpeg-png', toolId: 'image-converter', href: '/tools/image-converter?from=jpeg&to=png', title: 'JPG to PNG', shortDescription: 'Convert JPG to lossless PNG.', icon: 'image-convert' },
  { id: 'any-webp', toolId: 'image-converter', href: '/tools/image-converter?from=any&to=webp', title: 'Image to WebP', shortDescription: 'Convert any image to modern WebP.', icon: 'image-convert' },
  { id: 'webp-jpeg', toolId: 'image-converter', href: '/tools/image-converter?from=webp&to=jpeg', title: 'WebP to JPG', shortDescription: 'Convert WebP images to JPG.', icon: 'image-convert' },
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

export function getToolByPath(path: string): ToolDef | undefined {
  return TOOLS.find((tool) => tool.href === path);
}

export function getLiveTools(): ToolDef[] {
  return TOOLS.filter((tool) => tool.status === 'live');
}

export function getOfflineTools(): ToolDef[] {
  return getLiveTools().filter((tool) => tool.runtime !== 'server');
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

export function getListing(): { category: CategoryDef; entries: ListingEntry[] }[] {
  return getSortedCategories()
    .map((category) => {
      const inCategory = TOOLS.filter((tool) => tool.category === category.id);
      const entries: ListingEntry[] = [];

      // Live tools (with their variants) first, planned tools after as
      // coming-soon cards, so every category's structure is visible.
      for (const tool of inCategory.filter((t) => t.status === 'live')) {
        entries.push({ kind: 'tool', tool });
        for (const variant of TOOL_VARIANTS) {
          if (variant.toolId === tool.id) entries.push({ kind: 'variant', variant });
        }
      }
      for (const tool of inCategory.filter((t) => t.status === 'planned')) {
        entries.push({ kind: 'tool', tool });
      }

      return { category, entries };
    })
    .filter((group) => group.entries.length > 0);
}

/**
 * The launcher tiles for one section: its live tools, then the conversion
 * shortcuts that belong to it (a variant can appear in several sections, e.g.
 * "PDF to Word" under both PDF and Docs).
 */
export function getCategoryTiles(categoryId: ToolCategoryId): ToolTile[] {
  const tiles: ToolTile[] = [];
  const variantTile = (variant: ToolVariant): ToolTile => ({
    key: `variant:${variant.id}`,
    href: variant.href,
    title: variant.title,
    description: variant.shortDescription,
    icon: variant.icon,
    categoryId,
  });
  // Each tool is followed by its own shortcuts (Edit PDF → Sign, Fill)…
  for (const tool of TOOLS) {
    if (tool.status !== 'live' || tool.category !== categoryId) continue;
    tiles.push({
      key: tool.id,
      href: tool.href,
      title: tool.title,
      description: tool.shortDescription,
      icon: tool.icon,
      badge: tool.badges?.[0],
      categoryId,
    });
    for (const variant of TOOL_VARIANTS) {
      if (variant.toolId === tool.id) tiles.push(variantTile(variant));
    }
  }
  // …then shortcuts borrowed from other sections (PDF to Word under PDF).
  for (const variant of TOOL_VARIANTS) {
    const parent = TOOLS_BY_ID.get(variant.toolId);
    if (!parent || parent.status !== 'live' || parent.category === categoryId) continue;
    if (variant.alsoIn?.includes(categoryId)) tiles.push(variantTile(variant));
  }
  return tiles;
}

/** Every launcher tile once, for search. Variants keep their home section. */
export function getAllTiles(): ToolTile[] {
  const seen = new Set<string>();
  const tiles: ToolTile[] = [];
  for (const category of getSortedCategories()) {
    for (const tile of getCategoryTiles(category.id)) {
      if (seen.has(tile.key)) continue;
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
    const score =
      (title.startsWith(terms[0]) ? 4 : 0) +
      terms.filter((term) => title.includes(term)).length * 2 +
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
  });
}
