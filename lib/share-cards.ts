import { CATEGORIES, getLiveTools, getCategory } from '@/lib/tools/registry';
import type { CategoryColor } from '@/lib/tools/types';

/** Flat accent per section, matching the sidebar tones. */
const ACCENT: Record<CategoryColor, string> = {
  rose: '#F43F5E',
  emerald: '#16C47F',
  blue: '#3B7BFF',
  violet: '#8B5CF6',
};

export interface ShareCard {
  /** Served at /og/<key>.png */
  key: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  accent: string;
  points: string[];
}

/** Every page's share image: the homepage, each section and each tool. */
export function shareCards(): ShareCard[] {
  return [
    {
      key: 'home',
      eyebrow: 'Made in Nigeria',
      title: 'Fix any file on your phone',
      subtitle: 'Edit PDFs, compress photos to 20KB, convert Word and build an ATS CV.',
      accent: ACCENT.emerald,
      points: ['Free', 'No signup', 'No watermark'],
    },
    ...CATEGORIES.map((category) => ({
      key: category.hubHref.slice(1),
      eyebrow: 'Eazitool',
      title: category.label,
      subtitle: category.description,
      accent: ACCENT[category.color],
      points: ['Free', 'No signup', 'Works on your phone'],
    })),
    ...getLiveTools().map((tool) => ({
      key: tool.id,
      eyebrow: getCategory(tool.category).label,
      title: tool.title,
      subtitle: tool.shortDescription,
      accent: ACCENT[getCategory(tool.category).color],
      points: tool.onDevice ? ['Free', 'No signup', 'Not uploaded'] : ['Free', 'No signup', 'PDF & Word'],
    })),
  ];
}

export function shareCard(key: string): ShareCard | undefined {
  return shareCards().find((card) => card.key === key);
}
