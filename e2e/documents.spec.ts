import { collectDownload } from './fixtures/download';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import JSZip from 'jszip';
import { AlignmentType, Document, Header, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { PDFDocument } from '@cantoo/pdf-lib';
import { expect, test, type Page } from '@playwright/test';

/**
 * The PDF & Documents section: one merged section, the Doc Editor, Audio to
 * Document (speech routes stubbed: no AI key in tests) and Unlock PDF.
 */

// Rating prompts appear after downloads; these tests download and carry on.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const now = new Date().toISOString();
    localStorage.setItem('eazitool_reviews_seen', JSON.stringify({ 'doc-editor': now, 'audio-to-document': now, 'pdf-unlock': now, 'document-converter-docx': now, 'document-converter': now }));
  });
});

async function downloaded(page: Page, click: () => Promise<void>) {
  const download = await collectDownload(page, click);
  return { name: download.suggestedFilename(), data: new Uint8Array(await readFile((await download.path())!)) };
}

async function docxText(data: Uint8Array, part = 'word/document.xml') {
  const zip = await JSZip.loadAsync(data);
  return (await zip.file(part)!.async('string')).replace(/<[^>]+>/g, '');
}

test.describe('PDF & Documents section', () => {
  test('is one section holding the PDF and document tools, and the old hub redirects', async ({ page }) => {
    await page.goto('/');
    await page.locator('button[data-category="pdf"]').click();
    const flyout = page.getByRole('dialog', { name: 'PDF & Documents' });
    for (const name of ['PDF Editor', 'Doc Editor', 'Document Converter', 'Document Scanner', 'Audio to Document', 'Merge', 'Split', 'Compress', 'Unlock PDF']) {
      await expect(flyout.getByRole('link', { name: new RegExp(name) }).first()).toBeVisible();
    }
    await expect(page.locator('button[data-category="documents"]')).toHaveCount(0);
    await page.keyboard.press('Escape');

    await page.goto('/document-tools');
    await expect(page).toHaveURL(/\/pdf-tools$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Free PDF & document tools' })).toBeVisible();
  });
});

test.describe('Doc Editor', () => {
  async function letter() {
    const doc = new Document({
      sections: [
        {
          headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun('ACME LTD — CONFIDENTIAL')] })] }) },
          children: [
            new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Offer of Employment')] }),
            new Paragraph('Your monthly salary will be paid on the 25th.'),
            new Paragraph('Human Resources'),
          ],
        },
      ],
    });
    return Buffer.from(await Packer.toBuffer(doc));
  }

  test('opens a Word document beside the sidebar, takes typing and downloads a .docx that keeps the rest', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('/tools/doc-editor');
    await page.locator('input[type="file"]').setInputFiles({ name: 'Offer letter.docx', mimeType: '', buffer: await letter() });
    const editor = page.locator('[data-doc-editor]');
    await expect(editor.getByText('paid on the 25th').first()).toBeVisible({ timeout: 20_000 });
    // The sidebar stays; the document fills the main area.
    await expect(page.getByRole('complementary', { name: 'Tool sections' })).toBeVisible();

    await editor.getByText('paid on the 25th').first().click();
    await page.keyboard.press('End');
    await page.keyboard.type(' Allowances are quarterly.');
    await expect(page.getByText('Not downloaded')).toBeVisible();

    const { name, data } = await downloaded(page, () => page.getByRole('button', { name: 'Download Word' }).click());
    expect(name).toBe('Offer letter.docx');
    const body = await docxText(data);
    expect(body).toContain('paid on the 25th. Allowances are quarterly.');
    expect(body).toContain('Offer of Employment');
    expect(body).toContain('Human Resources');
    expect(await docxText(data, 'word/header1.xml')).toContain('ACME LTD — CONFIDENTIAL');
    expect(errors).toEqual([]);
  });

  test('downloads the document as a real PDF with selectable text laid out like the page', async ({ page }) => {
    await page.goto('/tools/doc-editor');
    await page.locator('input[type="file"]').setInputFiles({ name: 'Offer letter.docx', mimeType: '', buffer: await letter() });
    await expect(page.locator('[data-doc-editor]').getByText('paid on the 25th').first()).toBeVisible({ timeout: 20_000 });

    const { name, data } = await downloaded(page, () => page.getByRole('button', { name: 'Download PDF' }).click());
    expect(name).toBe('Offer letter.pdf');
    const pdf = await PDFDocument.load(data);
    expect(pdf.getPageCount()).toBe(1);
    const { width, height } = pdf.getPage(0).getSize();
    expect(Math.round(width)).toBeGreaterThan(590);
    expect(Math.round(height)).toBeGreaterThan(790);

    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const doc = await pdfjs.getDocument({ data: data.slice(), verbosity: 0 }).promise;
    const items = (await (await doc.getPage(1)).getTextContent()).items as Array<{ str: string; transform: number[] }>;
    const text = items.map((i) => i.str).join(' ');
    expect(text).toContain('Offer');
    expect(text).toContain('Employment');
    expect(text).toContain('ACME');
    // The heading sits above the body text, as on the page.
    const y = (word: string) => items.find((i) => i.str.includes(word))!.transform[5];
    expect(y('Offer')).toBeGreaterThan(y('Human'));
  });

  test('starts a blank document', async ({ page }) => {
    await page.goto('/tools/doc-editor');
    await page.getByRole('button', { name: 'Start a blank document' }).click();
    await expect(page.locator('[data-doc-editor] .ep-root').first()).toBeVisible({ timeout: 20_000 });
    const sheet = (await page.locator('[data-doc-editor] .layout-page').first().boundingBox())!;
    await page.mouse.click(sheet.x + 150, sheet.y + 120);
    await page.keyboard.type('Minutes of the PTA meeting');
    const { data } = await downloaded(page, () => page.getByRole('button', { name: 'Download Word' }).click());
    expect(await docxText(data)).toContain('Minutes of the PTA meeting');
  });

  test('explains what to do with a PDF or an old .doc file', async ({ page }) => {
    await page.goto('/tools/doc-editor');
    const input = page.locator('input[type="file"]');
    await input.setInputFiles({ name: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\n%…') });
    await expect(page.getByRole('alert').filter({ hasText: 'That’s a PDF' })).toBeVisible();
    await input.setInputFiles({ name: 'old.doc', mimeType: 'application/msword', buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]) });
    await expect(page.getByRole('alert').filter({ hasText: 'save it as .docx' })).toBeVisible();
  });
});

