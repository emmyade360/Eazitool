import { expect, test, type Page } from '@playwright/test';

/**
 * Employers post a job; it stays hidden until an admin approves it at
 * /admin/jobs. The admin steps need the server's admin password in
 * E2E_ADMIN_PASSWORD (start the server with the same ADMIN_DASHBOARD_PASSWORD).
 */

const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;

async function fillJob(page: Page, title: string) {
  await page.getByLabel('Job title').fill(title);
  await page.getByLabel('Company name').fill('Grace Clinic');
  await page.locator('form').getByText('Hybrid', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Hybrid' })).toBeChecked();
  await page.getByLabel('Location').fill('Wuse 2, Abuja');
  await page.getByLabel('Job type').selectOption('part-time');
  await page.getByLabel('Lowest salary').fill('120000');
  await page.getByLabel('Job description').fill(
    'Welcome patients and book appointments.\n\nYou will need:\n- A diploma\n- Two years at a front desk\n\nWe offer HMO and lunch.',
  );
  await page.getByLabel('Email or web page for applications').fill('careers@graceclinic.ng');
  await page.getByLabel('Your name').fill('Ngozi Eze');
  await page.getByLabel('Your email').fill('ngozi.private@graceclinic.ng');
  await page.getByRole('checkbox').check();
}

async function postJob(page: Page, title: string): Promise<string> {
  await page.goto('/jobs/post');
  await fillJob(page, title);
  await page.getByRole('button', { name: 'Send for review' }).click();
  await expect(page.getByRole('heading', { name: 'Your job is waiting for review' })).toBeVisible();
  const link = await page.getByLabel('Status link').inputValue();
  return new URL(link).pathname + new URL(link).search;
}

async function signInAsAdmin(page: Page) {
  await page.goto('/admin/jobs');
  if (await page.getByLabel('Admin password').isVisible()) {
    await page.getByLabel('Admin password').fill(ADMIN_PASSWORD!);
    await page.getByRole('button', { name: 'Review jobs' }).click();
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Job review' })).toBeVisible();
}

test.describe('posting a job', () => {
  test('the form points out mistakes before sending', async ({ page }) => {
    await page.goto('/jobs/post');
    await expect(page.getByRole('heading', { level: 1, name: 'Post a job' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Jobs' }).getByRole('link', { name: 'Post a job' })).toHaveAttribute('aria-current', 'page');
    await page.getByRole('button', { name: 'Send for review' }).click();
    await expect(page.getByText('Enter the job title.')).toBeVisible();
    await expect(page.getByLabel('Job title')).toBeFocused();
    await expect(page.getByText('Please confirm the job is real')).toBeVisible();
    // Remote jobs don't need a location.
    await page.locator('form').getByText('Remote', { exact: true }).click();
    await expect(page.getByLabel('Who can apply')).toHaveAttribute('placeholder', 'Anywhere in Nigeria');
  });

  test('a new job is hidden until approved; the employer can follow and close it', async ({ page }) => {
    test.skip(!ADMIN_PASSWORD, 'Set E2E_ADMIN_PASSWORD to the server’s admin password');
    const title = `Front Desk Officer ${Date.now()}`;
    const statusPath = await postJob(page, title);

    await page.goto(`/jobs/on-site?q=${encodeURIComponent(title)}`);
    await expect(page.getByRole('link', { name: title })).toHaveCount(0);
    await page.goto(statusPath);
    await expect(page.getByRole('status')).toContainText('Waiting for review');

    await signInAsAdmin(page);
    const card = page.getByRole('article', { name: `${title} at Grace Clinic` });
    await expect(card).toContainText('ngozi.private@graceclinic.ng');
    await card.getByRole('button', { name: 'Approve' }).click();
    await expect(card).toHaveCount(0);

    await page.goto(`/jobs/on-site?q=${encodeURIComponent(title)}`);
    await page.getByRole('link', { name: title }).click();
    await expect(page).toHaveURL(/\/jobs\/listing\/front-desk-officer-\d+-wuse-2-abuja-[a-z2-7]{10}$/);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.getByText('Checked by Eazitool', { exact: true })).toBeVisible();
    await expect(page.getByText('₦120k / month')).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'Two years at a front desk' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Apply by email/ })).toHaveAttribute('href', /^mailto:careers@graceclinic\.ng\?subject=/);
    await expect(page.locator('body')).not.toContainText('ngozi.private');
    const schema = (await page.locator('script[type="application/ld+json"]').allTextContents()).join('');
    expect(schema).toContain('"@type":"JobPosting"');
    expect(schema).toContain('"employmentType":"PART_TIME"');

    await page.goto(statusPath);
    await expect(page.getByRole('status')).toContainText('Live');
    await page.getByRole('button', { name: 'Close this job' }).click();
    await expect(page.getByRole('status')).toContainText('Closed');
    await page.goto(`/jobs/on-site?q=${encodeURIComponent(title)}`);
    await expect(page.getByRole('link', { name: title })).toHaveCount(0);
  });

  test('a rejected job tells the employer why', async ({ page }) => {
    test.skip(!ADMIN_PASSWORD, 'Set E2E_ADMIN_PASSWORD to the server’s admin password');
    const title = `Data Entry Clerk ${Date.now()}`;
    const statusPath = await postJob(page, title);

    await signInAsAdmin(page);
    const card = page.getByRole('article', { name: `${title} at Grace Clinic` });
    await card.getByLabel(/Reason, shown to the employer/).fill('Asks applicants to pay');
    await card.getByRole('button', { name: 'Reject' }).click();
    await expect(card).toHaveCount(0);
    await page.getByRole('link', { name: 'Rejected & closed' }).click();
    await expect(page.getByRole('article', { name: `${title} at Grace Clinic` })).toContainText('Rejected');

    await page.goto(statusPath);
    await expect(page.getByRole('status')).toContainText('Not approved');
    await expect(page.getByRole('status')).toContainText('Asks applicants to pay');
  });

  test('the admin page and status pages are private', async ({ page }) => {
    await page.goto('/admin/jobs');
    await expect(page.getByLabel('Admin password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0);
    expect((await page.goto('/jobs/post/status/abcdefgh23?key=guess'))?.status()).toBe(404);
  });
});

test('on-site jobs page has type filters and a link to post a job', async ({ page }) => {
  await page.goto('/jobs/on-site?type=internship');
  await expect(page.getByRole('heading', { level: 1, name: 'On-site & hybrid jobs' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Job type' }).getByRole('link', { name: 'Internship' })).toHaveAttribute('aria-current', 'true');
  await page.getByRole('link', { name: /Hiring\? Post a job for free/ }).click();
  await expect(page).toHaveURL(/\/jobs\/post$/);
});
