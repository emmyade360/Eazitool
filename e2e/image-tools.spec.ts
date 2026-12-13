import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { Document, Packer, Paragraph } from 'docx';
import { expect, test, type Page } from '@playwright/test';

/**
 * The image and document sections: one tile per tool, with every format and
 * mode inside it. Drives the real pages against the production build and
 * checks the downloaded files themselves.
 */

async function photo(width: number, height: number, format: 'jpeg' | 'png' | 'tiff' = 'jpeg'): Promise<Buffer> {
  // Noise makes a realistic, hard-to-compress photo.
  const img = sharp({ create: { width, height, channels: 3, background: '#808080', noise: { type: 'gaussian', mean: 128, sigma: 40 } } });
  return format === 'png' ? img.png().toBuffer() : format === 'tiff' ? img.tiff().toBuffer() : img.jpeg({ quality: 95 }).toBuffer();
}

async function upload(page: Page, name: string, mimeType: string, buffer: Buffer) {
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType, buffer });
}

/** Marks today's rating prompt as seen, for tests that download several files. */
async function skipRatingPrompt(page: Page) {
  await page.addInitScript(() => {
    const now = new Date().toISOString();
    localStorage.setItem('eazitool_reviews_seen', JSON.stringify({ 'image-converter': now, 'image-resizer': now }));
  });
}

async function downloadResult(page: Page) {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('link', { name: /^Download/ }).click();
  const download = await downloadPromise;
  return { download, data: await readFile((await download.path())!) };
}

test.describe('sections list one tile per tool', () => {
  test('Image Tools shows the converter and resizer, not per-format shortcuts', async ({ page }) => {
    await page.goto('/');
    await page.locator('button[data-category="images"]').click();
    const flyout = page.getByRole('dialog', { name: 'Image Tools' });
    await expect(flyout.locator('[data-tile]')).toHaveCount(2);
    for (const name of ['Image Converter', 'Image Resizer']) {
      await expect(flyout.getByRole('link', { name: new RegExp(name) })).toBeVisible();
    }
    await expect(flyout.getByRole('link', { name: /PNG to JPG|WebP to JPG|Image to WebP|Compressor|Enlarger|Signature Maker|Passport Photo/ })).toHaveCount(0);
  });

  test('Document Tools shows one converter, not per-pair shortcuts', async ({ page }) => {
    await page.goto('/');
    await page.locator('button[data-category="documents"]').click();
    const flyout = page.getByRole('dialog', { name: 'Document Tools' });
    await expect(flyout.locator('[data-tile]')).toHaveCount(2);
    await expect(flyout.getByRole('link', { name: /Document Converter/ })).toBeVisible();
    await expect(flyout.getByRole('link', { name: /PDF to Text|Text to PDF|Word to Text|PDF to Word/ })).toHaveCount(0);
  });
});

test.describe('Image Converter', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    if (!testInfo.title.startsWith('suggests JPG')) await skipRatingPrompt(page);
  });

  test('suggests JPG for a PNG and converts it', async ({ page }) => {
    await page.goto('/tools/image-converter');
    await upload(page, 'logo.png', 'image/png', await photo(320, 200, 'png'));
    await expect(page.getByRole('radio', { name: 'JPG' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('radio', { name: 'PNG' })).toBeDisabled();
    await page.getByRole('button', { name: 'Convert to JPG' }).click();
    // The rating prompt waits until the file is downloaded instead of covering the button.
    await expect(page.getByRole('link', { name: 'Download JPG' })).toBeVisible();
    await expect(page.getByText('How would you rate this tool?')).toBeHidden();
    const { download, data } = await downloadResult(page);
    expect(download.suggestedFilename()).toBe('logo.jpg');
    const meta = await sharp(data).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 320, 200]);
    await expect(page.getByText('How would you rate this tool?')).toBeVisible();
  });

  test('converts to any format the user picks, including ones the browser cannot preview', async ({ page }) => {
    await page.goto('/tools/image-converter');
    await upload(page, 'scan.tiff', 'image/tiff', await photo(120, 90, 'tiff'));
    // Browsers can't show TIFF, so the image engine draws the preview.
    await expect(page.getByRole('img', { name: 'Selected image' })).toBeVisible();
    await expect(page.getByText('120 × 90 px')).toBeVisible();
    for (const [label, format] of [['WebP', 'webp'], ['PNG', 'png'], ['AVIF', 'heif'], ['GIF', 'gif']] as const) {
      await page.getByRole('radio', { name: label }).click();
      await page.getByRole('button', { name: `Convert to ${label}` }).click();
      const { data } = await downloadResult(page);
      expect((await sharp(data).metadata()).format, label).toBe(format);
    }
  });

  test('?to= from old shortcut links keeps the chosen format', async ({ page }) => {
    await page.goto('/tools/image-converter?to=webp');
    await upload(page, 'photo.jpg', 'image/jpeg', await photo(200, 100));
    await expect(page.getByRole('radio', { name: 'WebP' })).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: 'Convert to WebP' }).click();
    const { download } = await downloadResult(page);
    expect(download.suggestedFilename()).toBe('photo.webp');
  });

  test('rejects files that are not images', async ({ page }) => {
    await page.goto('/tools/image-converter');
    await upload(page, 'cv.pdf', 'application/pdf', Buffer.from('%PDF-1.4'));
    await expect(page.getByRole('alert').filter({ hasText: /not an image/ })).toBeVisible();
  });
});

