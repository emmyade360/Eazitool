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
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Convert file/ }).click();
  const download = await downloadPromise;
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
  await expect(page.getByText('Your converted document is downloading.')).toBeVisible();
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
