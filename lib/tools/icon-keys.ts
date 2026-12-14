/**
 * Icon names the registry may use. Kept as plain strings so the registry (also
 * read by the sitemap and metadata on the server) never imports React; the
 * mapping to real icon components lives in `components/icons`.
 */
export const ICON_KEYS = [
  'cat-pdf',
  'cat-image',
  'cat-cv',
  'file-pen',
  'doc-pen',
  'audio-doc',
  'combine',
  'scissors',
  'shrink',
  'unlock',
  'signature',
  'form',
  'scan-line',
  'file-output',
  'file-type',
  'file-text',
  'image-convert',
  'scaling',
  'zoom-in',
  'minimize',
  'file-user',
  'flame',
  'wand',
  'mail',
] as const;

export type IconKey = (typeof ICON_KEYS)[number];
