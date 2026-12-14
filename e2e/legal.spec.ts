import { expect, test } from '@playwright/test';

const PAGES = [
  { path: '/privacy', heading: 'Privacy Policy', tab: 'Privacy' },
  { path: '/terms', heading: 'Terms of Use', tab: 'Terms' },
  { path: '/refunds', heading: 'Refund Policy', tab: 'Refunds' },
];

test.describe('legal pages', () => {
  for (const { path, heading, tab } of PAGES) {
    test(`${path} shows its policy, the other pages and contact details`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      await expect(page.getByText(/^Last updated /)).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Contact us' })).toBeVisible();

      const nav = page.getByRole('navigation', { name: 'Legal pages' });
      await expect(nav.getByRole('link', { name: tab })).toHaveAttribute('aria-current', 'page');
      for (const label of ['Privacy', 'Terms', 'Refunds']) await expect(nav.getByRole('link', { name: label })).toBeVisible();

      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonical).toMatch(new RegExp(`${path}$`));
    });
  }

  test('the homepage footer links to all three', async ({ page }) => {
    await page.goto('/');
    const footer = page.locator('footer');
    for (const label of ['Privacy', 'Terms', 'Refunds']) await expect(footer.getByRole('link', { name: label })).toBeVisible();
  });

  test('the sitemap lists them', async ({ request }) => {
    const xml = await (await request.get('/sitemap.xml')).text();
    for (const { path } of PAGES) expect(xml).toContain(`${path}</loc>`);
  });

  test('fits a 320px phone without sideways scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/terms');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
