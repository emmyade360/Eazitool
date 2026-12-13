import type { TaskPage } from './types';

const ON_DEVICE =
  'No. The photo is processed on your phone or computer and never uploaded. Location data (GPS) is removed from the result, and sideways phone photos come out the right way up.';

function compressTo(kb: number, extra: { when: string; faq: { question: string; answer: string } }): TaskPage {
  return {
    slug: `compress-image-to-${kb}kb`,
    toolId: 'image-resizer',
    preset: { mode: 'compress', kb: String(kb) },
    heading: `Compress a photo to ${kb}KB`,
    subtitle: `Get any photo under ${kb}KB with the best quality that fits. Free, nothing uploaded.`,
    metaTitle: `Compress Image to ${kb}KB Online Free | JPG Under ${kb}KB | Eazitool`,
    metaDescription: `Reduce a photo to under ${kb}KB in seconds. Works with JPG, PNG, HEIC and WebP, keeps the best quality that fits, and runs on your phone with nothing uploaded.`,
    keywords: [
      `compress image to ${kb}kb`,
      `reduce image size to ${kb}kb`,
      `compress jpg to ${kb}kb`,
      `resize image to ${kb}kb`,
      `photo under ${kb}kb`,
    ],
    intro: `${extra.when} The tool tries the highest quality first and lowers it step by step until the file is under ${kb}KB. It only makes the picture smaller in pixels if quality alone can't get there, so faces and text stay as sharp as the limit allows.`,
    steps: [
      'Tap the box above and choose your photo. iPhone HEIC photos work too.',
      `${kb} KB is already selected. Leave JPG as the format unless the site asks for WebP.`,
      `Press "Compress to ${kb} KB" and wait a moment.`,
      'Download the result and open it once to check it before you upload it.',
    ],
    faqs: [
      extra.faq,
      {
        question: 'Is my photo uploaded?',
        answer: ON_DEVICE,
      },
      {
        question: `What if my photo is already under ${kb}KB?`,
        answer: `If it is already a JPG under ${kb}KB, you get it back unchanged, so it doesn't lose any quality for nothing.`,
      },
      {
        question: 'The portal says the file is still too big. What do I do?',
        answer: `Some portals count 1KB as 1,000 bytes instead of 1,024. Choose Custom and type a slightly smaller number, for example ${Math.max(1, kb - Math.ceil(kb / 20))}, then try again.`,
      },
    ],
    related: ['compress-image-to-20kb', 'compress-image-to-50kb', 'compress-image-to-100kb', 'compress-image-to-200kb', 'heic-to-jpg'].filter(
      (slug) => slug !== `compress-image-to-${kb}kb`,
    ),
  };
}

