import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { expect, test, type Page } from '@playwright/test';
import { extractPdfText } from '../lib/convert/pdf-text';
import { collectDownload } from './fixtures/download';

/**
 * The two CV flows end to end: the CV Builder (no AI: what you type, in the
 * design you pick, downloaded after the loader) and CV Tailor (the AI step
 * stubbed: the CV rewritten for an advert, downloaded in a chosen design).
 */

test.beforeEach(async ({ page }) => {
  // The rating prompt appears after downloads; these tests download and carry on.
  await page.addInitScript(() => {
    const now = new Date().toISOString();
    localStorage.setItem('eazitool_reviews_seen', JSON.stringify({ 'cv-builder': now, 'cv-tailor': now }));
  });
});

async function pdfText(path: string) {
  return (await extractPdfText(new Uint8Array(await readFile(path)))).flatMap((p) => p.runs.map((r) => r.text)).join(' ');
}

async function fillDetails(page: Page) {
  await page.getByLabel('Full Name *').fill('Ngozi Okafor');
  await page.getByLabel('Email *').fill('ngozi@example.com');
  await page.getByLabel('Phone').fill('0803 123 4567');
  await page.getByLabel('Address / Location').fill('Ikeja, Lagos');
  await page.getByRole('textbox', { name: 'Professional Summary' }).fill('Customer service officer with 4 years in fast-moving consumer goods.');
  await page.getByLabel('Job Title').first().fill('Customer Service Officer');
  await page.getByLabel('Company').first().fill('Kobo Foods Ltd');
  await page.getByLabel('Duration').first().fill('2021 - Present');
  await page.getByLabel('Achievements and Responsibilities').first().fill('Answered 60+ customer calls a day\nCut complaint backlog by half');
  await page.getByLabel('Institution').first().fill('University of Lagos');
  await page.getByLabel('Degree').first().fill('BSc Business Administration');
  await page.getByLabel('Year').first().fill('2019');
  await page.getByLabel('Skills (comma-separated)').fill('Excel, Customer care, WhatsApp Business');
}

test('CV Builder: details in, choose from 100 designs, loader, then download PDF and Word with exactly what was typed', async ({ page }) => {
  // No AI is involved anywhere in the builder.
  let aiCalls = 0;
  await page.route('**/api/cv/generate**', (route) => {
    aiCalls++;
    return route.abort();
  });

  await page.goto('/tools/cv-builder');
  await fillDetails(page);
  await page.getByRole('button', { name: 'Choose a design' }).click();

  await expect(page.getByRole('heading', { name: 'Choose your CV design' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Use the .+ design$/ })).toHaveCount(12);
  // Each design shows the person's own CV, drawn from the real PDF.
  await expect(page.getByRole('img', { name: 'Your CV in the Minimal Grid design' }).locator('canvas')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Corporate', exact: true }).click();
  await expect(page.getByText('10 corporate designs')).toBeVisible();
  await page.getByRole('button', { name: /^Use the .+ design$/ }).first().click();

  // The full preview is the downloadable PDF itself.
  await expect(page.getByText(/exactly as it will download/)).toBeVisible();
  await expect(page.getByRole('img', { name: /^Your CV in the .+ design$/ }).locator('canvas').first()).toBeVisible({ timeout: 20_000 });

  const pdf = await collectDownload(page, async () => {
    await page.getByRole('button', { name: 'Download PDF' }).click();
    await expect(page.getByRole('dialog', { name: 'Getting your document ready' })).toBeVisible();
  });
  expect(pdf.suggestedFilename()).toMatch(/^Ngozi Okafor CV .+\.pdf$/);
  const text = await pdfText((await pdf.path())!);
  for (const expected of ['Ngozi Okafor', 'Customer Service Officer', 'Kobo Foods Ltd', 'Answered 60+ customer calls a day', 'University of Lagos', 'WhatsApp Business']) {
    expect(text).toContain(expected);
  }

  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.getByRole('radio', { name: 'DOCX' }).click();
  const docx = await collectDownload(page, () => page.getByRole('button', { name: 'Download DOCX' }).click());
  const xml = await (await JSZip.loadAsync(await readFile((await docx.path())!))).file('word/document.xml')!.async('string');
  expect(xml.replace(/<[^>]+>/g, '')).toContain('Cut complaint backlog by half');
  expect(aiCalls).toBe(0);
});

test('CV Tailor: the CV is rewritten for the advert, with the match shown, and downloads in the chosen design', async ({ page }) => {
  const cv =
    'Ngozi Okafor\nngozi@example.com | Lagos\nPROFILE\nCustomer service officer.\nEXPERIENCE\nCustomer Service Officer | Kobo Foods\n- Answered calls and WhatsApp messages.\n- Logged complaints in Excel.\nSKILLS\nExcel, customer care';
  const advert =
    'We are hiring a Customer Experience Associate in Ikeja. Requirements: customer service, Zendesk, CRM, Excel, complaint resolution and excellent communication skills.';
  let sent: Record<string, unknown> = {};
  await page.route('**/api/cv/tailor', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({
      json: {
        markdown:
          'Ngozi Okafor\nCustomer Experience Associate\nngozi@example.com\nLagos\n## Profile\nCustomer service professional skilled in complaint resolution and clear communication.\n## Experience\n**Customer Service Officer | Kobo Foods**\n2021 - Present\n- Resolved customer complaints across calls and WhatsApp.\n- Tracked complaint resolution in Excel.\n## Skills\n- Excel, customer service, communication skills',
        changes: ['Led the profile with customer experience', 'Used the advert’s wording for complaint resolution'],
        keywordsAdded: ['complaint resolution', 'communication skills'],
        keywordsSkipped: ['Zendesk', 'CRM'],
        matchBefore: 30,
        matchAfter: 70,
        matched: ['customer service', 'excel', 'complaint resolution'],
        stillMissing: ['zendesk', 'crm'],
      },
    });
  });

  await page.goto('/tools/cv-tailor');
  await page.locator('#cv-text').fill(cv);
  await page.locator('#advert-text').fill(advert);
  await page.getByLabel(/Job title/).fill('Customer Experience Associate');
  await page.getByRole('button', { name: 'Tailor my CV to this job' }).click();

  await expect(page.getByLabel('Keyword match went from 30% to 70%')).toBeVisible({ timeout: 20_000 });
  expect(sent).toMatchObject({ cvText: cv, advert, jobTitle: 'Customer Experience Associate' });
  await expect(page.getByText('complaint resolution', { exact: true })).toBeVisible();
  await expect(page.getByText(/Left out honestly:.*Zendesk, CRM/)).toBeVisible();

  await page.getByRole('radio', { name: /Executive Slate/ }).click();
  await expect(page.getByText(/Your tailored CV · Executive Slate/)).toBeVisible();
  await expect(page.getByRole('img', { name: 'Your tailored CV in Executive Slate' }).last().locator('canvas')).toBeVisible({ timeout: 20_000 });

  const pdf = await collectDownload(page, () => page.getByRole('button', { name: 'Download PDF' }).click());
  expect(pdf.suggestedFilename()).toMatch(/Ngozi Okafor CV Customer Experience Associate\.pdf$/);
  const text = await pdfText((await pdf.path())!);
  expect(text).toContain('Resolved customer complaints across calls and WhatsApp.');
  expect(text).toContain('Customer Experience Associate');
});
