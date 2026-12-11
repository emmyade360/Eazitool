/**
 * Icon names the registry may use. Kept as plain strings so the registry (also
 * read by the sitemap and metadata on the server) never imports React; the
 * mapping to real icon components lives in `components/icons`.
 */
export const ICON_KEYS = [
  'cat-pdf',
  'cat-image',
  'cat-docs',
  'cat-cv',
  'cat-safety',
  'file-pen',
  'combine',
  'scissors',
  'shrink',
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
  'pen-tool',
  'id-card',
  'file-user',
  'flame',
  'wand',
  'mail',
  'shield-alert',
  'badge-check',
  'clipboard-check',
] as const;

export type IconKey = (typeof ICON_KEYS)[number];