test.describe('Image Resizer', () => {
  test.beforeEach(async ({ page }) => skipRatingPrompt(page));

  test('resize keeps proportions by default', async ({ page }) => {
    await page.goto('/tools/image-resizer');
    await expect(page.getByRole('tab', { name: 'Resize' })).toHaveAttribute('aria-selected', 'true');
    await upload(page, 'photo.jpg', 'image/jpeg', await photo(1200, 800));
    await expect(page.getByText('1200 × 800 px')).toBeVisible();
    await page.getByLabel('Width (px)').fill('600');
    await expect(page.getByLabel('Height (px)')).toHaveValue('400');
    await page.getByRole('button', { name: 'Resize to 600 × 400' }).click();
    const { data } = await downloadResult(page);
    const meta = await sharp(data).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 600, 400]);
  });

  test('resize to an exact square crops to fill when proportions are unlocked', async ({ page }) => {
    await page.goto('/tools/image-resizer');
    await upload(page, 'photo.jpg', 'image/jpeg', await photo(1200, 800));
    await page.getByRole('button', { name: 'Keep proportions' }).click();
    await page.getByLabel('Width (px)').fill('300');
    await page.getByLabel('Height (px)').fill('300');
    await expect(page.getByRole('radio', { name: 'Crop to fill' })).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('radio', { name: 'PNG' }).click();
    await page.getByRole('button', { name: 'Resize to 300 × 300' }).click();
    const { data } = await downloadResult(page);
    const meta = await sharp(data).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['png', 300, 300]);
  });

  test('enlarge makes the image 2× bigger and updates the address', async ({ page }) => {
    await page.goto('/tools/image-resizer');
    await page.getByRole('tab', { name: 'Enlarge' }).click();
    await expect(page).toHaveURL(/\?mode=enlarge$/);
    await upload(page, 'small.png', 'image/png', await photo(200, 150, 'png'));
    await expect(page.getByRole('radio', { name: /2×\s*400 × 300/ })).toBeVisible();
    await page.getByRole('button', { name: 'Enlarge 2×' }).click();
    const { data } = await downloadResult(page);
    const meta = await sharp(data).metadata();
    expect([meta.width, meta.height]).toEqual([400, 300]);
  });

  test('compress gets a photo under 50 KB on the device', async ({ page }) => {
    await page.goto('/tools/image-resizer?mode=compress');
    await expect(page.getByRole('tab', { name: 'Compress to KB' })).toHaveAttribute('aria-selected', 'true');
    const original = await photo(1600, 1200);
    expect(original.length).toBeGreaterThan(500 * 1024);
    await upload(page, 'passport.jpg', 'image/jpeg', original);
    const uploads: string[] = [];
    page.on('request', (req) => {
      if (req.method() === 'POST') uploads.push(req.url());
    });
    await page.getByRole('button', { name: 'Compress to 50 KB' }).click();
    await expect(page.getByText('Fits under 50 KB.')).toBeVisible();
    const { download, data } = await downloadResult(page);
    expect(download.suggestedFilename()).toBe('passport_50kb.jpg');
    expect(data.length).toBeLessThanOrEqual(50 * 1024);
    expect((await sharp(data).metadata()).format).toBe('jpeg');
    expect(uploads.filter((url) => url.includes('/api/image'))).toEqual([]);
  });

  test('switching tabs keeps the picked image and the arrow keys move between tabs', async ({ page }) => {
    await page.goto('/tools/image-resizer');
    await upload(page, 'photo.jpg', 'image/jpeg', await photo(400, 300));
    await page.getByRole('tab', { name: 'Resize' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Enlarge' })).toBeFocused();
    await expect(page.getByRole('tab', { name: 'Enlarge' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('photo.jpg', { exact: false }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enlarge 2×' })).toBeEnabled();
  });

  test('old Image Compressor links open the Compress tab', async ({ page }) => {
    await page.goto('/tools/image-compressor');
    await expect(page).toHaveURL(/\/tools\/image-resizer\?mode=compress$/);
    await expect(page.getByRole('tab', { name: 'Compress to KB' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { level: 1, name: 'Image Resizer' })).toBeVisible();
  });
});

test('Document Converter picks the source format from the file', async ({ page }) => {
  await page.goto('/tools/document-converter');
  const from = page.getByRole('radiogroup', { name: 'Convert from' });
  const to = page.getByRole('radiogroup', { name: 'Convert to' });
  await expect(from.getByRole('radio', { name: 'PDF' })).toHaveAttribute('aria-checked', 'true');
  const docx = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Hello from Word')] }] }));
  await upload(page, 'letter.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', docx);
  const groups = page.locator('h2', { hasText: /^(From|To)$/ });
  await expect(groups).toHaveCount(2);
  await expect(from.getByRole('radio', { name: 'Word' })).toHaveAttribute('aria-checked', 'true');
  await expect(to.getByRole('radio', { name: 'PDF' })).toHaveAttribute('aria-checked', 'true');
  await expect(to.getByRole('radio', { name: 'Word' })).toBeDisabled();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Convert file/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('letter.pdf');
  const data = await readFile((await download.path())!);
  expect(data.subarray(0, 5).toString()).toBe('%PDF-');
});
