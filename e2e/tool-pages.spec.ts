import { collectDownload } from './fixtures/download';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from '@cantoo/pdf-lib';
import { expect, test } from '@playwright/test';
import { TOOLS } from '../lib/tools/registry';
import { makePdf } from '../test/fixtures/make-pdf';

/**
 * Every tool page is built from the same ToolPage shell. These check that each
 * one renders its registry title, its About/FAQ sections and no script errors,
 * and drive the two PDF tools that had no browser test.
 */

const live = TOOLS.filter((tool) => tool.status === 'live');

test.describe('every tool page', () => {
  for (const tool of live) {
    test(`${tool.href} renders its heading and SEO sections without errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await page.goto(tool.href);
      await expect(page.getByRole('heading', { level: 1, name: tool.title })).toBeVisible();
      await expect(page.getByRole('heading', { level: 2, name: `About ${tool.title}` })).toBeVisible();
      // Interactive part has replaced its loading skeleton.
      await expect(page.getByRole('status', { name: 'Loading tool' })).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
});

test('the old /roast-cv address moved under /tools', async ({ page }) => {
  const response = await page.goto('/roast-cv');
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/tools\/roast-cv$/);
});

async function pdfWithPages(labels: string[]) {
  return Buffer.from(
    await makePdf((doc) => {
      labels.forEach((label, i) => {
        if (i > 0) doc.addPage();
        doc.font('R').fontSize(20).text(label);
      });
    }),
  );
}

test.describe('PDF tools', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const now = new Date().toISOString();
      localStorage.setItem('eazitool_reviews_seen', JSON.stringify({ 'pdf-merge': now, 'pdf-split': now }));
    });
  });

  test('Merge PDF combines files in the chosen order', async ({ page }) => {
    await page.goto('/tools/pdf-merge');
    await page.locator('input[type="file"]').setInputFiles([
      { name: 'first.pdf', mimeType: 'application/pdf', buffer: await pdfWithPages(['A1', 'A2']) },
      { name: 'second.pdf', mimeType: 'application/pdf', buffer: await pdfWithPages(['B1']) },
    ]);
    await page.getByRole('button', { name: 'Move second.pdf up' }).click();
    await page.getByRole('button', { name: /Merge 2 PDFs/ }).click();
    const link = page.getByRole('button', { name: 'Download merged.pdf' });
    await expect(link).toBeVisible();
    const download = collectDownload(page, () => link.click());
    const merged = await PDFDocument.load(await readFile((await (await download).path())!));
    expect(merged.getPageCount()).toBe(3);
  });

  test('Merge PDF rejects a file that is not a PDF', async ({ page }) => {
    await page.goto('/tools/pdf-merge');
    await page.locator('input[type="file"]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await expect(page.getByRole('alert').filter({ hasText: /"notes.txt" is not a PDF/ })).toBeVisible();
  });

  test('Split PDF extracts the listed pages', async ({ page }) => {
    await page.goto('/tools/pdf-split');
    await page.locator('input[type="file"]').setInputFiles({ name: 'report.pdf', mimeType: 'application/pdf', buffer: await pdfWithPages(['1', '2', '3', '4']) });
    await expect(page.getByText('4 pages total')).toBeVisible();
    await page.getByLabel('Page numbers').fill('2-3');
    await page.getByRole('button', { name: 'Extract pages' }).click();
    const link = page.getByRole('button', { name: 'Download report_pages.pdf' });
    await expect(link).toBeVisible();
    const download = collectDownload(page, () => link.click());
    const extracted = await PDFDocument.load(await readFile((await (await download).path())!));
    expect(extracted.getPageCount()).toBe(2);
  });
});

test('CV Builder: sections toggle and reorder, and the next step waits for name and email', async ({ page }) => {
  await page.goto('/tools/cv-builder');
  const generate = page.getByRole('button', { name: 'Choose a design' });
  await expect(generate).toBeDisabled();

  await page.getByRole('switch', { name: 'Projects' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Projects' })).toBeVisible();
  await expect(page.getByText('5 / 11 sections active')).toBeVisible();

  // Move Skills above Education: the section cards follow the new order.
  await page.getByRole('button', { name: 'Move Skills up' }).click();
  const order = await page.locator('main h2').allTextContents();
  expect(order.indexOf('Skills')).toBeLessThan(order.indexOf('Education'));

  await page.getByLabel('Full Name *').fill('Ngozi Okafor');
  await page.getByLabel('Email *').fill('ngozi@example.com');
  await expect(generate).toBeEnabled();

  await page.getByRole('button', { name: 'Add position' }).click();
  await expect(page.getByText('Position 2')).toBeVisible();
});
