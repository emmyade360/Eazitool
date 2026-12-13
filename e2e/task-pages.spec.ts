import { readFile } from 'node:fs/promises';
import { PDFDocument } from '@cantoo/pdf-lib';
import sharp from 'sharp';
import { expect, test, type Page } from '@playwright/test';
import { TASKS, taskHref } from '../lib/tasks';
import { makePdf } from '../test/fixtures/make-pdf';

/**
 * Task pages (/do/<job>): each opens an existing tool already set up for one
 * job. These check every page is server-rendered with its own heading and
 * help, and that the preset really reaches the tool.
 */

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const now = new Date().toISOString();
    const seen = Object.fromEntries(
      ['image-converter', 'image-resizer', 'image-resizer-compress', 'image-resizer-resize', 'pdf-compress', 'pdf-merge'].map((k) => [k, now]),
    );
    localStorage.setItem('eazitool_reviews_seen', JSON.stringify(seen));
  });
});

async function downloadResult(page: Page) {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('link', { name: /^Download/ }).click();
  return readFile((await (await downloadPromise).path())!);
}

test('every task page is in the server HTML with its own heading, steps and FAQ schema', async ({ request }) => {
  for (const task of TASKS) {
    const res = await request.get(taskHref(task.slug));
    expect(res.status(), task.slug).toBe(200);
    const html = await res.text();
    // Escaped as React renders text, so apostrophes and ampersands match.
    const heading = task.heading.replace(/&/g, '&amp;').replace(/'/g, '&#x27;');
    expect(html, task.slug).toContain(`>${heading}</h1>`);
    expect(html, task.slug).toContain('How to do it');
    expect(html, task.slug).toContain('"@type":"FAQPage"');
    expect(html, task.slug).toMatch(new RegExp(`<link rel="canonical" href="https?://[^"]+${taskHref(task.slug)}"`));
  }
});

test('the jobs index and the sitemap list every task page', async ({ page, request }) => {
  await page.goto('/do');
  await expect(page.getByRole('heading', { level: 1, name: 'What do you need to do?' })).toBeVisible();
  for (const task of TASKS) await expect(page.locator(`a[href="${taskHref(task.slug)}"]`).first()).toBeVisible();

  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const task of TASKS) expect(sitemap).toContain(`${taskHref(task.slug)}</loc>`);
});

test('an unknown job is a 404', async ({ request }) => {
  expect((await request.get('/do/no-such-job')).status()).toBe(404);
});

test('a task page renders without script errors and links back to the full tool', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/do/heic-to-jpg');
  await expect(page.getByRole('heading', { level: 1, name: 'Convert HEIC to JPG' })).toBeVisible();
  await expect(page.getByText('Runs on your device · not uploaded')).toBeVisible();
  await expect(page.getByRole('status', { name: 'Loading tool' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Open the full Image Converter' })).toHaveAttribute('href', '/tools/image-converter');
  expect(errors).toEqual([]);
});

test('"Compress a photo to 20KB" opens Compress with 20 KB chosen and the result fits', async ({ page }) => {
  const photo = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: '#808080', noise: { type: 'gaussian', mean: 128, sigma: 50 } } })
    .jpeg({ quality: 95 })
    .toBuffer();
  await page.goto('/do/compress-image-to-20kb');
  await expect(page.getByRole('tab', { name: /Compress/ })).toHaveAttribute('aria-selected', 'true');
  await page.locator('input[type="file"]').setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: photo });
  await expect(page.getByRole('radio', { name: '20 KB' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Compress to 20 KB' }).click();
  const out = await downloadResult(page);
  expect(out.length).toBeLessThanOrEqual(20 * 1024);
});

test('a KB size in the link that is not a preset goes into Custom', async ({ page }) => {
  const photo = await sharp({ create: { width: 400, height: 300, channels: 3, background: '#3366aa' } }).png().toBuffer();
  await page.goto('/tools/image-resizer?mode=compress&kb=40');
  await page.locator('input[type="file"]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: photo });
  await expect(page.getByRole('radio', { name: 'Custom' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('button', { name: 'Compress to 40 KB' })).toBeVisible();
});

test('"Resize to 1080 × 1080" makes an exact square', async ({ page }) => {
  const photo = await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#aa3366' } }).jpeg().toBuffer();
  await page.goto('/do/resize-image-to-1080x1080');
  await page.locator('input[type="file"]').setInputFiles({ name: 'wide.jpg', mimeType: 'image/jpeg', buffer: photo });
  await page.getByRole('button', { name: /^Resize/ }).click();
  const meta = await sharp(await downloadResult(page)).metadata();
  expect([meta.width, meta.height]).toEqual([1080, 1080]);
});

test('"PNG to JPG" starts on JPG and makes a JPG', async ({ page }) => {
  const png = await sharp({ create: { width: 300, height: 200, channels: 4, background: { r: 10, g: 120, b: 200, alpha: 1 } } }).png().toBuffer();
  await page.goto('/do/png-to-jpg');
  await page.locator('input[type="file"]').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('button', { name: 'Convert to JPG' }).click();
  expect((await sharp(await downloadResult(page)).metadata()).format).toBe('jpeg');
});

test('"PDF to Word" and "Word to PDF" start with the right formats chosen', async ({ page }) => {
  await page.goto('/do/word-to-pdf');
  await expect(page.getByRole('radiogroup', { name: 'Convert from' }).getByRole('radio', { name: 'Word' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radiogroup', { name: 'Convert to' }).getByRole('radio', { name: 'PDF' })).toHaveAttribute('aria-checked', 'true');
  await page.goto('/do/pdf-to-text');
  await expect(page.getByRole('radiogroup', { name: 'Convert from' }).getByRole('radio', { name: 'PDF' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radiogroup', { name: 'Convert to' }).getByRole('radio', { name: 'Text' })).toHaveAttribute('aria-checked', 'true');
});

test('"Compress a PDF to under 1MB" picks the 1MB target for a scan', async ({ page }) => {
  const scanImage = await sharp({ create: { width: 800, height: 1100, channels: 3, background: '#f4f4f4', noise: { type: 'gaussian', mean: 200, sigma: 30 } } })
    .jpeg()
    .toBuffer();
  const doc = await PDFDocument.create();
  const img = await doc.embedJpg(scanImage);
  doc.addPage([595, 842]).drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
  await page.goto('/do/compress-pdf-to-1mb');
  await page.locator('input[type="file"]').setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) });
  await expect(page.getByRole('radio', { name: 'Under 1MB' })).toHaveAttribute('aria-checked', 'true');
});

test('"Sign a PDF" opens the signature pad once a PDF is open', async ({ page }) => {
  const pdf = await makePdf((d) => d.font('R').fontSize(14).text('Please sign below.'));
  await page.goto('/do/sign-pdf');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign a PDF' })).toBeVisible();
  await page.locator('input[type="file"][accept*="pdf"]').setInputFiles({ name: 'letter.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf) });
  await expect(page.getByRole('dialog', { name: 'Add your signature' })).toBeVisible({ timeout: 20_000 });
});

test('each tool page links to its popular jobs', async ({ page }) => {
  await page.goto('/tools/image-resizer');
  const jobs = page.getByRole('heading', { level: 2, name: 'Popular jobs with Image Resizer' });
  await expect(jobs).toBeVisible();
  await expect(page.locator('a[href="/do/compress-image-to-50kb"]')).toBeVisible();
});
