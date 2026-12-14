import { expect, test } from '@playwright/test';

/** Site chrome: sidebar sections, tool launchers, search, mobile tabs, redirects. */

test.describe('desktop sidebar', () => {
  test('lists exactly the three sections, without the retired ones', async ({ page }) => {
    await page.goto('/');
    const sidebar = page.getByRole('complementary', { name: 'Tool sections' });
    const sections = sidebar.locator('button[data-category]');
    await expect(sections).toHaveText([/PDF & Documents/, /Image Tools/, /CV Tools/]);
    for (const gone of ['Career & Student Tools', 'Legal & Official Documents', 'Business Documents', 'Guided Packs', 'Job Safety']) {
      await expect(page.getByText(gone)).toHaveCount(0);
    }
  });

  test('clicking a section pops out its tool icons, and Escape closes it', async ({ page }) => {
    await page.goto('/');
    const trigger = page.locator('button[data-category="pdf"]');
    await trigger.click();
    const flyout = page.getByRole('dialog', { name: 'PDF & Documents' });
    await expect(flyout).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    for (const name of ['PDF Editor', 'Merge PDF', 'Compress PDF', 'Document Converter']) {
      await expect(flyout.getByRole('link', { name: new RegExp(name, 'i') }).first()).toBeVisible();
    }
    // Sign and fill live inside the PDF editor, not as separate tiles.
    await expect(flyout.getByRole('link', { name: /Sign PDF|Fill PDF|PDF to Word|Word to PDF/i })).toHaveCount(0);
    // Focus lands on the first tool for keyboard users.
    await expect(flyout.getByRole('link').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(flyout).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('switches between sections and closes on outside click', async ({ page }) => {
    await page.goto('/');
    await page.locator('button[data-category="pdf"]').click();
    await page.locator('button[data-category="images"]').click();
    await expect(page.getByRole('dialog', { name: 'PDF & Documents' })).toBeHidden();
    const images = page.getByRole('dialog', { name: 'Image Tools' });
    await expect(images.getByRole('link', { name: /Image Resizer/ })).toBeVisible();
    await page.mouse.click(1200, 600);
    await expect(images).toBeHidden();
  });

  test('opening a tool from the launcher navigates and highlights its section', async ({ page }) => {
    await page.goto('/');
    await page.locator('button[data-category="images"]').click();
    await page.getByRole('dialog', { name: 'Image Tools' }).getByRole('link', { name: /Image Resizer/ }).click();
    await expect(page).toHaveURL(/\/tools\/image-resizer$/);
    await expect(page.getByRole('dialog', { name: 'Image Tools' })).toBeHidden();
    await expect(page.locator('button[data-category="images"]')).toHaveClass(/bg-slate-100/);
  });

  test('collapses to an icon rail and remembers it after reload', async ({ page }) => {
    await page.goto('/pdf-tools');
    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-sidebar', 'collapsed');
    // The rail animates its width, so wait for it to settle.
    const sidebar = page.getByRole('complementary', { name: 'Tool sections' });
    await expect.poll(() => sidebar.evaluate((el) => el.getBoundingClientRect().width)).toBeLessThan(90);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-sidebar', 'collapsed');
    // Sections still open their launcher from the rail.
    await page.locator('button[data-category="cv"]').click();
    await expect(page.getByRole('dialog', { name: 'CV Tools' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
    await expect(page.locator('html')).not.toHaveAttribute('data-sidebar', 'collapsed');
  });
});

test('Ctrl+K search finds and opens a tool with the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await expect(page.getByPlaceholder(/Search tools/)).toBeFocused();
  await page.keyboard.type('sign pdf');
  await expect(page.getByRole('option').first()).toContainText('PDF Editor');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/tools\/pdf-editor/);
});

test('search explains when nothing matches', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Search tools' }).click();
  await page.keyboard.type('invoice');
  await expect(page.getByText(/No tool matches/)).toBeVisible();
});

test.describe('retired and merged tools', () => {
  for (const [from, to] of [
    ['/tools/invoice-generator', /\/pdf-tools$/],
    ['/tools/salary-calculator', /:\d+\/$/],
    ['/tools/sop-writer', /\/cv-tools$/],
    ['/tools/sign-pdf', /\/tools\/pdf-editor\?tool=sign$/],
    ['/tools/image-compressor', /\/tools\/image-resizer\?mode=compress$/],
    ['/tools/image-upscaler', /\/tools\/image-resizer\?mode=enlarge$/],
    ['/tools/signature-maker', /\/tools\/pdf-editor\?tool=sign$/],
    ['/tools/passport-photo', /\/tools\/image-resizer$/],
    ['/tools/scam-checker', /:\d+\/$/],
    ['/tools/verify-employer', /:\d+\/$/],
    ['/tools/job-offer-checklist', /:\d+\/$/],
    ['/job-safety-tools', /:\d+\/$/],
  ] as const) {
    test(`${from} redirects`, async ({ page }) => {
      const response = await page.goto(from);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(to);
    });
  }
});

test('section hub pages are indexable pages with their tools and schema', async ({ page }) => {
  await page.goto('/pdf-tools');
  await expect(page.getByRole('heading', { level: 1, name: 'Free PDF & document tools' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: /PDF Editor/ })).toBeVisible();
  const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(schemas.some((s) => s.includes('"BreadcrumbList"'))).toBe(true);
  expect(schemas.some((s) => s.includes('"ItemList"'))).toBe(true);
  const sitemap = await (await page.request.get('/sitemap.xml')).text();
  for (const hub of ['/pdf-tools', '/image-tools', '/cv-tools', '/tools/pdf-editor', '/tools/doc-editor', '/tools/audio-to-document', '/tools/pdf-unlock']) {
    expect(sitemap).toContain(hub);
  }
  expect(sitemap).not.toContain('invoice-generator');
  for (const gone of ['sign-pdf', 'job-safety', 'scam-checker', 'signature-maker', 'passport-photo']) {
    expect(sitemap).not.toContain(gone);
  }
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('tab bar opens a bottom sheet of tool icons per section', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('complementary', { name: 'Tool sections' })).toBeHidden();
    const tabs = page.getByRole('navigation', { name: 'Tool sections' });
    await tabs.getByRole('button', { name: 'PDF & Docs' }).click();
    const sheet = page.getByRole('dialog', { name: 'PDF & Documents' });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('link', { name: /PDF Editor/ }).click();
    await expect(page).toHaveURL(/\/tools\/pdf-editor$/);
    await expect(sheet).toBeHidden();
  });

  test('every section has its own tab, and More holds the site links', async ({ page }) => {
    await page.goto('/');
    const tabs = page.getByRole('navigation', { name: 'Tool sections' });
    for (const name of ['PDF & Docs', 'Image', 'CV']) await expect(tabs.getByRole('button', { name })).toBeVisible();
    await tabs.getByRole('button', { name: 'More' }).click();
    const more = page.getByRole('dialog', { name: 'More' });
    await expect(more.getByRole('region', { name: 'Job Safety' })).toHaveCount(0);
    await expect(more.getByRole('link', { name: 'Privacy & terms' })).toBeVisible();
  });

  for (const path of ['/', '/jobs/remote', '/pdf-tools', '/tools/pdf-editor', '/tools/doc-editor', '/tools/audio-to-document', '/tools/pdf-unlock']) {
    test(`${path} has no sideways scrolling`, async ({ page }) => {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
