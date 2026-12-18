import { expect, test, type Page } from '@playwright/test';
import { checkWords } from './check-words';

const path = '/muster-prototype/';

async function addFirstMachine(page: Page) {
  await page.goto(path + '#/first-visit');
  await page.getByRole('button', { name: 'Preview setup', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Machine added' })).toBeVisible();
}

test('Overview, the account menu and New pool all open the first-job journey', async ({ page }) => {
  await page.goto(path);
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Preview first visit' }).click();
  await expect(page.getByRole('button', { name: 'Copy sample command' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to Overview' }).click();

  await page.getByRole('button', { name: 'Switch pool: Oak' }).click();
  await page.getByRole('menuitem', { name: 'New pool' }).click();
  await expect(page.getByRole('heading', { name: 'First visit', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Back to Overview' }).click();

  await page.getByRole('link', { name: 'Preview first-job setup' }).click();
  await page.getByRole('button', { name: 'Preview setup', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Preview GitHub setup' })).toBeEnabled();
});

test('only the active first-visit example gets a command and reopening keeps it', async ({ page }) => {
  await page.goto(path);
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByRole('link', { name: 'Preview sign-in' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to Muster' })).toBeVisible();
  await checkWords(page);
  const command = page.getByRole('button', { name: 'Copy sample command' });
  await expect(command).toHaveCount(0);
  await page.getByRole('link', { name: 'Use an inactive sample account' }).click();
  await expect(page.getByRole('heading', { name: 'Account not active' })).toBeVisible();
  await checkWords(page);
  await expect(command).toHaveCount(0);
  await page.getByRole('link', { name: 'Use an active sample account' }).click();
  await expect(command).toBeVisible();
  await checkWords(page);
  const code = page.locator('pre code');
  const previous = await code.innerText();
  await page.getByRole('link', { name: 'Back to Settings' }).click();
  await page.getByRole('link', { name: 'Preview first visit' }).click();
  await expect(code).toHaveText(previous);
  await page.getByRole('button', { name: 'Make a new command' }).click();
  await expect(code).not.toHaveText(previous);
  await expect(page.getByRole('button', { name: 'Preview GitHub setup' })).toHaveCount(0);
});

test('a GitHub return provides no first-job proof and a reported success outlasts the App', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (request) => { if (!request.url().startsWith('http://127.0.0.1:4178/')) outside.push(request.url()); });
  await addFirstMachine(page);
  await page.getByRole('button', { name: 'GitHub App permissions' }).click();
  const permissions = page.getByRole('dialog', { name: 'GitHub App permissions' });
  await expect(permissions.getByText('Self-hosted runners')).toBeVisible();
  await expect(permissions.getByText('Read and write')).toBeVisible();
  await checkWords(page);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Preview GitHub setup' }).click();
  await page.getByRole('button', { name: 'Return from sample GitHub' }).click();
  await expect(page.getByText('Waiting for you to finish setup on GitHub.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy sample line' })).toHaveCount(0);
  await expect(page.getByText('Your pool has run jobs')).toHaveCount(0);
  await page.getByRole('link', { name: 'Back to Settings' }).click();
  await page.getByRole('link', { name: 'Preview first visit' }).click();
  await expect(page.getByText('Waiting for you to finish setup on GitHub.')).toBeVisible();
  await page.getByRole('button', { name: 'Preview GitHub response' }).click();
  await expect(page.getByRole('button', { name: 'Copy sample line' })).toBeVisible();
  await expect(page.getByText('Your pool has run jobs')).toHaveCount(0);
  await page.getByRole('button', { name: 'Preview completed job' }).click();
  await expect(page.getByText('Your pool has run jobs')).toBeVisible();
  await expect(page.getByText('Passed', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Preview after removing the sample App' }).click();
  await expect(page.getByText(/sample App was removed/)).toBeVisible();
  await expect(page.getByText('Your pool has run jobs')).toBeVisible();
  await checkWords(page);
  expect(outside).toEqual([]);
});

test('a timed-out setup allows retry but stale and missing reports do not offer a workflow line', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await addFirstMachine(page);
  await page.getByRole('button', { name: 'Preview GitHub setup' }).click();
  await page.getByRole('button', { name: 'More GitHub examples' }).click();
  await page.getByRole('menuitem', { name: 'Show a setup that timed out' }).click();
  await expect(page.getByRole('link', { name: 'See the README’s recovery steps' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy sample line' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Retry sample GitHub setup' }).click();
  await page.getByRole('button', { name: 'Return from sample GitHub' }).click();
  await page.getByRole('button', { name: 'Preview GitHub response' }).click();
  await page.getByRole('button', { name: 'More job examples' }).click();
  await page.getByRole('menuitem', { name: 'Show an older pool report' }).click();
  await expect(page.getByText('Last reported size: spruce-2c-4g')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy sample line' })).toHaveCount(0);
  await page.getByRole('button', { name: 'More job examples' }).click();
  await page.getByRole('menuitem', { name: 'Show a missing job report' }).click();
  await expect(page.getByText('The pool didn’t report whether a job has run.')).toBeVisible();
  await expect(page.getByText('Waiting for your first job')).toHaveCount(0);
  await expect(page.locator('html').evaluate((element) => element.scrollWidth === element.clientWidth)).resolves.toBe(true);
});

test('a reporting-only pool cannot create an App here but its failed job is still proof', async ({ page }) => {
  await addFirstMachine(page);
  await page.getByRole('button', { name: 'More GitHub examples' }).click();
  await page.getByRole('menuitem', { name: 'Show a pool that only reports' }).click();
  await expect(page.getByText('This pool can report jobs but can’t create an App here.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'See the README’s reinstall steps' })).toHaveAttribute('href', 'https://github.com/swenor-consulting/muster/blob/main/README.md#let-install-create-the-organization-app');
  await expect(page.getByText('Muster Hosted has no job size to suggest for this pool.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Preview GitHub setup' })).toHaveCount(0);
  await page.getByRole('button', { name: 'More job examples' }).click();
  await page.getByRole('menuitem', { name: 'Show a job that failed' }).click();
  await expect(page.getByText('Your pool has run jobs')).toBeVisible();
  await expect(page.getByText('Failed', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy sample line' })).toHaveCount(0);
});