export const IMAGE_TASKS: TaskPage[] = [
  compressTo(20, {
    when: '20KB is one of the smallest limits upload forms use, often for photos on application and registration forms.',
    faq: {
      question: 'Will my photo still look clear at 20KB?',
      answer:
        'A head-and-shoulders photo usually stays clear at 20KB. A large group photo or a page of text will look softer, because 20KB holds very little detail. Crop the photo to just what is needed first for the sharpest result.',
    },
  }),
  compressTo(50, {
    when: '50KB is a common limit on school, job and government application portals.',
    faq: {
      question: 'Can I compress a document photo to 50KB and still read it?',
      answer:
        'Usually yes for one page of print. For very small text, scan it with the Document Scanner first (black-and-white scans compress much better), then compress the scan.',
    },
  }),
  compressTo(100, {
    when: '100KB is a common limit for photos and scanned certificates on application forms.',
    faq: {
      question: 'Should I choose JPG or WebP?',
      answer:
        'Choose JPG unless the site says WebP is allowed. Every portal accepts JPG; WebP gives a smaller file at the same quality but some older forms reject it.',
    },
  }),
  compressTo(200, {
    when: '200KB is a common limit for profile pictures, scanned documents and attachments.',
    faq: {
      question: 'Will compressing to 200KB change the picture size in pixels?',
      answer:
        'Usually not. Most phone photos fit under 200KB just by saving at a slightly lower quality. The pixel size only drops if the photo is extremely detailed.',
    },
  }),
  {
    slug: 'compress-image-to-500kb',
    toolId: 'image-resizer',
    preset: { mode: 'compress', kb: '500' },
    heading: 'Compress a photo to 500KB',
    subtitle: 'Shrink a big camera photo to under 500KB for email, forms and chats, with almost no visible loss.',
    metaTitle: 'Compress Image to 500KB Online Free | Reduce Photo Size | Eazitool',
    metaDescription:
      'Reduce a large phone photo to under 500KB while it still looks the same. JPG, PNG, HEIC and WebP. Free and nothing is uploaded.',
    keywords: ['compress image to 500kb', 'reduce photo size to 500kb', 'compress jpg under 500kb', 'reduce image size for email'],
    intro:
      'Modern phone cameras make photos of 3–8MB, far more than most forms or emails need. At 500KB a photo still looks the same on a screen, uploads quickly on slow data and fits most attachment limits.',
    steps: [
      'Choose your photo. Big camera photos work because nothing is uploaded.',
      '500 KB is already selected.',
      'Press "Compress to 500 KB".',
      'Download the smaller photo.',
    ],
    faqs: [
      {
        question: 'Will people notice the photo has been compressed?',
        answer:
          'Rarely. At 500KB a normal phone photo keeps its full detail on a phone or laptop screen. Only printing it large would show a difference.',
      },
      { question: 'Is my photo uploaded?', answer: ON_DEVICE },
      {
        question: 'Can I compress many photos at once?',
        answer: 'Not yet: one photo at a time. Each takes a second or two, so a few photos are quick to do.',
      },
    ],
    related: ['compress-image-to-200kb', 'compress-image-to-100kb', 'heic-to-jpg', 'reduce-photo-size-for-online-application'],
  },
  {
    slug: 'reduce-photo-size-for-online-application',
    toolId: 'image-resizer',
    preset: { mode: 'compress' },
    heading: 'Reduce a photo’s size for an online application',
    subtitle: 'Meet the exact KB limit an application portal shows, without going to a cyber café.',
    metaTitle: 'Reduce Photo Size for Online Application | Exact KB Limit | Eazitool',
    metaDescription:
      'Portal says "maximum 50KB" or "under 100KB"? Get your photo or scanned document under the exact limit on your phone, free, with nothing uploaded.',
    keywords: [
      'reduce photo size for online application',
      'reduce image size in kb',
      'photo too large to upload',
      'reduce passport photograph size for upload',
      'image size reducer for portal',
    ],
    intro:
      'School, scholarship, job and government portals reject photos that are over their size limit, and each portal sets its own. Look for the limit on the upload page (for example "Max size: 50KB" or "JPG not more than 100KB"), choose that number here, and the tool gets your photo just under it.',
    steps: [
      'Find the size limit on the portal’s upload page or instructions.',
      'Choose your photo above.',
      'Pick that limit (20, 50, 100, 200 or 500 KB), or choose Custom and type it.',
      'Keep JPG unless the portal asks for something else, then press Compress.',
      'Download, open the file once to check it, then upload it.',
    ],
    faqs: [
      {
        question: 'Where do I find the size limit?',
        answer:
          'It is usually written next to the upload button or in the portal’s instructions, for example "maximum 50KB, JPG only". Rules change between years and between portals, so always use what your portal shows today.',
      },
      {
        question: 'The portal also asks for exact pixel dimensions. Can I do both?',
        answer:
          'Yes. Use the Resize tab first with the width and height the portal gives (choose "Crop to fill" so nothing is stretched), download it, then compress that result to the KB limit here.',
      },
      {
        question: 'What if the portal still rejects the file?',
        answer:
          'Some portals measure 1KB as 1,000 bytes. Choose Custom and enter a number about 5% lower than the limit. Also check the format: if it says JPG, don’t upload PNG or WebP.',
      },
      { question: 'Is my photo uploaded?', answer: ON_DEVICE },
    ],
    related: ['compress-image-to-50kb', 'compress-image-to-20kb', 'resize-image-in-pixels', 'scan-document-to-pdf'],
  },
  {
    slug: 'resize-image-in-pixels',
    toolId: 'image-resizer',
    preset: { mode: 'resize' },
    heading: 'Resize an image to exact pixels',
    subtitle: 'Set the width and height you need, with control over cropping, and download it.',
    metaTitle: 'Resize Image to Exact Pixels Online Free | Width × Height | Eazitool',
    metaDescription:
      'Change an image to an exact width and height in pixels. Crop to fill, fit inside or stretch. JPG, PNG, WebP, AVIF and TIFF output, free and on your device.',
    keywords: ['resize image to exact pixels', 'change image dimensions', 'resize image width and height', 'resize photo online'],
    intro:
      'Use this when a form, website or printer asks for a picture of a fixed size, such as 600 × 600 pixels. Type one side and keep the lock on to keep the shape, or type both and choose how the picture should fit.',
    steps: [
      'Choose your image.',
      'Type the width and height in pixels. With the lock on, the other side fills in to keep the shape.',
      'For an exact box, turn the lock off, type both sides and pick "Crop to fill" so nothing is stretched.',
      'Choose the format and press Resize, then download.',
    ],
    faqs: [
      {
        question: 'What is the difference between "Crop to fill" and "Fit inside"?',
        answer:
          'Crop to fill covers the whole size you asked for and trims the edges that don’t fit, which suits profile photos. Fit inside keeps the whole picture and fills the leftover space, which suits logos and documents.',
      },
      {
        question: 'Can I make a picture bigger here?',
        answer: 'Yes, but for 2×, 3× or 4× use the Enlarge tab, which uses sharper resampling for upscaling.',
      },
      { question: 'Is my image uploaded?', answer: ON_DEVICE },
    ],
    related: ['resize-image-by-percentage', 'resize-image-to-1080x1080', 'reduce-photo-size-for-online-application', 'enlarge-small-image'],
  },
  {
    slug: 'resize-image-by-percentage',
    toolId: 'image-resizer',
    preset: { mode: 'resize', unit: 'percent', percent: '50' },
    heading: 'Resize an image by percentage',
    subtitle: 'Make a picture half the size, or any percentage, in one step.',
    metaTitle: 'Resize Image by Percentage Online Free | Make Photo Smaller | Eazitool',
    metaDescription:
      'Shrink an image to 50%, 25% or any percentage of its size while keeping its shape. Free, on your device, with nothing uploaded.',
    keywords: ['resize image by percentage', 'make image half size', 'scale image down', 'shrink image dimensions'],
    intro:
      'Scaling by percentage keeps the picture’s shape exactly and is the quickest way to make a large photo smaller in pixels, for example before adding it to a document or slides.',
    steps: [
      'Choose your image.',
      'Percentage is already selected at 50%. Move the slider to change it.',
      'Press Resize and download the result.',
    ],
    faqs: [
      {
        question: 'Does 50% make the file half the size in KB?',
        answer:
          'It usually makes it much smaller, about a quarter, because both the width and height halve. If you need an exact KB limit, use the Compress tab instead.',
      },
      { question: 'Is my image uploaded?', answer: ON_DEVICE },
    ],
    related: ['resize-image-in-pixels', 'compress-image-to-500kb', 'enlarge-small-image'],
  },
  {
    slug: 'resize-image-to-1080x1080',
    toolId: 'image-resizer',
    preset: { mode: 'resize', width: '1080', height: '1080' },
    heading: 'Resize an image to 1080 × 1080 (square)',
    subtitle: 'Make a square picture for posts, product photos and profile pictures.',
    metaTitle: 'Resize Image to 1080x1080 Online Free | Square Photo | Eazitool',
    metaDescription:
      'Turn any photo into a 1080 × 1080 square without stretching it: crop to fill or fit inside with padding. Free and on your device.',
    keywords: ['resize image to 1080x1080', 'make photo square', 'square image resizer', 'resize product photo square'],
    intro:
      '1080 × 1080 pixels is a common square size for social media posts and online shop product photos. Choose "Crop to fill" to fill the square and trim the edges, or "Fit inside" to keep the whole picture with space around it.',
    steps: [
      'Choose your photo.',
      'The size is already set to 1080 × 1080.',
      'Pick "Crop to fill" or "Fit inside", then press Resize.',
      'Download your square picture.',
    ],
    faqs: [
      {
        question: 'Will my photo be stretched?',
        answer:
          'Not with "Crop to fill" or "Fit inside". Only "Stretch" changes the shape, and it is there for the rare cases that need it.',
      },
      { question: 'Is my photo uploaded?', answer: ON_DEVICE },
    ],
    related: ['resize-image-to-1080x1920', 'resize-image-in-pixels', 'compress-image-to-200kb'],
  },
  {
    slug: 'resize-image-to-1080x1920',
    toolId: 'image-resizer',
    preset: { mode: 'resize', width: '1080', height: '1920' },
    heading: 'Resize an image to 1080 × 1920 (tall, for status and stories)',
    subtitle: 'Make a tall 9:16 picture that fills a phone screen.',
    metaTitle: 'Resize Image to 1080x1920 Online Free | Status & Story Size | Eazitool',
    metaDescription:
      'Make a full-screen 1080 × 1920 picture for WhatsApp status and stories, cropped or padded so nothing is stretched. Free and on your device.',
    keywords: ['resize image to 1080x1920', 'whatsapp status size', 'story size image', '9:16 image resizer'],
    intro:
      '1080 × 1920 pixels is the tall 9:16 shape of a phone screen, used by status updates and stories. Pick "Fit inside" to keep the whole picture, such as a flyer or price list, or "Crop to fill" to fill the screen edge to edge.',
    steps: [
      'Choose your picture.',
      'The size is already set to 1080 × 1920.',
      'Pick "Fit inside" for flyers and price lists, or "Crop to fill" for photos.',
      'Press Resize and download.',
    ],
    faqs: [
      {
        question: 'Why does my status cut off the sides of my flyer?',
        answer:
          'A flyer that is wider than 9:16 gets cropped to fill the screen. Resize it here with "Fit inside" first and the whole flyer shows.',
      },
      { question: 'Is my picture uploaded?', answer: ON_DEVICE },
    ],
    related: ['resize-image-to-1080x1080', 'resize-image-in-pixels', 'compress-image-to-500kb'],
  },
  {
    slug: 'enlarge-small-image',
    toolId: 'image-resizer',
    preset: { mode: 'enlarge', scale: '2' },
    heading: 'Enlarge a small image',
    subtitle: 'Make a small picture 2×, 3× or 4× bigger with clean, smooth edges.',
    metaTitle: 'Enlarge Image Online Free | Make Small Picture Bigger 2x 4x | Eazitool',
    metaDescription:
      'Make a small photo or logo 2, 3 or 4 times bigger with high-quality resampling. Free, on your device, nothing uploaded.',
    keywords: ['enlarge image', 'make image bigger', 'upscale image online free', 'increase image size without losing quality'],
    intro:
      'Enlarging is for pictures that are too small for where you need them, like a logo for a banner or an old photo for printing. The tool uses Lanczos resampling, which keeps edges smoother than a plain stretch. It can’t add detail the original never had, so a blurry photo stays blurry, just bigger.',
    steps: ['Choose your image.', 'Pick 2×, 3× or 4×.', 'Choose PNG for logos and text, JPG for photos, then press Enlarge.', 'Download the bigger image.'],
    faqs: [
      {
        question: 'Will enlarging make a blurry photo sharp?',
        answer:
          'No tool can recover detail that was never captured. Enlarging gives you more pixels with smooth edges, which looks better than stretching, but it won’t fix blur.',
      },
      {
        question: 'Why is 4× not available for my picture?',
        answer: 'Very big results would use too much memory on a phone, so the largest options are turned off when the result would be too big.',
      },
      { question: 'Is my image uploaded?', answer: ON_DEVICE },
    ],
    related: ['resize-image-in-pixels', 'resize-image-by-percentage', 'png-to-jpg'],
  },
  {
    slug: 'heic-to-jpg',
    toolId: 'image-converter',
    preset: { to: 'jpeg' },
    heading: 'Convert HEIC to JPG',
    subtitle: 'Turn iPhone photos into JPGs that every website, portal and phone accepts.',
    metaTitle: 'HEIC to JPG Converter Online Free | iPhone Photo to JPG | Eazitool',
    metaDescription:
      'Convert iPhone HEIC photos to JPG in seconds, on your device with nothing uploaded. Works on Android, Windows and iPhone. Free, no signup.',
    keywords: ['heic to jpg', 'convert heic to jpg', 'iphone photo to jpg', 'heic converter online free', 'open heic file'],
    intro:
      'iPhones save photos as HEIC by default. Many upload forms, Windows computers and Android phones can’t open HEIC, so they reject the file or show nothing. Converting to JPG fixes that and keeps the photo upright.',
    steps: ['Choose your HEIC photo. A preview appears even if your phone can’t open HEIC.', 'JPG is already selected.', 'Press Convert and download your JPG.'],
    faqs: [
      {
        question: 'Can I stop my iPhone saving photos as HEIC?',
        answer: 'Yes: Settings → Camera → Formats → Most Compatible. New photos will then be JPG. Photos you already took stay HEIC, so convert those here.',
      },
      {
        question: 'Does converting lose quality?',
        answer: 'Very little. The JPG is saved at high quality by default, and you can raise the quality slider if you want.',
      },
      { question: 'Is my photo uploaded?', answer: ON_DEVICE },
    ],
    related: ['compress-image-to-50kb', 'png-to-jpg', 'webp-to-jpg', 'avif-to-jpg'],
  },
  {
    slug: 'png-to-jpg',
    toolId: 'image-converter',
    preset: { to: 'jpeg' },
    heading: 'Convert PNG to JPG',
    subtitle: 'Make a PNG smaller and accepted by forms that only take JPG.',
    metaTitle: 'PNG to JPG Converter Online Free | Eazitool',
    metaDescription: 'Convert PNG images and screenshots to JPG for forms that only accept JPG. Transparent areas become white. Free, on your device.',
    keywords: ['png to jpg', 'convert png to jpg', 'png to jpeg', 'screenshot to jpg'],
    intro:
      'PNG is great for screenshots and graphics but makes large files from photos, and some forms accept JPG only. Converting gives you a smaller JPG. Any transparent background becomes white.',
    steps: ['Choose your PNG.', 'JPG is already selected.', 'Press Convert and download.'],
    faqs: [
      {
        question: 'What happens to a transparent background?',
        answer: 'JPG can’t store transparency, so transparent areas become white. Keep the PNG if you need the transparency.',
      },
      { question: 'Is my image uploaded?', answer: ON_DEVICE },
    ],
    related: ['jpg-to-png', 'heic-to-jpg', 'compress-image-to-100kb'],
  },
  {
    slug: 'jpg-to-png',
    toolId: 'image-converter',
    preset: { to: 'png' },
    heading: 'Convert JPG to PNG',
    subtitle: 'Get a PNG copy for design work, documents and tools that want PNG.',
    metaTitle: 'JPG to PNG Converter Online Free | Eazitool',
    metaDescription: 'Convert JPG photos to PNG for design apps, documents and websites that ask for PNG. Free, on your device, nothing uploaded.',
    keywords: ['jpg to png', 'convert jpg to png', 'jpeg to png'],
    intro:
      'Some apps and sites ask for PNG, and PNG doesn’t lose quality when it is edited and saved again. Converting won’t add a transparent background: the picture looks the same, just in PNG.',
    steps: ['Choose your JPG.', 'PNG is already selected.', 'Press Convert and download.'],
    faqs: [
      {
        question: 'Will my PNG be bigger than the JPG?',
        answer: 'Usually yes, because PNG keeps every pixel exactly. If size matters more than editing, keep the JPG or compress it instead.',
      },
      {
        question: 'Does this remove the background?',
        answer: 'No. Converting only changes the file type; the picture stays the same.',
      },
      { question: 'Is my image uploaded?', answer: ON_DEVICE },
    ],
    related: ['png-to-jpg', 'jpg-to-webp', 'enlarge-small-image'],
  },
  {
    slug: 'webp-to-jpg',
    toolId: 'image-converter',
    preset: { to: 'jpeg' },
    heading: 'Convert WebP to JPG',
    subtitle: 'Turn images saved from websites and WhatsApp into ordinary JPGs.',
    metaTitle: 'WebP to JPG Converter Online Free | Eazitool',
    metaDescription: 'Convert WebP images saved from websites into JPG that opens everywhere and uploads to any form. Free, on your device.',
    keywords: ['webp to jpg', 'convert webp to jpg', 'webp to jpeg', 'open webp file'],
    intro:
      'Pictures saved from websites often come as WebP, which some older apps and upload forms won’t accept. Converting to JPG makes them open and upload anywhere.',
    steps: ['Choose your WebP image.', 'JPG is already selected.', 'Press Convert and download.'],
    faqs: [
      { question: 'Does it work with animated WebP?', answer: 'Only the first frame is converted, because JPG holds a single picture.' },
      { question: 'Is my image uploaded?', answer: ON_DEVICE },
    ],
    related: ['jpg-to-webp', 'png-to-jpg', 'avif-to-jpg'],
  },
  {
    slug: 'jpg-to-webp',
    toolId: 'image-converter',
    preset: { to: 'webp' },
    heading: 'Convert JPG to WebP',
    subtitle: 'Make lighter images for your website or online shop.',
    metaTitle: 'JPG to WebP Converter Online Free | Smaller Website Images | Eazitool',
    metaDescription: 'Convert JPG or PNG images to WebP for faster websites and online shops. Usually much smaller at the same quality. Free, on your device.',
    keywords: ['jpg to webp', 'convert image to webp', 'png to webp', 'webp converter'],
    intro:
      'WebP images are usually noticeably smaller than JPG at the same quality, so web pages load faster and use less of your visitors’ data. Every modern browser shows WebP.',
    steps: ['Choose your JPG or PNG.', 'WebP is already selected. Adjust quality if you like.', 'Press Convert and download.'],
    faqs: [
      {
        question: 'Should I use WebP for portal uploads?',
        answer: 'No. Many forms only accept JPG or PNG. WebP is for websites you run yourself.',
      },
      { question: 'Is my image uploaded?', answer: ON_DEVICE },
    ],
    related: ['webp-to-jpg', 'resize-image-to-1080x1080', 'compress-image-to-200kb'],
  },
  {
    slug: 'avif-to-jpg',
    toolId: 'image-converter',
    preset: { to: 'jpeg' },
    heading: 'Convert AVIF to JPG',
    subtitle: 'Open and share AVIF pictures as ordinary JPGs.',
    metaTitle: 'AVIF to JPG Converter Online Free | Eazitool',
    metaDescription: 'Convert AVIF images to JPG so they open on any phone or computer and upload to any form. Free, on your device.',
    keywords: ['avif to jpg', 'convert avif to jpg', 'open avif file', 'avif to jpeg'],
    intro: 'AVIF is a newer image format some websites and phones use. Older apps can’t open it. Converting to JPG makes it work everywhere.',
    steps: ['Choose your AVIF image.', 'JPG is already selected.', 'Press Convert and download.'],
    faqs: [
      { question: 'My browser can’t show AVIF. Will this still work?', answer: 'It needs a browser that can read AVIF, which includes current Chrome, Edge, Firefox and Safari. Update your browser if it fails.' },
      { question: 'Is my image uploaded?', answer: ON_DEVICE },
    ],
    related: ['webp-to-jpg', 'heic-to-jpg', 'png-to-jpg'],
  },
  {
    slug: 'tiff-to-jpg',
    toolId: 'image-converter',
    preset: { to: 'jpeg' },
    heading: 'Convert TIFF to JPG',
    subtitle: 'Turn large scanner TIFF files into small JPGs you can email or upload.',
    metaTitle: 'TIFF to JPG Converter Online Free | Scanner Files to JPG | Eazitool',
    metaDescription: 'Convert TIFF scans from office scanners to JPG for email and upload forms. Free, on your device, nothing uploaded.',
    keywords: ['tiff to jpg', 'convert tif to jpg', 'tiff converter', 'scanner tiff to jpg'],
    intro:
      'Office scanners often save TIFF files, which are large and won’t open on most phones or upload forms. Converting to JPG makes them small and accepted everywhere.',
    steps: ['Choose your TIFF file.', 'JPG is already selected.', 'Press Convert and download.'],
    faqs: [
      { question: 'My TIFF has several pages. What happens?', answer: 'Only the first page is converted. For multi-page scans, turn each page into an image first, or ask the scanner to save as PDF.' },
      { question: 'Is my file uploaded?', answer: ON_DEVICE },
    ],
    related: ['compress-image-to-100kb', 'scan-document-to-pdf', 'png-to-jpg'],
  },
];
