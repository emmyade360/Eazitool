import { describe, expect, it } from 'vitest';
import { TOOLS, getTool } from '@/lib/tools/registry';
import { TASKS, getLiveTasks, getRelatedTasks, getTask, getTaskSitemapEntries, getTasksForTool, taskHref, taskMetadata } from './index';
import { PRESET_RULES, isAcceptedParam, presetProblems } from './presets';

describe('task pages', () => {
  it('have unique, URL-safe slugs', () => {
    const slugs = TASKS.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('open a real, live tool', () => {
    for (const task of TASKS) {
      expect(getTool(task.toolId), task.slug).toBeDefined();
      expect(getTool(task.toolId)?.status, task.slug).toBe('live');
    }
  });

  it('only preset settings the tool accepts', () => {
    for (const task of TASKS) expect(presetProblems(task.toolId, task.preset), task.slug).toEqual([]);
  });

  it('link only to other existing task pages', () => {
    for (const task of TASKS) {
      expect(task.related.length, task.slug).toBeGreaterThan(0);
      for (const slug of task.related) {
        expect(getTask(slug), `${task.slug} -> ${slug}`).toBeDefined();
        expect(slug, task.slug).not.toBe(task.slug);
      }
      expect(getRelatedTasks(task).length).toBe(task.related.length);
    }
  });

  it('have their own title, description and heading (no duplicate pages)', () => {
    const titles = [...TASKS.map((t) => t.metaTitle), ...TOOLS.map((t) => t.seo.metaTitle)];
    const descriptions = [...TASKS.map((t) => t.metaDescription), ...TOOLS.map((t) => t.seo.metaDescription)];
    const headings = TASKS.map((t) => t.heading);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
    expect(new Set(headings).size).toBe(headings.length);
  });

  it('have useful content within search-result lengths', () => {
    for (const task of TASKS) {
      expect(task.metaTitle.length, task.slug).toBeLessThanOrEqual(75);
      expect(task.metaDescription.length, task.slug).toBeGreaterThanOrEqual(70);
      expect(task.metaDescription.length, task.slug).toBeLessThanOrEqual(170);
      expect(task.intro.length, task.slug).toBeGreaterThan(80);
      expect(task.steps.length, task.slug).toBeGreaterThanOrEqual(2);
      expect(task.faqs.length, task.slug).toBeGreaterThanOrEqual(1);
      expect(task.keywords.length, task.slug).toBeGreaterThan(0);
    }
  });

  it('cite a checked source for any outside rule', () => {
    for (const task of TASKS.filter((t) => t.source)) {
      expect(task.source!.url, task.slug).toMatch(/^https:\/\//);
      expect(task.source!.checkedOn, task.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('builds metadata with a canonical /do/ URL', () => {
    const task = getTask('compress-image-to-20kb')!;
    const meta = taskMetadata(task);
    expect(meta.alternates?.canonical).toBe('/do/compress-image-to-20kb');
    expect(meta.title).toEqual({ absolute: task.metaTitle });
  });

  it('lists every live task in the sitemap, plus the index page', () => {
    const paths = getTaskSitemapEntries().map((e) => e.path);
    expect(paths[0]).toBe('/do');
    expect(paths).toContain(taskHref('heic-to-jpg'));
    expect(paths.length).toBe(getLiveTasks().length + 1);
  });

  it('finds the jobs each tool does', () => {
    expect(getTasksForTool('image-resizer').map((t) => t.slug)).toContain('compress-image-to-50kb');
    expect(getTasksForTool('no-such-tool')).toEqual([]);
  });
});

describe('preset rules', () => {
  it('only name real tools', () => {
    for (const toolId of Object.keys(PRESET_RULES)) expect(getTool(toolId), toolId).toBeDefined();
  });

  it('reject unknown keys and bad values', () => {
    expect(presetProblems('image-resizer', { kb: '50' })).toEqual([]);
    expect(presetProblems('image-resizer', { kb: '0' })).toHaveLength(1);
    expect(presetProblems('image-resizer', { kb: '5.5' })).toHaveLength(1);
    expect(presetProblems('image-resizer', { colour: 'red' })).toHaveLength(1);
    expect(presetProblems('pdf-merge', { anything: 'x' })).toHaveLength(1);
    expect(isAcceptedParam('image-converter', 'to', 'webp')).toBe(true);
    expect(isAcceptedParam('image-converter', 'to', 'bmp')).toBe(false);
    expect(isAcceptedParam('image-converter', 'to', null)).toBe(false);
  });
});
