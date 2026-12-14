import { collectDownload } from './fixtures/download';
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument, PDFName, StandardFonts } from '@cantoo/pdf-lib';
import { extractPdfText } from '../lib/convert/pdf-text';

/**
 * The PDF editor end to end in a real browser: open, edit existing text,
 * fill a form, add text, sign, rearrange pages, download — then read the
 * downloaded file back to prove every change is really in it.
 */

async function sourcePdf({ password }: { password?: string } = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const one = doc.addPage([595, 842]);
  one.drawText('Original greeting line', { x: 60, y: 760, size: 16, font });
  one.drawText('Name:', { x: 60, y: 700, size: 12, font });
  const form = doc.getForm();
  form.createTextField('applicant.name').addToPage(one, { x: 120, y: 694, width: 250, height: 22 });
  form.createCheckBox('agree').addToPage(one, { x: 60, y: 650, width: 16, height: 16 });
  const two = doc.addPage([595, 842]);
  two.drawText('Second page text', { x: 60, y: 760, size: 14, font });
  if (password) doc.encrypt({ userPassword: password, ownerPassword: 'owner' });
  return Buffer.from(await doc.save());
}

async function openInEditor(page: Page, buffer: Buffer, url = '/tools/pdf-editor') {
  await page.goto(url);
  await page.locator('input[type="file"][accept*="pdf"]').setInputFiles({ name: 'Ọ̀rọ̀ form.pdf', mimeType: 'application/pdf', buffer });
}

async function waitForPagesRendered(page: Page) {
  const first = page.getByRole('region', { name: 'Page 1' });
  await expect(first.locator('canvas')).toBeVisible({ timeout: 20_000 });
  return first;
}

async function downloadEdited(page: Page) {
  const download = await collectDownload(page, () => page.getByRole('button', { name: 'Download' }).click());
  return { name: download.suggestedFilename(), data: new Uint8Array(await readFile((await download.path())!)) };
}

test('edits text, fills the form, adds text, signs, rotates a page and downloads it all', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await openInEditor(page, await sourcePdf());
  const first = await waitForPagesRendered(page);

  // 1. Edit the existing line.
  await page.getByRole('button', { name: 'Edit text', exact: true }).click();
  await first.getByRole('button', { name: 'Edit text: Original greeting line' }).click();
  const editor = first.getByRole('textbox', { name: 'Text' });
  await expect(editor).toBeFocused();
  await editor.fill('Changed greeting line');
  await editor.press('Escape');
  await expect(first.getByText('Changed greeting line')).toBeVisible();

  // 2. Fill the PDF's own form fields.
  await first.locator('[data-field="applicant.name"]').fill('Ngozi Ẹ̀kẹ́');
  await first.locator('[data-field="agree"]').check();

  // 3. Add new text by clicking on the page.
  await page.getByRole('button', { name: 'Fill', exact: true }).click();
  await first.locator('[data-page-surface]').click({ position: { x: 80, y: 330 } });
  await page.keyboard.type('Added note ₦5,000');
  await page.keyboard.press('Escape');
  await expect(first.getByText('Added note ₦5,000')).toBeVisible();

  // 4. Sign: draw on the pad and place it.
  await page.getByRole('button', { name: 'Sign', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Add your signature' });
  const pad = dialog.getByLabel('Signature drawing pad');
  const padBox = (await pad.boundingBox())!;
  await page.mouse.move(padBox.x + 30, padBox.y + padBox.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i += 1) {
    await page.mouse.move(padBox.x + 30 + i * 20, padBox.y + padBox.height / 2 + (i % 2 ? -25 : 25));
  }
  await page.mouse.up();
  await dialog.getByRole('button', { name: 'Place signature' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Signature added/)).toBeVisible();

  // 5. Rotate page 2.
  await page.getByRole('button', { name: 'Rotate page 2 right' }).click();

  // 6. Undo then redo the rotation leaves it rotated.
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Redo' }).click();

  const { name, data } = await downloadEdited(page);
  expect(name).toBe('Ọ̀rọ̀ form-edited.pdf');

  const text = (await extractPdfText(data.slice())).map((p) => p.runs.map((r) => r.text).join(' '));
  expect(text[0]).toContain('Changed greeting line');
  // The old wording is taken out of the page, not just hidden under the edit.
  expect(text[0]).not.toContain('Original greeting line');
  expect(text[0]).toContain('Added note ₦5,000');
  expect(text[1]).toContain('Second page text');

  const saved = await PDFDocument.load(data);
  expect(saved.getPage(1).getRotation().angle).toBe(90);
  expect(saved.getForm().getTextField('applicant.name').getText()).toBe('Ngozi Ẹ̀kẹ́');
  expect(saved.getForm().getCheckBox('agree').isChecked()).toBe(true);
  const xobjects = saved.getPage(0).node.Resources()?.lookup(PDFName.of('XObject'));
  expect(xobjects?.toString()).toMatch(/Image|\d+ 0 R/);

  expect(errors).toEqual([]);
});

test('double-clicking text puts a cursor where you clicked, and the correction replaces the original', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await openInEditor(page, await sourcePdf());
  const first = await waitForPagesRendered(page);

  // Find the line on screen through the Edit-text outline, then go back to Select.
  await page.getByRole('button', { name: 'Edit text', exact: true }).click();
  const outline = (await first.getByRole('button', { name: 'Edit text: Original greeting line' }).boundingBox())!;
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await expect(first.locator('[data-run]')).toHaveCount(0);

  // Double-click just after "Original" (8 of 22 characters across).
  await page.mouse.dblclick(outline.x + outline.width * (8.3 / 22), outline.y + outline.height / 2);
  const editor = first.getByRole('textbox', { name: 'Text', exact: true });
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue('Original greeting line');
  const caret = await editor.evaluate((el: HTMLTextAreaElement) => el.selectionStart);
  expect(caret).toBeGreaterThanOrEqual(7);
  expect(caret).toBeLessThanOrEqual(9);

  await editor.press('Home');
  await editor.press('Shift+End');
  await page.keyboard.type('Corrected greeting line');
  await editor.press('Escape');

  // Double-clicking an empty spot starts new text there.
  await page.mouse.dblclick(outline.x + 20, outline.y + 300);
  await expect(first.getByRole('textbox', { name: 'Text', exact: true })).toBeFocused();
  await page.keyboard.type('Typed in a gap');
  await page.keyboard.press('Escape');

  const { data } = await downloadEdited(page);
  const [text] = (await extractPdfText(data.slice())).map((p) => p.runs.map((r) => r.text).join(' '));
  expect(text).toContain('Corrected greeting line');
  expect(text).toContain('Typed in a gap');
  expect(text).not.toContain('Original greeting line');
  expect(errors).toEqual([]);
});

