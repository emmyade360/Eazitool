import type { FaqItem } from '@/app/seo';

/**
 * A landing page for one real job ("compress a photo to 20KB") that opens an
 * existing tool already set up for it. Breadth for search engines without
 * adding tiles: every task page is one tool with a preset.
 */
export interface TaskPage {
  /** URL segment under /do/. Never reuse one once published. */
  slug: string;
  /** The registry tool the page opens. */
  toolId: string;
  /** Settings the tool starts with; keys must be in PRESET_RULES for the tool. */
  preset?: Readonly<Record<string, string>>;
  /** The page's H1. */
  heading: string;
  /** One line under the H1. */
  subtitle: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  /** Short "what this is" paragraph shown under the tool. */
  intro: string;
  /** How to do the job, in order. */
  steps: string[];
  /** Written for this job; never the tool's own FAQs again. */
  faqs: FaqItem[];
  /** Slugs of other task pages to link to. */
  related: string[];
  /**
   * Where a stated rule (a portal's size limit, a platform's dimensions) comes
   * from. Required for any page that quotes an outside rule.
   */
  source?: { label: string; url: string; checkedOn: string };
}
