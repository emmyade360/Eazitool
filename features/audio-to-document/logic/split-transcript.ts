import { PART_WORDS } from './formats';

/**
 * Splits a long transcript into parts of about `maxWords` words for the
 * writer, breaking after a sentence where possible so no part starts
 * mid-thought. Short transcripts come back as a single part.
 */
export function splitTranscript(text: string, maxWords = PART_WORDS): string[] {
  const words = text.trim().split(/\s+/u).filter(Boolean);
  if (words.length === 0) return [];
  if (words.length <= maxWords) return [words.join(' ')];

  const parts: string[] = [];
  let start = 0;
  while (start < words.length) {
    let end = Math.min(start + maxWords, words.length);
    if (end < words.length) {
      // Look back up to 15% for the end of a sentence.
      const floor = end - Math.floor(maxWords * 0.15);
      for (let i = end; i > floor; i--) {
        if (/[.!?]["')\]]?$/u.test(words[i - 1])) {
          end = i;
          break;
        }
      }
    }
    parts.push(words.slice(start, end).join(' '));
    start = end;
  }
  // Fold a tiny tail into the previous part rather than sending it alone.
  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    if (last.split(' ').length < maxWords * 0.1) {
      parts.splice(parts.length - 2, 2, `${parts[parts.length - 2]} ${last}`);
    }
  }
  return parts;
}

/**
 * The last words of the transcript so far, given to the speech model as a
 * prompt so names and spelling stay consistent across pieces.
 */
export function continuityPrompt(text: string, maxChars = 600): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  const tail = trimmed.slice(-maxChars);
  const space = tail.indexOf(' ');
  return space >= 0 ? tail.slice(space + 1) : tail;
}

/**
 * Joins the typed pieces into paragraphs. Each piece is a few minutes of
 * speech; within a piece, a new paragraph starts every few sentences so the
 * transcript is readable.
 */
export function transcriptParagraphs(pieces: string[], sentencesPerParagraph = 5): string[] {
  const paragraphs: string[] = [];
  for (const piece of pieces) {
    const sentences = piece.trim().match(/[^.!?]+[.!?]+["')\]]?|[^.!?]+$/gu) ?? [];
    for (let i = 0; i < sentences.length; i += sentencesPerParagraph) {
      const paragraph = sentences
        .slice(i, i + sentencesPerParagraph)
        .map((s) => s.trim())
        .join(' ')
        .trim();
      if (paragraph) paragraphs.push(paragraph);
    }
  }
  return paragraphs;
}