test('reorders, duplicates, inserts and deletes pages', async ({ page }) => {
  await openInEditor(page, await sourcePdf());
  await waitForPagesRendered(page);
  await page.getByRole('button', { name: 'Move page 2 up' }).click();
  await page.getByRole('button', { name: 'Duplicate page 1' }).click();
  await page.getByRole('button', { name: 'Insert blank page after page 3' }).click();
  await expect(page.getByRole('region', { name: /^Page \d$/ })).toHaveCount(4);
  await page.getByRole('button', { name: 'Delete page 3' }).click();
  await expect(page.getByRole('region', { name: /^Page \d$/ })).toHaveCount(3);

  const { data } = await downloadEdited(page);
  const pages = await extractPdfText(data.slice());
  expect(pages).toHaveLength(3);
  const texts = pages.map((p) => p.runs.map((r) => r.text).join(' '));
  expect(texts[0]).toContain('Second page text');
  expect(texts[1]).toContain('Second page text');
  expect(texts[2]).toBe('');
});

test('draws, highlights and whites out, with keyboard delete and undo', async ({ page }) => {
  await openInEditor(page, await sourcePdf());
  const first = await waitForPagesRendered(page);
  const surface = first.locator('[data-page-surface]');
  const box = (await surface.boundingBox())!;

  await page.getByRole('button', { name: 'White-out', exact: true }).click();
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 90, { steps: 5 });
  await page.mouse.up();
  await expect(first.locator('[data-object]')).toHaveCount(1);

  await page.getByRole('button', { name: 'Draw', exact: true }).click();
  await page.mouse.move(box.x + 100, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(box.x + 250, box.y + 340, { steps: 8 });
  await page.mouse.up();
  await expect(first.locator('[data-object]')).toHaveCount(2);

  // Select the white-out and delete it from the keyboard, then undo.
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.mouse.click(box.x + 120, box.y + 60);
  await expect(page.getByText('White-out', { exact: true }).last()).toBeVisible();
  await page.keyboard.press('Delete');
  await expect(first.locator('[data-object]')).toHaveCount(1);
  await page.keyboard.press('Control+z');
  await expect(first.locator('[data-object]')).toHaveCount(2);
});

