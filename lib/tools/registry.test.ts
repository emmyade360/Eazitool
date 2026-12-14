import { describe, expect, it } from 'vitest';
import { HUB_COPY } from './hubs';
import {
  CATEGORIES,
  TOOLS,
  getAllTiles,
  getCategoryIdForPath,
  getCategoryTiles,
  getHubSitemapEntries,
  getSortedCategories,
  searchTiles,
  getRelatedTools,
  getSitemapEntries,
  getTool,
  toolMetadata,
} from './registry';

describe('registry integrity', () => {
  it('has unique tool ids', () => {
    const ids = TOOLS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has unique tool hrefs', () => {
    const hrefs = TOOLS.map((t) => t.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('points every tool at a declared category', () => {
    const categoryIds = new Set(CATEGORIES.map((c) => c.id));
    for (const tool of TOOLS) {
      expect(categoryIds, `${tool.id} category`).toContain(tool.category);
    }
  });

  it('resolves every relatedToolIds reference', () => {
    for (const tool of TOOLS) {
      for (const relatedId of tool.seo.relatedToolIds) {
        expect(getTool(relatedId), `${tool.id} -> ${relatedId}`).toBeDefined();
      }
    }
  });

  it('never lists a tool as related to itself', () => {
    for (const tool of TOOLS) {
      expect(tool.seo.relatedToolIds).not.toContain(tool.id);
    }
  });

  it('gives every tool SEO copy and at least one FAQ', () => {
    for (const tool of TOOLS) {
      expect(tool.seo.metaTitle.length, tool.id).toBeGreaterThan(0);
      expect(tool.seo.metaDescription.length, tool.id).toBeGreaterThan(0);
      expect(tool.seo.overview.length, tool.id).toBeGreaterThan(0);
      expect(tool.seo.faqs.length, tool.id).toBeGreaterThan(0);
    }
  });

  // Google cuts titles at about 60 characters and descriptions at about 160.
  it('fits titles and descriptions in a search result without being cut off', () => {
    for (const tool of TOOLS) {
      expect(tool.seo.metaTitle.length, tool.id).toBeLessThanOrEqual(60);
      expect(tool.seo.metaTitle, tool.id).toMatch(/ \| Eazitool$/);
      expect(tool.seo.metaDescription.length, tool.id).toBeGreaterThanOrEqual(110);
      expect(tool.seo.metaDescription.length, tool.id).toBeLessThanOrEqual(160);
    }
    for (const [id, copy] of Object.entries(HUB_COPY)) {
      expect(copy.metaTitle.length, id).toBeLessThanOrEqual(60);
      expect(copy.metaDescription.length, id).toBeLessThanOrEqual(160);
    }
  });

  it('gives every page its own title and description', () => {
    const titles = [...TOOLS.map((t) => t.seo.metaTitle), ...Object.values(HUB_COPY).map((c) => c.metaTitle)];
    const descriptions = [...TOOLS.map((t) => t.seo.metaDescription), ...Object.values(HUB_COPY).map((c) => c.metaDescription)];
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
  });

  it('gives every tool How-to steps and at least three FAQs', () => {
    for (const tool of TOOLS) {
      expect(tool.seo.steps.length, tool.id).toBeGreaterThanOrEqual(3);
      expect(tool.seo.faqs.length, tool.id).toBeGreaterThanOrEqual(3);
      const questions = tool.seo.faqs.map((faq) => faq.question);
      expect(new Set(questions).size, tool.id).toBe(questions.length);
    }
  });
});

describe('derived views', () => {
  it('includes every live tool in the sitemap and no query-string pages', () => {
    const paths = getSitemapEntries().map((e) => e.path);
    for (const tool of TOOLS.filter((t) => t.status === 'live')) {
      expect(paths).toContain(tool.href);
    }
    expect(paths.filter((path) => path.includes('?'))).toEqual([]);
  });

  it('includes Roast My CV under /tools', () => {
    expect(getSitemapEntries().map((e) => e.path)).toContain('/tools/roast-cv');
  });



  it('keeps planned tools out of the sitemap', () => {
    const paths = getSitemapEntries().map((e) => e.path);
    for (const tool of TOOLS.filter((t) => t.status === 'planned')) {
      expect(paths, tool.id).not.toContain(tool.href);
    }
  });

  it('resolves related tools to real links', () => {
    const related = getRelatedTools('image-resizer');
    expect(related.length).toBeGreaterThan(0);
    for (const item of related) {
      expect(item.href.startsWith('/')).toBe(true);
      expect(item.title.length).toBeGreaterThan(0);
    }
  });
});

describe('toolMetadata', () => {
  it('builds an absolute title so the root template is not appended twice', () => {
    const meta = toolMetadata('image-resizer');
    expect(meta.title).toEqual({
      absolute: 'Resize & Compress Photo to 20KB, 50KB Free | Eazitool',
    });
  });

  it('sets a canonical path matching the tool href', () => {
    expect(toolMetadata('roast-cv').alternates?.canonical).toBe('/tools/roast-cv');
  });

  it('throws on an unknown tool id rather than rendering empty metadata', () => {
    expect(() => toolMetadata('does-not-exist')).toThrow(/Unknown tool id/);
  });
});

describe('sections (sidebar launcher)', () => {
  it('has exactly the PDF & Documents, Image and CV sections, in that order', () => {
    expect(getSortedCategories().map((c) => c.id)).toEqual(['pdf', 'images', 'cv']);
    expect(getSortedCategories()[0].label).toBe('PDF & Documents');
  });

  it('no longer contains the retired career, legal, business or pack tools', () => {
    const ids = TOOLS.map((t) => t.id);
    for (const gone of [
      'salary-calculator',
      'cgpa-calculator',
      'aptitude-practice',
      'sop-writer',
      'tenancy-agreement',
      'affidavit-generator',
      'employment-letter',
      'invoice-generator',
      'receipt-generator',
      'quotation-generator',
      'flyer-maker',
      'application-pack',
      'sign-pdf', // merged into the PDF editor
      'image-upscaler', // merged into the Image Resizer
      'image-compressor', // merged into the Image Resizer
      'signature-maker',
      'passport-photo',
      'job-offer-checklist', // Job Safety section removed
      'scam-checker',
      'verify-employer',
    ]) {
      expect(ids).not.toContain(gone);
    }
  });

  it('gives every section at least one tile and puts the PDF editor first under PDF', () => {
    for (const category of CATEGORIES) {
      expect(getCategoryTiles(category.id).length, category.id).toBeGreaterThan(0);
    }
    const pdf = getCategoryTiles('pdf').map((t) => t.key);
    expect(pdf[0]).toBe('pdf-editor');
    // Sign and fill are tools inside the editor, not separate tiles.
    expect(pdf.some((k) => /sign|fill/.test(k))).toBe(false);
  });

  it('lists every live tool in its own section once, plus only the sections it is cross-listed in', () => {
    for (const tool of TOOLS.filter((t) => t.status === 'live')) {
      const sections = CATEGORIES.filter((c) => getCategoryTiles(c.id).some((t) => t.key === tool.id)).map((c) => c.id);
      expect(sections.sort(), tool.id).toEqual([tool.category, ...(tool.alsoIn ?? [])].sort());
      for (const id of sections) {
        expect(getCategoryTiles(id).filter((t) => t.key === tool.id).length, `${tool.id} in ${id}`).toBe(1);
      }
    }
  });

  it('has one tile per tool: formats and modes live inside the tools, not as extra tiles', () => {
    expect(getCategoryTiles('images').map((t) => t.key)).toEqual(['image-converter', 'image-resizer']);
    expect(getCategoryTiles('pdf').map((t) => t.key)).toEqual([
      'pdf-editor',
      'doc-editor',
      'document-converter',
      'document-scanner',
      'audio-to-document',
      'pdf-merge',
      'pdf-split',
      'pdf-compress',
      'pdf-unlock',
    ]);
    for (const tile of getAllTiles()) {
      expect(tile.href, tile.key).not.toContain('?');
    }
  });

  it('lists every tile once in search', () => {
    const all = getAllTiles().map((t) => t.key);
    expect(new Set(all).size).toBe(all.length);
  });

  it('highlights the right section for tool pages, query variants and hub pages', () => {
    expect(getCategoryIdForPath('/tools/pdf-editor')).toBe('pdf');
    expect(getCategoryIdForPath('/tools/image-resizer')).toBe('images');
    expect(getCategoryIdForPath('/tools/document-converter')).toBe('pdf');
    expect(getCategoryIdForPath('/tools/doc-editor')).toBe('pdf');
    expect(getCategoryIdForPath('/tools/roast-cv')).toBe('cv');
    expect(getCategoryIdForPath('/pdf-tools')).toBe('pdf');
    expect(getCategoryIdForPath('/')).toBeNull();
    expect(getCategoryIdForPath('/tools')).toBeNull();
  });

  it('finds tools by title, keyword and multiple words', () => {
    expect(searchTiles('edit pdf')[0].key).toBe('pdf-editor');
    expect(searchTiles('sign pdf')[0].key).toBe('pdf-editor');
    expect(searchTiles('fill form')[0].key).toBe('pdf-editor');
    expect(searchTiles('passport')[0].key).toBe('image-resizer');
    expect(searchTiles('png to jpg')[0].key).toBe('image-converter');
    expect(searchTiles('heic to jpg')[0].key).toBe('image-converter');
    expect(searchTiles('compress image to 50kb')[0].key).toBe('image-resizer');
    expect(searchTiles('enlarge image')[0].key).toBe('image-resizer');
    expect(searchTiles('pdf to word')[0].key).toBe('document-converter');
    expect(searchTiles('word to pdf')[0].key).toBe('document-converter');
    expect(searchTiles('edit word document')[0].key).toBe('doc-editor');
    expect(searchTiles('voice note to text')[0].key).toBe('audio-to-document');
    expect(searchTiles('lecture notes')[0].key).toBe('audio-to-document');
    expect(searchTiles('remove password from pdf')[0].key).toBe('pdf-unlock');
    expect(searchTiles('bank statement password')[0].key).toBe('pdf-unlock');
    expect(searchTiles('zzzz-no-such-tool')).toEqual([]);
    expect(searchTiles('   ').length).toBe(getAllTiles().length);
  });

  it('puts each hub page in the sitemap with a unique path', () => {
    const paths = getHubSitemapEntries().map((e) => e.path);
    expect(paths).toEqual(['/pdf-tools', '/image-tools', '/cv-tools']);
  });
});
