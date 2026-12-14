import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { extractPdfText } from '../lib/convert/pdf-text';
import { collectDownload } from './fixtures/download';

test('downloads a multipage professional design as a PDF before requesting feedback', async ({ page }) => {
  const rows = Array.from({ length: 65 }, (_, i) => `<p>Experience ${i + 1} in Abuja</p>`).join('');
  await page.route('**/api/font?**', (route) => route.fulfill({ status: 503, body: '' }));
  await page.route('**/api/cv/generate', (route) => route.fulfill({ json: { variants: [{ title: 'Executive', content: 'Ngozi Okafor' }] } }));
  await page.route('**/api/cv/generate-template', (route) => route.fulfill({
    json: { htmlTemplate: `<!doctype html><html><body><h1>Ngozi Okafor</h1>${rows}</body></html>` },
  }));
  await page.goto('/tools/cv-builder');
  await page.getByPlaceholder('Emmanuel Adejoh').fill('Ngozi Okafor');
  await page.getByPlaceholder('you@email.com').fill('ngozi@example.com');
  await page.getByRole('button', { name: 'Generate CV' }).click();
  await page.getByRole('radio', { name: /Professional/i }).click();
  await page.getByRole('button', { name: 'Generate and preview' }).first().click();
  const file = await collectDownload(page, () => page.getByRole('button', { name: 'Download PDF' }).click());
  expect(file.suggestedFilename()).toBe('Ngozi Okafor_harvard.pdf');
  const pages = await extractPdfText(new Uint8Array(await readFile((await file.path())!)));
  expect(pages.length).toBeGreaterThan(1);
  const text = pages.flatMap((p) => p.runs.map((r) => r.text)).join(' ');
  expect(text).toContain('Ngozi Okafor');
  expect(text.match(/Experience \d+ in Abuja/g)).toHaveLength(65);
});
