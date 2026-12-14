/** What /api/roast-cv/improve returns. */
export interface ImproveResponse {
  markdown: string;
  changes: string[];
  keywordsAdded: string[];
  keywordsSkipped: string[];
  scoreBefore: number;
  scoreAfter: number;
}

/** The stages shown while the improved CV is written and its files are made. */
export const IMPROVE_STEPS = [
  { id: 'read', label: 'Reading your CV and the review' },
  { id: 'bullets', label: 'Rewriting weak bullet points' },
  { id: 'keywords', label: 'Adding the keywords recruiters search for' },
  { id: 'clean', label: 'Cleaning up wording, tense and punctuation' },
  { id: 'finish', label: 'Finishing up' },
  { id: 'docs', label: 'Preparing your documents' },
  { id: 'ready', label: 'Getting it ready' },
] as const;
