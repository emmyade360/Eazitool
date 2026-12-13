import type { TaskPage } from './types';

export const CV_TASKS: TaskPage[] = [
  {
    slug: 'make-a-cv-online',
    toolId: 'cv-builder',
    heading: 'Make a CV online that employers’ software can read',
    subtitle: 'Fill in your details, let AI help with the wording, and download a clean CV as PDF or Word.',
    metaTitle: 'Make a CV Online Free | ATS CV Builder for Nigerian Jobs | Eazitool',
    metaDescription:
      'Create a professional, ATS-friendly CV on your phone with AI help on the wording. Download as PDF or Word. Free, no signup.',
    keywords: ['make cv online free', 'cv maker nigeria', 'create cv on phone', 'ats cv template', 'how to write a cv'],
    intro:
      'Many employers, especially banks, oil and gas firms and large companies, use software to filter CVs before a person reads them. This builder makes a single-column CV with standard headings and real text, which that software reads well, and helps you turn duties into results.',
    steps: [
      'Fill in your contact details, education and experience.',
      'Use the AI help to turn each job’s duties into clear achievements.',
      'Pick a template and check the preview.',
      'Download as PDF, or Word if the employer asks for an editable file.',
    ],
    faqs: [
      {
        question: 'Should my CV have a photo?',
        answer: 'Usually not, unless the advert asks for one. A photo adds file size and some screening software ignores or mangles it.',
      },
      {
        question: 'How long should my CV be?',
        answer: 'One page for recent graduates and NYSC members; two pages for most experienced candidates. Cut anything that doesn’t help for the job you are applying to.',
      },
    ],
    related: ['check-cv-ats-score', 'tailor-cv-to-job-advert', 'write-application-letter', 'compress-cv-pdf'],
  },
  {
    slug: 'check-cv-ats-score',
    toolId: 'roast-cv',
    heading: 'Check your CV’s ATS score',
    subtitle: 'Find out why your CV isn’t getting replies, and what to fix first.',
    metaTitle: 'Free CV Checker | ATS Score and Honest CV Review | Eazitool',
    metaDescription:
      'Upload your CV and get an ATS score out of 100, the problems ranked by impact and rewritten bullet points. Free, PDF or Word.',
    keywords: ['cv checker', 'ats cv checker free', 'check my cv', 'cv review online', 'why is my cv not getting replies'],
    intro:
      'If you send many applications and hear nothing back, the CV may be failing the automated screen, or reading as a list of duties instead of results. Upload it for a blunt review: a score, the issues ranked by how much they cost you, and stronger rewrites of weak lines.',
    steps: ['Choose your CV (PDF or Word).', 'Wait for the review.', 'Fix the top issues first and use the rewritten bullet points.', 'Check again to see your new score.'],
    faqs: [
      {
        question: 'What does the score measure?',
        answer: 'Whether the file can be read at all, whether standard sections are present, and whether your bullet points show results rather than duties.',
      },
      { question: 'Do you keep my CV?', answer: 'No. It is processed to produce your review and is not saved.' },
    ],
    related: ['tailor-cv-to-job-advert', 'make-a-cv-online', 'compress-cv-pdf'],
  },
  {
    slug: 'tailor-cv-to-job-advert',
    toolId: 'cv-tailor',
    heading: 'Tailor your CV to a job advert',
    subtitle: 'See which skills from the advert your CV is missing, then fix it honestly.',
    metaTitle: 'Tailor CV to Job Description Free | Keyword Match | Eazitool',
    metaDescription:
      'Paste a job advert and your CV to see matched and missing keywords, get tailored bullet points, a matching letter and likely interview questions.',
    keywords: ['tailor cv to job description', 'cv keyword match', 'match resume to job ad', 'cv for specific job'],
    intro:
      'Sending the same CV everywhere is the most common reason good candidates get filtered out. Paste the advert and your CV: you see which of its skills and terms your CV already shows and which it is missing, plus suggestions for your bullet points, a letter draft and interview questions for that role.',
    steps: ['Paste the job advert.', 'Add your CV.', 'Read the matched and missing keywords.', 'Add the missing ones you genuinely have, using the suggested bullet points.'],
    faqs: [
      { question: 'Should I add every missing keyword?', answer: 'Only the ones that are true for you. Interviewers ask about them, and claiming skills you don’t have backfires.' },
    ],
    related: ['check-cv-ats-score', 'write-application-letter', 'make-a-cv-online'],
  },
  {
    slug: 'write-application-letter',
    toolId: 'cover-letter-generator',
    heading: 'Write a job application letter',
    subtitle: 'A formal application letter in the layout Nigerian employers expect, ready to send with your CV.',
    metaTitle: 'Application Letter for a Job | Formal Nigerian Format | Eazitool',
    metaDescription:
      'Write a formal job application letter with the right layout: addresses, date, "Application for the post of", and a proper closing. AI tailoring to the advert. Free.',
    keywords: ['application letter for a job', 'application letter format nigeria', 'how to write application letter', 'application for the post of'],
    intro:
      'A formal application letter has your address and date at the top right, the employer’s address on the left, a subject line naming the post and a respectful closing. Fill in your details and the job advert, and the letter is laid out for you and tailored to the role.',
    steps: ['Enter your details and the employer’s.', 'Paste the job advert so the letter fits the role.', 'Read it and adjust anything that isn’t right.', 'Download it as PDF.'],
    faqs: [
      { question: 'Do I need both a letter and a CV?', answer: 'Usually yes. The letter says why you fit this job; the CV is the evidence. Combine them into one PDF if the portal takes a single upload.' },
    ],
    related: ['merge-pdf-for-job-application', 'tailor-cv-to-job-advert', 'make-a-cv-online'],
  },
];
