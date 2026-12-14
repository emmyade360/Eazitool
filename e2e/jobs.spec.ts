import { expect, test } from '@playwright/test';

/**
 * Navigation (tools and jobs only) and the remote job pages. Job listings come
 * live from Jobicy through the server, so these checks accept either listings
 * or the page's "couldn't be loaded" message, and check the parts that never
 * depend on the feed.
 */

test.describe('navigation', () => {
  test('the sidebar has only Tools and Jobs (Remote → Full-time, Part-time; On-site; Post a job); no All tools, Home or top-bar PDF button', async ({ page }) => {
    await page.goto('/');
    const sidebar = page.getByRole('complementary', { name: 'Tool sections' });
    await expect(sidebar.getByRole('link', { name: 'All tools' })).toHaveCount(0);
    await expect(sidebar.getByRole('link', { name: 'Home' })).toHaveCount(0);
    await expect(page.getByRole('banner').getByRole('link', { name: 'Edit a PDF' })).toHaveCount(0);
    await expect(sidebar.getByText('Tools', { exact: true })).toBeVisible();
    await expect(sidebar.getByText('Jobs', { exact: true })).toBeVisible();
    const jobs = sidebar.getByRole('list', { name: 'Jobs' });
    await expect(jobs.getByRole('link')).toHaveText(['Remote jobs', 'Full-time', 'Part-time', 'On-site & hybrid', 'Post a job']);

    await jobs.getByRole('link', { name: 'Part-time' }).click();
    await expect(page).toHaveURL(/\/jobs\/remote\/part-time$/);
    await expect(jobs.getByRole('link', { name: 'Part-time' })).toHaveAttribute('aria-current', 'page');
  });

  test('the old All tools page and /jobs lead somewhere useful', async ({ page }) => {
    await page.goto('/tools');
    await expect(page).toHaveURL(/\/$/);
    await page.goto('/jobs');
    await expect(page).toHaveURL(/\/jobs\/remote$/);
    const sitemap = await (await page.request.get('/sitemap.xml')).text();
    expect(sitemap).toContain('/jobs/remote/part-time');
    expect(sitemap).not.toMatch(/\/tools<\/loc>/);
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
    test('Jobs has its own tab', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('navigation', { name: 'Tool sections' }).getByRole('link', { name: 'Jobs' }).click();
      await expect(page).toHaveURL(/\/jobs\/remote$/);
    });
  });
});

test.describe('remote job pages', () => {
  test('list remote jobs open to Nigeria by default, with type tabs, location switch, search and Jobicy credit', async ({ page }) => {
    await page.goto('/jobs/remote/full-time');
    await expect(page.getByRole('heading', { level: 1, name: 'Remote full-time jobs' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Job type' }).getByRole('link', { name: 'Full-time' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('group', { name: 'Who can apply' }).getByRole('link', { name: 'Open to Nigeria' })).toHaveAttribute('aria-current', 'true');

    const cards = page.locator('article').filter({ has: page.getByRole('link', { name: /via Jobicy/ }) });
    const unavailable = page.getByRole('alert').filter({ hasText: 'couldn’t be loaded' });
    await expect(cards.first().or(unavailable).or(page.getByText(/No full-time jobs/))).toBeVisible({ timeout: 20_000 });
    if ((await cards.count()) > 0) {
      await expect(page.getByRole('link', { name: 'Jobicy', exact: true })).toBeVisible();
      await expect(cards.first().getByRole('link', { name: /via Jobicy/ })).toHaveAttribute('href', /^https:\/\/jobicy\.com\/jobs\//);
      // No structured data that would pass the listings on to Google Jobs.
      expect(await page.locator('script[type="application/ld+json"]').allTextContents()).not.toContainEqual(expect.stringContaining('JobPosting'));

      await cards.first().getByRole('heading').getByRole('link').click();
      await expect(page).toHaveURL(/\/jobs\/\d+-/);
      await expect(page.getByRole('link', { name: /Apply on Jobicy/ })).toHaveAttribute('href', /^https:\/\/jobicy\.com\/jobs\//);
      await expect(page.getByRole('heading', { name: 'Before you apply' })).toBeVisible();
      const robots = await page.locator('meta[name="robots"]').getAttribute('content');
      expect(robots).toContain('noindex');
    }

    await page.goto('/jobs/remote/full-time');
    await page.getByRole('group', { name: 'Who can apply' }).getByRole('link', { name: 'All locations' }).click();
    await expect(page).toHaveURL(/where=all/);
    await page.getByLabel('Search jobs').fill('zzzz-no-such-job');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page).toHaveURL(/q=zzzz-no-such-job/);
    await expect(page.getByText(/match “zzzz-no-such-job”/).or(page.getByRole('alert').filter({ hasText: 'couldn’t be loaded' }))).toBeVisible();
  });

  test('an unknown job type or job is a 404', async ({ page }) => {
    expect((await page.goto('/jobs/remote/internship'))?.status()).toBe(404);
    expect((await page.goto('/jobs/not-a-job'))?.status()).toBe(404);
  });
});
