import { expect, test } from '@playwright/test';

/** The homepage: 3D hero with quick tool cards, the "see it work" mockups and the jobs band. */

test('the hero offers the main jobs as links, and the page shows every section', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: /Edit any PDF/ })).toBeVisible();
  for (const [name, href] of [
    ['Edit a PDF Change text, sign', '/tools/pdf-editor'],
    ['Resize a photo To any KB size', '/tools/image-resizer'],
    ['Check my CV Score, then fix it', '/tools/roast-cv'],
    ['Find a job Remote & on-site', '/jobs/remote'],
  ]) {
    await expect(page.getByRole('link', { name })).toHaveAttribute('href', href);
  }
  await expect(page.getByRole('heading', { name: 'The cyber café, in your pocket' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Looking for work, or hiring?' })).toBeAttached();
  await expect(page.getByRole('link', { name: 'Post a job free' })).toHaveAttribute('href', '/jobs/post');

  await page.getByRole('link', { name: 'Resize a photo To any KB size' }).click();
  await expect(page).toHaveURL(/\/tools\/image-resizer$/);
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('nothing moves and nothing is hidden waiting for a scroll', async ({ page }) => {
    await page.goto('/');
    // No transform animations anywhere: the 3D mark and the reveals stay still.
    const moving = await page.evaluate(() =>
      document.getAnimations().filter((a) => {
        const effect = a.effect as KeyframeEffect | null;
        return effect?.getKeyframes().some((k) => 'transform' in k || 'translate' in k);
      }).length,
    );
    expect(moving).toBe(0);
    const jobsBand = page.getByRole('heading', { name: 'Looking for work, or hiring?' });
    await jobsBand.scrollIntoViewIfNeeded();
    await expect(jobsBand).toBeVisible();
    expect(await jobsBand.evaluate((el) => getComputedStyle(el.closest('.ez-reveal')!).opacity)).toBe('1');
  });
});

test.describe('on the smallest phones (320 px)', () => {
  test.use({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });

  test('no page scrolls sideways', async ({ page }) => {
    for (const path of ['/', '/pdf-tools', '/tools/pdf-editor', '/tools/image-resizer', '/tools/cv-builder', '/tools/audio-to-document', '/jobs/on-site', '/jobs/post']) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.scrollingElement!.scrollWidth - innerWidth);
      expect(overflow, `${path} is ${overflow}px wider than the screen`).toBeLessThanOrEqual(0);
    }
  });

  test('FAQs open and close on tap', async ({ page }) => {
    await page.goto('/tools/pdf-merge');
    const question = page.locator('summary').filter({ hasText: 'Are my PDFs uploaded to a server?' });
    const answer = question.locator('xpath=following-sibling::p');
    await expect(answer).toBeHidden();
    await question.tap();
    await expect(answer).toBeVisible();
    await question.tap();
    await expect(answer).toBeHidden();
  });
});
