import { collectDownload } from './fixtures/download';
import { readFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import { expect, test } from '@playwright/test';

/**
 * Roast My CV → "Improve my CV": the review runs on the rule-based scorer
 * (no AI key in tests); the AI rewrite is stubbed; the real export makes the
 * PDF and Word files before the download buttons appear.
 */

async function cvPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([595, 842]);
  const lines = [
    'Chiamaka Obi',
    'chiamaka.obi@example.com | Lagos, Nigeria',
    'PROFILE',
    'Analyst who likes data and works hard on many reports for the team.',
    'EXPERIENCE',
    'Data Analyst | Paystack',
    'Jan 2022 to Present',
    '- Made dashboards for the finance team that were used a lot.',
    '- Did reports every week for finance and risk.',
    'SKILLS',
    'SQL, Python, Excel',
  ];
  lines.forEach((line, i) => page.drawText(line, { x: 50, y: 780 - i * 22, size: 12, font }));
  return Buffer.from(await doc.save());
}

const IMPROVED = `Chiamaka Obi
Data Analyst | SQL, Python, Excel
chiamaka.obi@example.com
Lagos, Nigeria

## Profile
Data analyst building reporting and dashboards for fintech finance and risk teams.

## Experience
**Data Analyst | Paystack**
Jan 2022 to Present
- Built finance dashboards used daily by the finance team.
- Delivered weekly finance and risk reports with SQL and Python.

## Skills
- Tools: SQL, Python, Excel`;

test('improves a reviewed CV, showing each stage, then offers the finished PDF and Word', async ({ page }) => {
  // Two downloads, each with the deliberate 3-5 s "getting it ready" loader, plus the staged rewrite.
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    const now = new Date().toISOString();
    localStorage.setItem('eazitool_reviews_seen', JSON.stringify({ 'roast-cv': now }));
  });
  let sent: Record<string, unknown> | null = null;
  await page.route('**/api/roast-cv/improve', async (route) => {
    sent = route.request().postDataJSON();
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.fulfill({
      json: {
        markdown: IMPROVED,
        changes: ['Rewrote 2 bullet points to lead with results', 'Added a Profile for data roles'],
        keywordsAdded: ['SQL', 'Python'],
        keywordsSkipped: ['Tableau'],
        scoreBefore: 61,
        scoreAfter: 88,
      },
    });
  });

  await page.goto('/tools/roast-cv');
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'cv.pdf', mimeType: 'application/pdf', buffer: await cvPdf() });
  await page.getByLabel('Target role (optional)').fill('Data Analyst');
  await page.getByRole('button', { name: 'Roast my CV' }).click();

  await page.getByRole('link', { name: 'Fix it for me' }).click();
  await page.getByRole('radio', { name: /Modern/ }).click();
  await page.getByRole('button', { name: 'Improve my CV' }).click();

  // The stages appear one after another before anything can be downloaded.
  await expect(page.getByText('Reading your CV and the review…')).toBeVisible();
  await expect(page.getByText('Rewriting weak bullet points…')).toBeVisible();
  await expect(page.getByText('Finishing up…')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('Preparing your documents…')).toBeVisible();
  await expect(page.getByText('Getting it ready…')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Download PDF' })).toHaveCount(0);

  await expect(page.getByText('Your improved CV is ready.')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('88', { exact: true })).toBeVisible();
  await expect(page.getByText('Rewrote 2 bullet points to lead with results')).toBeVisible();
  await expect(page.getByText(/Left out because your CV doesn’t show them yet: Tableau/)).toBeVisible();

  expect(sent!.targetRole).toBe('Data Analyst');
  expect(String(sent!.text)).toContain('Made dashboards for the finance team');
  expect(Array.isArray(sent!.issues)).toBe(true);

  const pdfDownload = collectDownload(page, () => page.getByRole('button', { name: 'Download PDF' }).click());
  const pdfFile = await pdfDownload;
  expect(pdfFile.suggestedFilename()).toBe('Chiamaka Obi CV.pdf');
  const pdf = await PDFDocument.load(await readFile((await pdfFile.path())!));
  expect(pdf.getPageCount()).toBeGreaterThanOrEqual(1);

  const wordDownload = collectDownload(page, () => page.getByRole('button', { name: 'Download Word' }).click());
  expect((await wordDownload).suggestedFilename()).toBe('Chiamaka Obi CV.docx');

  await page.getByRole('button', { name: 'Edit in Doc Editor' }).click();
  await expect(page).toHaveURL(/\/tools\/doc-editor$/);
  await expect(page.locator('[data-doc-editor]').getByText('Built finance dashboards').first()).toBeVisible({ timeout: 20_000 });
});
