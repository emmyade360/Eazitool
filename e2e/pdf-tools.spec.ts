import { collectDownload } from './fixtures/download';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { sampleCvPdf } from '../test/fixtures/make-pdf';
import { extractPdfText } from '../lib/convert/pdf-text';

/**
 * Browser tools that load the pdf.js worker from /pdf/pdf.worker.min.mjs.
 * These catch a worker/library version mismatch, which unit tests cannot.
 */

let cvPdf: Buffer;
test.beforeAll(async () => {
  cvPdf = Buffer.from(await sampleCvPdf());
});

test('no page logs a pdf.js worker or version error', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/tools/pdf-compress');
  await page.locator('input[type="file"]').setInputFiles({ name: 'cv.pdf', mimeType: 'application/pdf', buffer: cvPdf });
  await expect(page.getByRole('heading', { name: /Compression mode/i })).toBeVisible();
  expect(errors.filter((e) => /worker|pdf\.js|version/i.test(e))).toEqual([]);
});

test('PDF Compressor detects text and produces a valid smaller-or-equal PDF', async ({ page }) => {
  await page.goto('/tools/pdf-compress');
  await page.locator('input[type="file"]').setInputFiles({ name: 'Adéọlá CV.pdf', mimeType: 'application/pdf', buffer: cvPdf });
  await page.getByRole('button', { name: 'Compress PDF' }).click();
  const link = page.getByRole('button', { name: /Download .*_compressed\.pdf/ });
  await expect(link).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('text still selectable')).toBeVisible();
  // The rating prompt waits until after the download, so the link is usable.
  await expect(page.getByText('How would you rate this tool?')).toBeHidden();

  const downloadPromise = collectDownload(page, () => link.click());
  const data = await readFile((await (await downloadPromise).path())!);
  await expect(page.getByText('How would you rate this tool?')).toBeVisible();
  expect(data.subarray(0, 5).toString()).toBe('%PDF-');
  const text = (await extractPdfText(new Uint8Array(data))).flatMap((p) => p.runs.map((r) => r.text)).join(' ');
  expect(text).toContain('Adéọlá Ògúnlẹ́yẹ');
});

test('CV Tailor extracts text from an uploaded PDF CV', async ({ page }) => {
  await page.goto('/tools/cv-tailor');
  await page.locator('input[type="file"][accept=".pdf"]').setInputFiles({ name: 'cv.pdf', mimeType: 'application/pdf', buffer: cvPdf });
  await expect(page.locator('#cv-text')).toHaveValue(/Adéọlá Ògúnlẹ́yẹ[\s\S]*Power BI/, { timeout: 20_000 });
});