test('Document Converter hands a PDF it turned into Word straight to the Doc Editor', async ({ page }) => {
  const pdf = await PDFDocument.create();
  const sheet = pdf.addPage([595, 842]);
  const font = await pdf.embedFont('Helvetica');
  sheet.drawText('Tenancy agreement for Flat 3', { x: 60, y: 760, size: 16, font });
  sheet.drawText('The rent is payable yearly in advance.', { x: 60, y: 720, size: 12, font });
  await page.goto('/tools/document-converter');
  await page.locator('input[type="file"]').setInputFiles({ name: 'tenancy.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) });
  const { name } = await downloaded(page, () => page.getByRole('button', { name: 'Convert file to Word' }).click());
  expect(name).toBe('tenancy.docx');
  await page.getByRole('button', { name: 'Correct it in the Doc Editor' }).click();
  await expect(page).toHaveURL(/\/tools\/doc-editor$/);
  await expect(page.locator('[data-doc-editor]').getByText('payable yearly in advance').first()).toBeVisible({ timeout: 20_000 });
});

test.describe('Audio to Document', () => {
  /** Six seconds of a tone as 16 kHz mono WAV. */
  function tone(seconds = 6) {
    const rate = 16_000;
    const samples = rate * seconds;
    const buffer = Buffer.alloc(44 + samples * 2);
    buffer.write('RIFF', 0);
    buffer.writeUInt32LE(36 + samples * 2, 4);
    buffer.write('WAVEfmt ', 8);
    buffer.writeUInt32LE(16, 16);
    buffer.writeUInt16LE(1, 20);
    buffer.writeUInt16LE(1, 22);
    buffer.writeUInt32LE(rate, 24);
    buffer.writeUInt32LE(rate * 2, 28);
    buffer.writeUInt16LE(2, 32);
    buffer.writeUInt16LE(16, 34);
    buffer.write('data', 36);
    buffer.writeUInt32LE(samples * 2, 40);
    for (let i = 0; i < samples; i++) buffer.writeInt16LE(Math.round(8000 * Math.sin((2 * Math.PI * 220 * i) / rate)), 44 + i * 2);
    return buffer;
  }

  test('types a recording, writes minutes, makes another format without re-typing, and opens it in the Doc Editor', async ({ page }) => {
    const pieces: string[] = [];
    await page.route('**/api/audio/transcribe', async (route) => {
      pieces.push(/Content-Type: (audio\/[a-z]+)/.exec(route.request().postDataBuffer()!.toString('latin1'))?.[1] ?? '');
      await route.fulfill({ json: { text: 'Good morning. We agreed that Tunde will fix the gate by Friday.' } });
    });
    const formats: string[] = [];
    await page.route('**/api/audio/document', async (route) => {
      const body = route.request().postDataJSON();
      formats.push(body.format);
      expect(body.text).toContain('Tunde will fix the gate');
      await route.fulfill({
        json: { markdown: `# Estate meeting\n\n## Decisions\n1. Fix the gate\n\n| Action | Responsible | Due |\n|---|---|---|\n| Fix the gate | Tunde | Friday |\n\nFormat: ${body.format}` },
      });
    });

    await page.goto('/tools/audio-to-document');
    await page.locator('input[type="file"]').setInputFiles({ name: 'meeting.wav', mimeType: 'audio/wav', buffer: tone() });
    await page.getByRole('radio', { name: /Meeting minutes/ }).click();
    await page.getByRole('button', { name: 'Make my document' }).click();
    await expect(page.getByRole('heading', { name: 'Estate meeting' })).toBeVisible({ timeout: 30_000 });
    // Cut and encoded on the device as small Opus (or WAV where Opus can't be encoded).
    expect(pieces).toHaveLength(1);
    expect(['audio/ogg', 'audio/wav']).toContain(pieces[0]);
    expect(formats).toEqual(['minutes']);
    await expect(page.getByRole('cell', { name: 'Tunde' })).toBeVisible();

    await page.getByRole('tab', { name: 'Transcript' }).click();
    await expect(page.getByText('Tunde will fix the gate').first()).toBeVisible();
    await page.getByRole('tab', { name: 'Meeting minutes' }).click();

    const { name, data } = await downloaded(page, () => page.getByRole('button', { name: 'Download Word' }).click());
    expect(name).toBe('Estate meeting.docx');
    expect(await docxText(data)).toContain('Fix the gate');

    // PDF straight from the tool, no trip through the Doc Editor.
    const pdf = await downloaded(page, () => page.getByRole('button', { name: 'Download PDF' }).click());
    expect(pdf.name).toBe('Estate meeting.pdf');
    const doc = await PDFDocument.load(pdf.data);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toBe('Estate meeting');

    await page.getByRole('radio', { name: 'Summary' }).click();
    await expect(page.getByText('Format: summary')).toBeVisible();
    expect(pieces).toHaveLength(1);

    await page.getByRole('button', { name: 'Edit in Doc Editor' }).click();
    await expect(page).toHaveURL(/\/tools\/doc-editor$/);
    await expect(page.locator('[data-doc-editor]').getByText('Fix the gate').first()).toBeVisible({ timeout: 20_000 });
  });

  test('retries a piece when the speech service is busy', async ({ page }) => {
    let calls = 0;
    await page.route('**/api/audio/transcribe', async (route) => {
      calls++;
      if (calls === 1) {
        await route.fulfill({ status: 503, headers: { 'Retry-After': '2' }, json: { error: 'busy', busy: true } });
        return;
      }
      await route.fulfill({ json: { text: 'Hello class, today is about photosynthesis.' } });
    });
    await page.goto('/tools/audio-to-document');
    await page.locator('input[type="file"]').setInputFiles({ name: 'lecture.wav', mimeType: 'audio/wav', buffer: tone(3) });
    await page.getByRole('radio', { name: /Transcript only/ }).click();
    await page.getByRole('button', { name: 'Make my document' }).click();
    await expect(page.getByText(/busy — trying again/)).toBeVisible();
    await expect(page.getByText('today is about photosynthesis')).toBeVisible({ timeout: 15_000 });
    expect(calls).toBe(2);
  });

  test('says clearly when a file has no readable audio', async ({ page }) => {
    await page.goto('/tools/audio-to-document');
    await page.locator('input[type="file"]').setInputFiles({ name: 'broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('not really audio') });
    await page.getByRole('button', { name: 'Make my document' }).click();
    await expect(page.getByRole('alert').filter({ hasText: /couldn’t be read|No sound/ })).toBeVisible({ timeout: 15_000 });
  });
});

test.describe('Unlock PDF', () => {
  const fixture = (name: string) => readFile(join(process.cwd(), 'test/fixtures/encrypted', name));

  test('asks for the password, refuses a wrong one, and downloads a copy that opens without it', async ({ page }) => {
    await page.goto('/tools/pdf-unlock');
    await page.locator('input[type="file"]').setInputFiles({ name: 'GTB statement.pdf', mimeType: 'application/pdf', buffer: await fixture('aes-256.pdf') });
    const password = page.getByLabel('Password', { exact: true });
    await expect(password).toBeFocused();
    await password.fill('wrong');
    await page.getByRole('button', { name: 'Unlock' }).click();
    await expect(page.getByText('That password isn’t correct')).toBeVisible();
    await expect(page.getByText(/Banks often use your date of birth/)).toBeVisible();

    await password.fill('ade1990');
    await page.getByRole('button', { name: 'Unlock' }).click();
    await expect(page.getByText('Password removed')).toBeVisible();
    const { name, data } = await downloaded(page, () => page.getByRole('button', { name: /^Download/ }).click());
    expect(name).toBe('GTB statement-unlocked.pdf');
    const pdf = await PDFDocument.load(data);
    expect(pdf.isEncrypted).toBe(false);
    expect(pdf.getPageCount()).toBe(2);
  });

  test('tells the user when a PDF has no password, and removes restrictions without one', async ({ page }) => {
    await page.goto('/tools/pdf-unlock');
    const input = page.locator('input[type="file"]');
    await input.setInputFiles({ name: 'plain.pdf', mimeType: 'application/pdf', buffer: await fixture('plain.pdf') });
    await expect(page.getByText('This PDF has no password.')).toBeVisible();

    await input.setInputFiles({ name: 'locked-print.pdf', mimeType: 'application/pdf', buffer: await fixture('restrict-256.pdf') });
    await page.getByRole('button', { name: 'Remove restrictions' }).click();
    await expect(page.getByText('Password removed')).toBeVisible();
  });
});
