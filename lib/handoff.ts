/**
 * Passes a file from one tool to another during client-side navigation, e.g.
 * Audio to Document → "Edit in Doc Editor". Kept in memory only: nothing is
 * stored, and a full page reload simply shows the receiving tool's own picker.
 */

export interface HandoffFile {
  /** The receiving tool's id. */
  to: string;
  file: File;
}

let pending: HandoffFile | null = null;

export function handOff(to: string, file: File): void {
  pending = { to, file };
}

/** Returns the file waiting for this tool, once. */
export function takeHandoff(to: string): File | null {
  if (pending?.to !== to) return null;
  const { file } = pending;
  pending = null;
  return file;
}
