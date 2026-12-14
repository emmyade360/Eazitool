import { collectDownload } from './fixtures/download';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp, { type Sharp } from 'sharp';
import { expect, test, type Page } from '@playwright/test';

/**
 * The in-browser image engine (Rust → WebAssembly in a Web Worker): files
 * bigger than the server could ever accept are processed on the device, iPhone
 * HEIC photos open, sideways phone photos come out upright and location data
 * is removed.
 */

async function noisyJpeg(width: number, height: number, extra?: (img: Sharp) => Sharp) {
  let img = sharp({ create: { width, height, channels: 3, background: '#808080', noise: { type: 'gaussian', mean: 128, sigma: 60 } } }).jpeg({
    quality: 98,
  });
  if (extra) img = extra(img);
  return img.toBuffer();
}

async function upload(page: Page, name: string, mimeType: string, buffer: Buffer) {
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType, buffer });
}

async function downloadResult(page: Page) {
  const download = await collectDownload(page, () => page.getByRole('button', { name: /^Download/ }).click());
  return { download, data: await readFile((await download.path())!) };
}

function recordUploads(page: Page) {
  const posts: string[] = [];
  page.on('request', (req) => {
    // Image uploads only; page-view analytics don't count.
    if (req.method() === 'POST' && /\/api\/(convert|image)\//.test(req.url())) posts.push(req.url());
  });
  return posts;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const now = new Date().toISOString();
    localStorage.setItem('eazitool_reviews_seen', JSON.stringify({ 'image-converter': now, 'image-resizer': now }));
  });
});

test('a photo far over the 4.5 MB server limit converts, resizes and compresses on the device', async ({ page }) => {
  test.setTimeout(120_000);
  const big = await noisyJpeg(4000, 3000);
  expect(big.length).toBeGreaterThan(6 * 1024 * 1024);
  const posts = recordUploads(page);

  await page.goto('/tools/image-converter');
  await upload(page, 'big.jpg', 'image/jpeg', big);
  await page.getByRole('button', { name: 'Convert to PNG' }).click();
  let meta = await sharp((await downloadResult(page)).data).metadata();
  expect([meta.format, meta.width, meta.height]).toEqual(['png', 4000, 3000]);

  await page.goto('/tools/image-resizer');
  await upload(page, 'big.jpg', 'image/jpeg', big);
  await page.getByLabel('Width (px)').fill('1000');
  await page.getByRole('button', { name: 'Resize to 1000 × 750' }).click();
  meta = await sharp((await downloadResult(page)).data).metadata();
  expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 1000, 750]);

  await page.getByRole('tab', { name: 'Compress to KB' }).click();
  await page.getByRole('radio', { name: '100 KB' }).click();
  await page.getByRole('button', { name: 'Compress to 100 KB' }).click();
  await expect(page.getByText('Fits under 100 KB.')).toBeVisible({ timeout: 60_000 });
  const { data } = await downloadResult(page);
  expect(data.length).toBeLessThanOrEqual(100 * 1024);

  expect(posts).toEqual([]);
});

test('a sideways phone photo comes out upright, without its GPS location', async ({ page }) => {
  // Stored 400 × 300 with EXIF "rotate 90°", the way phones save portrait shots.
  const sideways = await noisyJpeg(400, 300, (img) =>
    img.withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '6/1 27/1 0/1' } }).withMetadata({ orientation: 6 }),
  );
  expect((await sharp(sideways).metadata()).orientation).toBe(6);

  await page.goto('/tools/image-resizer');
  await upload(page, 'portrait.jpg', 'image/jpeg', sideways);
  await page.getByLabel('Width (px)').fill('150');
  await expect(page.getByLabel('Height (px)')).toHaveValue('200');
  await page.getByRole('button', { name: 'Resize to 150 × 200' }).click();
  const meta = await sharp((await downloadResult(page)).data).metadata();
  expect([meta.width, meta.height]).toEqual([150, 200]);
  expect(meta.orientation ?? 1).toBe(1);
  expect(meta.exif).toBeUndefined();
});

test('an iPhone HEIC photo previews, converts to JPG and compresses to a portal size', async ({ page }) => {
  test.setTimeout(90_000);
  const heic = await readFile(join(__dirname, 'fixtures', 'example.heic'));
  const posts = recordUploads(page);

  await page.goto('/tools/image-converter');
  // Phones often send HEIC with no MIME type at all.
  await upload(page, 'IMG_0001.HEIC', '', heic);
  await expect(page.getByRole('img', { name: 'Selected image' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/\d+ × \d+ px/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Convert to JPG' }).click();
  const { download, data } = await downloadResult(page);
  expect(download.suggestedFilename()).toBe('IMG_0001.jpg');
  expect((await sharp(data).metadata()).format).toBe('jpeg');

  await page.goto('/tools/image-resizer?mode=compress');
  await upload(page, 'IMG_0001.HEIC', 'image/heic', heic);
  await page.getByRole('radio', { name: '50 KB' }).click();
  await page.getByRole('button', { name: 'Compress to 50 KB' }).click();
  await expect(page.getByText('Fits under 50 KB.')).toBeVisible({ timeout: 60_000 });
  expect((await downloadResult(page)).data.length).toBeLessThanOrEqual(50 * 1024);

  expect(posts).toEqual([]);
});

test('WebP and AVIF are written on the device too', async ({ page }) => {
  const posts = recordUploads(page);
  await page.goto('/tools/image-converter');
  await upload(page, 'photo.jpg', 'image/jpeg', await noisyJpeg(300, 200));
  for (const [label, format] of [['WebP', 'webp'], ['AVIF', 'heif']] as const) {
    await page.getByRole('radio', { name: label }).click();
    await page.getByRole('button', { name: `Convert to ${label}` }).click();
    const meta = await sharp((await downloadResult(page)).data).metadata();
    expect([meta.format, meta.width, meta.height], label).toEqual([format, 300, 200]);
  }
  expect(posts).toEqual([]);
});

test('a file that only pretends to be a photo gets a plain message instead of hanging', async ({ page }) => {
  await page.goto('/tools/image-resizer');
  await upload(page, 'photo.jpg', 'image/jpeg', Buffer.from('this is not really a photo '.repeat(40)));
  await page.getByRole('button', { name: 'Keep proportions' }).click();
  await page.getByLabel('Width (px)').fill('100');
  await page.getByLabel('Height (px)').fill('100');
  await page.getByRole('button', { name: 'Resize to 100 × 100' }).click();
  await expect(page.getByRole('alert').filter({ hasText: /image/i })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: /^Download/ })).toHaveCount(0);
});
