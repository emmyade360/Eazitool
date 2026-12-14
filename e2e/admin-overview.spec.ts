import { expect, test } from '@playwright/test';
import { collectDownload } from './fixtures/download';

test('a downloaded file, its rating and jobs are visible in the signed-in admin', async ({ page }) => {
  const password = process.env.E2E_ADMIN_PASSWORD;
  test.skip(!password, 'Requires a local admin account');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin');
  await expect(page.getByLabel('Admin password')).toBeVisible();
  await expect(page.getByText('Visitors today')).toBeHidden();

  await page.goto('/tools/document-converter?from=txt&to=pdf');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'sample.txt', mimeType: 'text/plain', buffer: Buffer.from('Sample document'),
  });
  const saved = await collectDownload(page, () => page.getByRole('button', { name: /Convert file/ }).click());
  expect(await saved.failure()).toBeNull();
  const review = page.getByRole('dialog', { name: 'Help us improve' });
  const comment = `Local walkthrough ${Date.now()}`;
  await review.getByRole('button', { name: 'Rate 5 out of 5' }).click();
  await review.getByRole('textbox').fill(comment);
  await review.getByRole('button', { name: 'Submit feedback' }).click();
  await expect(review).toBeHidden();

  await page.goto('/admin');
  await page.getByLabel('Admin password').fill(password!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Admin overview' })).toBeVisible();
  for (const label of ['Visitors today', 'Downloads started · last 7 days']) {
    await expect(page.getByText(label, { exact: true }).locator('..').locator('dd')).toHaveText(/[1-9]/);
  }
  await expect(page.getByRole('link', { name: 'Live employer jobs' })).toBeVisible();
  await page.getByRole('link', { name: 'Pending jobs' }).click();
  await expect(page.getByRole('heading', { name: 'Job review' })).toBeVisible();
  await page.getByRole('link', { name: 'Feedback', exact: true }).click();
  await expect(page.getByText(comment)).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByLabel('Admin password')).toBeVisible();
});
