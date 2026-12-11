import type { FaqItem } from '@/app/seo';
import type { IconKey } from './icon-keys';

export type { IconKey } from './icon-keys';

export type ToolCategoryId = 'pdf' | 'images' | 'documents' | 'cv' | 'job-safety';

/** `hybrid` works offline but produces a richer result when online. */
export type ToolRuntime = 'client' | 'server' | 'hybrid';

export type ToolBadge = 'AI' | 'NEW' | 'BETA' | 'ROAST';

export type CategoryColor = 'blue' | 'violet' | 'emerald' | 'amber' | 'rose';

export interface ToolSeo {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  overview: string;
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
  badges?: ToolBadge[];
  icon: IconKey;
  status: 'live' | 'planned';
  /** Surfaced first in search and on the home page. */
  popular?: boolean;
  seo: ToolSeo;
  sitemap?: ToolSitemapConfig;
}

/**
 * A query-string preset of an existing tool (e.g. ?from=pdf&to=docx).
 * Listed in launchers but never given its own sitemap entry — the parent
 * tool's layout sets a canonical URL that variants would otherwise duplicate.
 */
export interface ToolVariant {
  id: string;
  toolId: string;
  href: string;
  title: string;
  shortDescription: string;
  icon: IconKey;
  /** Extra sections the shortcut also appears in, besides its tool's own. */
  alsoIn?: ToolCategoryId[];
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

/** One launcher entry: a tool or a conversion shortcut. */
export interface ToolTile {
  key: string;
  href: string;
  title: string;
  description: string;
  icon: IconKey;
  badge?: ToolBadge;
  categoryId: ToolCategoryId;
}

export type ListingEntry =
  | { kind: 'tool'; tool: ToolDef }
  | { kind: 'variant'; variant: ToolVariant };
