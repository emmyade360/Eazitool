/**
 * A section colour. Each tool takes its section's tone (the registry's
 * category colour), so colours match everywhere.
 */
export type Tone = 'rose' | 'emerald' | 'blue' | 'violet';

interface ToneClasses {
  /** Solid icon tile (section and tool headers, launcher tiles). */
  tile: string;
  /** Pale chip or badge. */
  soft: string;
  text: string;
  ring: string;
  /** Primary button. */
  solid: string;
  /** A selected choice in an option group or tab row. */
  selected: string;
  /** Hover state for an unselected choice. */
  hover: string;
  /** File drop zone. */
  drop: string;
  /** Native range/checkbox accent and focus outline. */
  accent: string;
  /** Pale success-style result panel. */
  result: string;
}

// Full class strings, never built from parts, so Tailwind can see them.
export const TONES: Record<Tone, ToneClasses> = {
  rose: {
    tile: 'bg-rose-500 text-white',
    soft: 'bg-rose-50 text-rose-600',
    text: 'text-rose-600',
    ring: 'ring-rose-200',
    solid: 'bg-rose-600 text-white hover:bg-rose-700 focus-visible:outline-rose-600',
    selected: 'border-rose-600 bg-rose-600 text-white',
    hover: 'hover:border-rose-300 hover:bg-rose-50',
    drop: 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100',
    accent: 'accent-rose-600',
    result: 'bg-rose-50 text-rose-800',
  },
  emerald: {
    tile: 'bg-emerald-500 text-white',
    soft: 'bg-emerald-50 text-emerald-600',
    text: 'text-emerald-600',
    ring: 'ring-emerald-200',
    solid: 'bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:outline-emerald-600',
    selected: 'border-emerald-600 bg-emerald-600 text-white',
    hover: 'hover:border-emerald-300 hover:bg-emerald-50',
    drop: 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
    accent: 'accent-emerald-600',
    result: 'bg-emerald-50 text-emerald-800',
  },
  blue: {
    tile: 'bg-blue-600 text-white',
    soft: 'bg-blue-50 text-blue-600',
    text: 'text-blue-600',
    ring: 'ring-blue-200',
    solid: 'bg-blue-600 text-white hover:bg-blue-700 focus-visible:outline-blue-600',
    selected: 'border-blue-600 bg-blue-600 text-white',
    hover: 'hover:border-blue-300 hover:bg-blue-50',
    drop: 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100',
    accent: 'accent-blue-600',
    result: 'bg-blue-50 text-blue-800',
  },
  violet: {
    tile: 'bg-violet-600 text-white',
    soft: 'bg-violet-50 text-violet-600',
    text: 'text-violet-600',
    ring: 'ring-violet-200',
    solid: 'bg-violet-600 text-white hover:bg-violet-700 focus-visible:outline-violet-600',
    selected: 'border-violet-600 bg-violet-600 text-white',
    hover: 'hover:border-violet-300 hover:bg-violet-50',
    drop: 'border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100',
    accent: 'accent-violet-600',
    result: 'bg-violet-50 text-violet-800',
  },
};