test('opens a password-protected PDF after the right password', async ({ page }) => {
  await openInEditor(page, await sourcePdf({ password: 'secret123' }));
  const dialog = page.getByRole('dialog', { name: 'This PDF is password-protected' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Password').fill('nope');
  await dialog.getByRole('button', { name: 'Open PDF' }).click();
  await expect(dialog.getByRole('alert')).toContainText('didn’t work');
  await dialog.getByLabel('Password').fill('secret123');
  await dialog.getByRole('button', { name: 'Open PDF' }).click();
  await waitForPagesRendered(page);

  await page.getByRole('button', { name: 'Fill', exact: true }).click();
  await page.getByRole('region', { name: 'Page 1' }).locator('[data-page-surface]').click({ position: { x: 100, y: 300 } });
  await page.keyboard.type('Unlocked edit');
  await page.keyboard.press('Escape');
  const { data } = await downloadEdited(page);
  const text = (await extractPdfText(data.slice()))[0].runs.map((r) => r.text).join(' ');
  expect(text).toContain('Unlocked edit');
});

test('?tool=sign opens the signature pad as soon as a PDF is open', async ({ page }) => {
  await openInEditor(page, await sourcePdf(), '/tools/pdf-editor?tool=sign');
  await expect(page.getByRole('dialog', { name: 'Add your signature' })).toBeVisible({ timeout: 20_000 });
});

test('rejects files that are not PDFs with a clear message', async ({ page }) => {
  await page.goto('/tools/pdf-editor');
  await page.locator('input[type="file"][accept*="pdf"]').setInputFiles({ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('hello, not a pdf') });
  await expect(page.getByRole('alert').filter({ hasText: 'doesn’t look like a PDF' })).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('opens, fits the page to the screen and can add text', async ({ page }) => {
    await openInEditor(page, await sourcePdf());
    const first = await waitForPagesRendered(page);
    const width = (await first.boundingBox())!.width;
    expect(width).toBeLessThanOrEqual(390);
    expect(width).toBeGreaterThan(250);
    await page.getByRole('button', { name: 'Fill', exact: true }).click();
    const box = (await first.locator('[data-page-surface]').boundingBox())!;
    await page.touchscreen.tap(box.x + 60, box.y + 200);
    await page.keyboard.type('From my phone');
    await page.keyboard.press('Escape');
    await expect(first.getByText('From my phone')).toBeVisible();
  });
});

test('asks before leaving through a site link with unsaved edits', async ({ page }) => {
  await openInEditor(page, await sourcePdf());
  const first = await waitForPagesRendered(page);
  await page.getByRole('button', { name: 'Fill', exact: true }).click();
  await first.locator('[data-page-surface]').click({ position: { x: 100, y: 300 } });
  await page.keyboard.type('Unsaved');
  await page.keyboard.press('Escape');

  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('complementary', { name: 'Tool sections' }).getByRole('link', { name: 'Remote jobs' }).click();
  await expect(page).toHaveURL(/\/tools\/pdf-editor/);
  await expect(first.getByText('Unsaved')).toBeVisible();

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('complementary', { name: 'Tool sections' }).getByRole('link', { name: 'Remote jobs' }).click();
  await expect(page).toHaveURL(/\/jobs\/remote$/);
});

test('closing the ready popup keeps edits unsaved and never asks for a review', async ({ page }) => {
  await openInEditor(page, await sourcePdf());
  await waitForPagesRendered(page);
  await page.getByRole('button', { name: 'Rotate page 1 right' }).click();
  const prepare = page.getByRole('button', { name: 'Download', exact: true });
  await prepare.click();
  await expect(page.getByRole('dialog', { name: 'Getting your document ready' })).toBeVisible();
  const ready = page.getByRole('dialog', { name: 'Your document is ready' });
  await ready.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog', { name: 'Help us improve' })).toBeHidden();

  const leave = page.waitForEvent('dialog');
  const navigation = page.getByRole('complementary', { name: 'Tool sections' }).getByRole('link', { name: 'Remote jobs' }).click();
  await (await leave).dismiss();
  await navigation;
  const saved = await collectDownload(page, () => prepare.click());
  expect(await saved.failure()).toBeNull();
  await expect(page.getByRole('dialog', { name: 'Help us improve' })).toBeVisible();
});
