import { collectDownload } from './fixtures/download';
import { readFile } from 'node:fs/promises';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import mammoth from 'mammoth';
import sharp from 'sharp';
import { expect, test } from '@playwright/test';
import { makePdf, sampleCvPdf } from '../test/fixtures/make-pdf';

/**
 * Drives the real Document Converter page against the production build and
 * checks the downloaded files themselves.
 */

async function convertThroughUi(page: import('@playwright/test').Page, opts: {
  from: string; to: string; name: string; mimeType: string; buffer: Buffer;
}) {
  await page.goto(`/tools/document-converter?from=${opts.from}&to=${opts.to}`);
  await page.locator('input[type="file"]').setInputFiles({ name: opts.name, mimeType: opts.mimeType, buffer: opts.buffer });
  const download = await collectDownload(page, () => page.getByRole('button', { name: /Convert file/ }).click());
  return { download, data: await readFile((await download.path())!) };
}

test('PDF → Word gives an editable file with the right UTF-8 name', async ({ page }) => {
  const { download, data } = await convertThroughUi(page, {
    from: 'pdf', to: 'docx', name: 'Adéọlá CV.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await sampleCvPdf()),
  });
  expect(download.suggestedFilename()).toBe('Adéọlá CV.docx');
  const html = (await mammoth.convertToHtml({ buffer: data })).value;
  expect(html).toContain('Adéọlá Ògúnlẹ́yẹ');
  expect(html).toMatch(/<li>Built Power BI dashboards/);
  await expect(page.getByText('Your converted document is ready.')).toBeVisible();
  await expect(page.getByText(/This PDF is a scan/)).toHaveCount(0);
});

test('a scanned PDF converts and the page explains why it is not editable', async ({ page }) => {
  const scan = await sharp({ create: { width: 300, height: 420, channels: 3, background: '#eeeeee' } }).jpeg().toBuffer();
  const pdf = Buffer.from(await makePdf((doc) => doc.image(scan, 0, 0, { width: 595 })));
  const { data } = await convertThroughUi(page, { from: 'pdf', to: 'docx', name: 'scan.pdf', mimeType: 'application/pdf', buffer: pdf });
  expect(data.subarray(0, 2).toString()).toBe('PK');
  await expect(page.getByText(/This PDF is a scan/)).toBeVisible();
});

test('Word → PDF downloads a real PDF', async ({ page }) => {
  const docx = await Packer.toBuffer(new Document({ sections: [{ children: [
    new Paragraph({ children: [new TextRun({ text: 'Letter of Undertaking', bold: true })] }),
    new Paragraph('I, Ngozi Ọkàfọ̀, undertake to pay ₦250,000.'),
  ] }] }));
  const { download, data } = await convertThroughUi(page, {
    from: 'docx', to: 'pdf', name: 'undertaking.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: docx,
  });
  expect(download.suggestedFilename()).toBe('undertaking.pdf');
  expect(data.subarray(0, 5).toString()).toBe('%PDF-');
  expect(data.byteLength).toBeGreaterThan(2000);
});

test('a corrupt file shows a readable error, not a crash', async ({ page }) => {
  await page.goto('/tools/document-converter?from=pdf&to=docx');
  await page.locator('input[type="file"]').setInputFiles({ name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 nonsense') });
  await page.getByRole('button', { name: /Convert file/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: /could not read this PDF/i })).toBeVisible();
});

test('scanner hands off the assembled PDF through the download popup', async ({ page }) => {
  const photo = await sharp({ create: { width: 360, height: 480, channels: 3, background: 'white' } }).png().toBuffer();
  await page.goto('/tools/document-scanner');
  await page.locator('input[type=file]').setInputFiles({ name: 'page.png', mimeType: 'image/png', buffer: photo });
  await page.getByRole('button', { name: 'Scan this page' }).click();
  await page.getByRole('button', { name: 'Make 1-page PDF' }).click();
  const file = await collectDownload(page, () => page.getByRole('button', { name: 'Download scanned-document.pdf' }).click());
  expect(file.suggestedFilename()).toBe('scanned-document.pdf');
  expect((await readFile((await file.path())!)).subarray(0, 5).toString()).toBe('%PDF-');
});

test('an edited cover letter downloads before the rating appears', async ({ page }) => {
  await page.route('**/api/career/generate-application-letter', (route) => route.fulfill({
    json: { ok: true, letter: 'I would like to apply for this role.' },
  }));
  await page.goto('/tools/cover-letter-generator');
  await page.getByLabel(/Full name/).fill('Ada Okafor');
  await page.getByLabel(/Email/).fill('ada@example.com');
  await page.getByLabel(/Position/).fill('Accountant');
  await page.getByLabel(/Your relevant background/).fill('I have five years of experience preparing monthly accounts.');
  await page.getByLabel(/Paste the hiring post/).fill('We are looking for an accountant who can prepare financial statements and work with a team to reconcile accounts.');
  await page.getByRole('button', { name: 'Generate tailored application letter' }).click();
  await page.getByLabel('Letter text').fill('I am applying for the accountant position.');
  await page.getByRole('button', { name: 'Make the letter PDF' }).click();
  const file = await collectDownload(page, () => page.getByRole('button', { name: 'Download application-letter.pdf' }).click());
  expect(await file.failure()).toBeNull();
  await expect(page.getByRole('dialog', { name: 'Help us improve' })).toBeVisible();
});
