import { expect, type Page } from '@playwright/test';

/** Follow the same explicit handoff as the user and return the real browser download. */
export async function collectDownload(page: Page, prepare: () => Promise<void>) {
  await prepare();
  const ready = page.getByRole('dialog', { name: 'Your document is ready' });
  await expect(ready.getByRole('link', { name: 'Download', exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('dialog', { name: 'Help us improve' })).toBeHidden();
  const pending = page.waitForEvent('download');
  await ready.getByRole('link', { name: 'Download', exact: true }).click();
  return pending;
}
