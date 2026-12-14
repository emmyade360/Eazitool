import { expect, test } from '@playwright/test';

/**
 * Failures reach the admin's Problems page. Needs the server's admin password
 * in E2E_ADMIN_PASSWORD (start the server with the same ADMIN_DASHBOARD_PASSWORD).
 */
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;

test('a failed export and a browser error show on the Problems page, with a badge everywhere in admin', async ({ page }) => {
  test.skip(!ADMIN_PASSWORD, 'Set E2E_ADMIN_PASSWORD to the server’s admin password');
  const marker = `e2e-${Date.now()}`;

  // A broken export, reported the way the download popup reports one.
  await page.goto('/tools/pdf-merge');
  const status = await page.evaluate(async (message) => {
    const res = await fetch('/api/problems', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'export', tool: 'pdf-merge', where: 'download', message, path: '/tools/pdf-merge' }),
    });
    return res.status;
  }, `Merge exploded ${marker}`);
  expect(status).toBe(204);

  // An error nobody caught, thrown by the page's own code.
  const reported = page.waitForRequest((req) => req.url().endsWith('/api/problems') && req.postData()!.includes(`Unhandled ${marker}`));
  await page.evaluate((message) => {
    setTimeout(() => {
      throw new Error(message);
    });
  }, `Unhandled ${marker}`);
  await reported;

  await page.goto('/admin');
  if (await page.getByLabel('Admin password').isVisible()) {
    await page.getByLabel('Admin password').fill(ADMIN_PASSWORD!);
    await page.getByRole('button', { name: 'Sign in' }).click();
  }
  await expect(page.getByRole('alert').filter({ hasText: /problems? in the last 24 hours/ })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Admin' });
  await expect(nav.getByRole('link', { name: /Problems \d+/ })).toBeVisible();

  await nav.getByRole('link', { name: /Problems/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Problems' })).toBeVisible();
  const faults = page.getByRole('region', { name: /By fault/ });
  await expect(faults.getByText(`Merge exploded ${marker}`)).toBeVisible();
  await expect(faults.getByRole('listitem').filter({ hasText: `Merge exploded ${marker}` })).toContainText('Merge PDF');
  await expect(page.getByRole('region', { name: 'Log' }).getByText(new RegExp(`Unhandled ${marker}`))).toBeVisible();
});
