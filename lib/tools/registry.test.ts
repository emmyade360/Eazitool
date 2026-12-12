import { describe, expect, it } from 'vitest';
import {
  CATEGORIES,
  TOOLS,
  getListing,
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

  it('keeps meta descriptions within a sane length for search results', () => {
    for (const tool of TOOLS) {
      expect(tool.seo.metaDescription.length, tool.id).toBeLessThanOrEqual(200);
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

  it('covers the previously missing /roast-cv route', () => {
    expect(getSitemapEntries().map((e) => e.path)).toContain('/roast-cv');
  });

  it('places every tool (live and planned) in the listing exactly once', () => {
    const listed = getListing()
      .flatMap((group) => group.entries)
      .filter((e) => e.kind === 'tool')
      .map((e) => (e.kind === 'tool' ? e.tool.id : ''));

    const all = TOOLS.map((t) => t.id);
    expect(listed.sort()).toEqual(all.sort());
  });

  it('lists live tools before planned tools within each category', () => {
    for (const group of getListing()) {
      const statuses = group.entries
        .filter((e) => e.kind === 'tool')
        .map((e) => (e.kind === 'tool' ? e.tool.status : 'live'));
      const firstPlanned = statuses.indexOf('planned');
      if (firstPlanned === -1) continue;
      expect(statuses.slice(firstPlanned).every((s) => s === 'planned'), group.category.id).toBe(
        true,
      );
    }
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
      absolute: 'Free Image Resizer | Resize, Enlarge & Compress to 20KB, 50KB | Eazitool',
    });
  });

  it('sets a canonical path matching the tool href', () => {
    expect(toolMetadata('roast-cv').alternates?.canonical).toBe('/roast-cv');
  });

  it('throws on an unknown tool id rather than rendering empty metadata', () => {
    expect(() => toolMetadata('does-not-exist')).toThrow(/Unknown tool id/);
  });
});

describe('sections (sidebar launcher)', () => {
  it('has exactly the PDF, Image, Docs and CV sections, in that order', () => {
    expect(getSortedCategories().map((c) => c.id)).toEqual(['pdf', 'images', 'documents', 'cv']);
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
    expect(getCategoryTiles('documents').map((t) => t.key)).toEqual(['document-converter', 'document-scanner']);
    expect(getCategoryTiles('pdf').map((t) => t.key)).toEqual(['pdf-editor', 'pdf-merge', 'pdf-split', 'pdf-compress', 'document-converter']);
    for (const tile of getAllTiles()) {
      expect(tile.href, tile.key).not.toContain('?');
    }
  });

  it('shows the cross-listed Document Converter under PDF and Docs but only once in search', () => {
    expect(getCategoryTiles('pdf').map((t) => t.key)).toContain('document-converter');
    const all = getAllTiles().map((t) => t.key);
    expect(new Set(all).size).toBe(all.length);
    expect(getAllTiles().find((t) => t.key === 'document-converter')!.categoryId).toBe('documents');
  });

  it('highlights the right section for tool pages, query variants and hub pages', () => {
    expect(getCategoryIdForPath('/tools/pdf-editor')).toBe('pdf');
    expect(getCategoryIdForPath('/tools/image-resizer')).toBe('images');
    expect(getCategoryIdForPath('/tools/document-converter')).toBe('documents');
    expect(getCategoryIdForPath('/roast-cv')).toBe('cv');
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
    expect(searchTiles('zzzz-no-such-tool')).toEqual([]);
    expect(searchTiles('   ').length).toBe(getAllTiles().length);
  });

  it('puts each hub page in the sitemap with a unique path', () => {
    const paths = getHubSitemapEntries().map((e) => e.path);
    expect(paths).toEqual(['/pdf-tools', '/image-tools', '/document-tools', '/cv-tools']);
  });
});
