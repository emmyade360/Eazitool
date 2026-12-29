import type { FaqItem } from '@/app/seo';
import type { IconKey } from './icon-keys';

export type { IconKey } from './icon-keys';

export type ToolCategoryId = 'pdf' | 'images' | 'cv';

/** `hybrid` works offline but produces a richer result when online. */
export type ToolRuntime = 'client' | 'server' | 'hybrid';

export type ToolBadge = 'AI' | 'NEW' | 'BETA' | 'ROAST';

export type CategoryColor = 'blue' | 'violet' | 'emerald' | 'rose';

export interface ToolSeo {
  metaTitle: string;
  metaDescription: string;
  /** Search phrases used by Eazitool's in-app tool finder. */
  keywords: string[];
  overview: string;
  /** "How to use" steps shown on the page, in order. */
  steps: string[];
  faqs: FaqItem[];
  relatedToolIds: string[];
}

export interface ToolSitemapConfig {
  include?: boolean;
  priority?: number;
  changeFrequency?: 'weekly' | 'monthly';
}

export interface ToolDef {
  /** Stable key. Also the review-gate key, so it must never be reused. */
  id: string;
  href: `/${string}`;
  category: ToolCategoryId;
  title: string;
  shortDescription: string;
  runtime: ToolRuntime;
  /** Files are processed on the user's device, not uploaded. Shown as a badge. */
  onDevice?: boolean;
  badges?: ToolBadge[];
  icon: IconKey;
  status: 'live' | 'planned';
  /** Surfaced first in search and on the home page. */
  popular?: boolean;
  /** Other sections that also show this tool. */
  alsoIn?: ToolCategoryId[];
  seo: ToolSeo;
  sitemap?: ToolSitemapConfig;
}

export interface CategoryDef {
  id: ToolCategoryId;
  label: string;
  /** Fits under an icon in the mobile tab bar. */
  shortLabel: string;
  icon: IconKey;
  color: CategoryColor;
  order: number;
  /** Indexable landing page listing the section's tools. */
  hubHref: `/${string}`;
  description: string;
}

/** One launcher entry for a tool, in its own section or one it is also listed in. */
export interface ToolTile {
  key: string;
  href: string;
  title: string;
  description: string;
  icon: IconKey;
  badge?: ToolBadge;
  categoryId: ToolCategoryId;
}
