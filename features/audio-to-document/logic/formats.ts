/** What the recording is turned into. Shared by the page and the API routes. */
export const DOC_FORMATS = [
  {
    id: 'notes',
    label: 'Detailed notes',
    hint: 'Lectures, classes, sermons, trainings',
  },
  {
    id: 'minutes',
    label: 'Meeting minutes',
    hint: 'Decisions, action points and who does what',
  },
  {
    id: 'summary',
    label: 'Summary',
    hint: 'The main points on one page',
  },
  {
    id: 'qa',
    label: 'Questions & answers',
    hint: 'Study questions or an interview write-up',
  },
  {
    id: 'transcript',
    label: 'Transcript only',
    hint: 'Every word, typed out — no rewriting',
  },
] as const;

export type DocFormat = (typeof DOC_FORMATS)[number]['id'];

export function isDocFormat(value: unknown): value is DocFormat {
  return DOC_FORMATS.some((f) => f.id === value);
}

/** Spoken-language hints for the speech-to-text model; '' lets it detect. */
export const SPOKEN_LANGUAGES = [
  { id: '', label: 'Detect automatically' },
  { id: 'en', label: 'English (incl. Nigerian English & Pidgin)' },
  { id: 'yo', label: 'Yoruba' },
  { id: 'ha', label: 'Hausa' },
  { id: 'fr', label: 'French' },
] as const;

export type SpokenLanguage = (typeof SPOKEN_LANGUAGES)[number]['id'];

export function isSpokenLanguage(value: unknown): value is SpokenLanguage {
  return SPOKEN_LANGUAGES.some((l) => l.id === value);
}

/** Longest recording accepted, in seconds. */
export const MAX_AUDIO_SECONDS = 2 * 60 * 60;

/** Largest audio piece the transcribe route accepts (Vercel caps bodies at 4.5 MB). */
export const MAX_PIECE_BYTES = 4 * 1024 * 1024;

/** Largest file the page will try to read. */
export const MAX_FILE_MB = 500;

/** Words of transcript sent to the writer in one request. */
export const PART_WORDS = 3500;

/** Upper bound on transcript text the document route accepts in one request. */
export const MAX_PART_CHARS = 40_000;
