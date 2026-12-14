import { expect, test, type Page } from '@playwright/test';
import { CATEGORIES, getLiveTools } from '../lib/tools/registry';

async function jsonLd(page: Page): Promise<Array<Record<string, unknown>>> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.map((block) => JSON.parse(block));
}

async function expectShareImage(page: Page, request: import('@playwright/test').APIRequestContext) {
  const image = await page.locator('meta[property="og:image"]').first().getAttribute('content');
  expect(image).toBeTruthy();
  const response = await request.get(new URL(image!).pathname);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('image/png');
}

test.describe('tool pages are ready for search', () => {
  for (const tool of getLiveTools()) {
    test(`${tool.href}`, async ({ page, request }) => {
      await page.goto(tool.href);
      await expect(page).toHaveTitle(tool.seo.metaTitle);
      await expect(page.locator('h1')).toHaveCount(1);
      expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toMatch(new RegExp(`${tool.href}$`));
      expect(await page.locator('link[rel="alternate"][hreflang="en-NG"]').count()).toBe(1);
      await expect(page.getByRole('heading', { name: `How to use ${tool.title}` })).toBeVisible();

      const types = (await jsonLd(page)).map((schema) => schema['@type']);
      expect(types).toEqual(expect.arrayContaining(['WebApplication', 'BreadcrumbList', 'FAQPage', 'Organization', 'WebSite']));
      const app = (await jsonLd(page)).find((schema) => schema['@type'] === 'WebApplication')!;
      expect(app).toMatchObject({ name: tool.title, isAccessibleForFree: true, offers: { price: '0', priceCurrency: 'NGN' } });

      await expectShareImage(page, request);
    });
  }
});

test('section pages carry breadcrumbs, a tool list and their own share image', async ({ page, request }) => {
  for (const category of CATEGORIES) {
    await page.goto(category.hubHref);
    await expect(page.locator('h1')).toHaveCount(1);
    const types = (await jsonLd(page)).map((schema) => schema['@type']);
    expect(types).toEqual(expect.arrayContaining(['BreadcrumbList', 'ItemList', 'FAQPage']));
    await expectShareImage(page, request);
  }
});

test('the homepage has a share image, Nigerian English and organisation data', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-NG');
  await expectShareImage(page, request);
  const org = (await jsonLd(page)).find((schema) => schema['@type'] === 'Organization')!;
  expect(org).toMatchObject({ name: 'Eazitool', logo: { width: 512, height: 512 } });
  expect((await request.get('/logo-512.png')).status()).toBe(200);
});

test('robots keeps crawlers out of the API and admin, and points at the sitemap', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Disallow: /api/');
  expect(robots).toContain('Disallow: /admin');
  expect(robots).toMatch(/Sitemap: .+\/sitemap\.xml/);
});

test('the sitemap lists every tool and section and nothing private', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  for (const tool of getLiveTools()) expect(xml).toContain(`${tool.href}</loc>`);
  for (const category of CATEGORIES) expect(xml).toContain(`${category.hubHref}</loc>`);
  expect(xml).not.toContain('/admin');
  expect(xml).not.toContain('/api/');
});

test('the web app manifest is valid', async ({ request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ short_name: 'Eazitool', start_url: '/', display: 'standalone' });
  for (const icon of manifest.icons) expect((await request.get(icon.src)).status()).toBe(200);
});

test('a missing page answers 404, stays out of search and offers tools', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'We couldn’t find that page' })).toBeVisible();
  const robots = await page.locator('meta[name="robots"]').evaluateAll((tags) => tags.map((tag) => tag.getAttribute('content')));
  expect(robots.length).toBeGreaterThan(0);
  for (const content of robots) expect(content).toContain('noindex');
  await expect(page.getByRole('heading', { name: 'Popular tools' })).toBeVisible();
});
