import { expect, test } from '@playwright/test';
import { checkWords } from './check-words';

const path = '/muster-prototype/#/';

test('job size requests wait for a report and do not offer unsupported changes', async ({ page }) => {
  await page.goto(path + 'job-sizes');
  const row = page.getByRole('row', { name: /^2c-4g/ });
  await expect(row.getByText('runs-on: 2c-4g')).toBeVisible();
  const docker = page.getByRole('row', { name: /^4c-16g-docker/ });
  await expect(docker.getByRole('button', { name: /^Change|^Remove/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add size' })).toHaveCount(0);
  await row.getByRole('button', { name: 'Change 2c-4g' }).click();
  const edit = page.getByRole('dialog', { name: 'Change 2c-4g' });
  await edit.getByRole('spinbutton', { name: 'Memory (GB)' }).fill('128');
  await expect(edit.getByRole('button', { name: 'Request change' })).toBeDisabled();
  await edit.getByRole('spinbutton', { name: 'Memory (GB)' }).fill('8');
  await edit.getByRole('button', { name: 'Request change' }).click();
  await expect(row.getByText(/4 GB memory set aside/)).toBeVisible();
  await page.getByRole('button', { name: 'Preview size report' }).click();
  await expect(row.getByText(/8 GB memory set aside/)).toBeVisible();
  const target = page.getByRole('spinbutton', { name: 'New target (minutes)' });
  const request = page.getByRole('button', { name: 'Request new target' });
  await target.fill('61');
  await expect(request).toBeDisabled();
  await target.fill('1');
  await request.click();
  await expect(page.getByText('5 minutes · reported by the main machine')).toBeVisible();
  await page.getByRole('button', { name: 'Preview size report' }).click();
  await expect(page.getByText('1 minute · reported by the main machine')).toBeVisible();
  await row.getByRole('button', { name: 'Remove 2c-4g' }).click();
  await page.getByRole('button', { name: 'Request removal', exact: true }).click();
  await expect(row).toBeVisible();
  await page.getByRole('button', { name: 'Preview size report' }).click();
  await expect(row).toHaveCount(0);
  await checkWords(page);
  await page.getByRole('button', { name: /Switch pool/ }).click();
  await page.getByRole('menuitemradio', { name: /Studio/ }).click();
  await expect(page.getByText('No job sizes reported for this picture.')).toBeVisible();
  await expect(request).toHaveCount(0);
});

test('another organization shares machines only after main confirmation and a report', async ({ page }) => {
  await page.goto(path + 'settings');
  await page.getByRole('link', { name: 'Manage organizations' }).click();
  await expect(page.getByText(/You must own both organizations and every machine in the pool\. Muster does not verify ownership\./)).toBeVisible();
  await page.getByRole('button', { name: 'GitHub App permissions' }).click();
  const permissions = page.getByRole('dialog', { name: 'GitHub App permissions' });
  await expect(permissions.getByText('Self-hosted runners')).toBeVisible();
  await expect(permissions.getByText('The Hosted site never asks', { exact: false })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Open sample GitHub setup' }).click();
  await page.getByRole('button', { name: 'Preview owner approval pending' }).click();
  await expect(page.getByText('GitHub may be waiting for an organization owner.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Preview the check on oak-01' }).click();
  await expect(page.getByText('Maple Studio Builds', { exact: true })).toBeVisible();
  await expect(page.getByText('Sample installation 02')).toBeVisible();
  await expect(page.getByText('No jobs for this organization start before then.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Preview saying yes on oak-01' }).click();
  await expect(page.getByText('Confirmed on oak-01', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Preview confirmed installation report' }).click();
  await expect(page.getByText('Confirmed on oak-01', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Preview report after removing maple-studio' }).click();
  await expect(page.getByText('willow-labs', { exact: true })).toBeVisible();
  await expect(page.getByText('maple-studio', { exact: true })).toHaveCount(0);
  await checkWords(page);
});

test('Try a change compares the selected machine and leaves the pool alone', async ({ page }) => {
  await page.goto(path + 'machines');
  await page.getByRole('link', { name: 'Preview a change' }).click();
  await page.getByRole('combobox', { name: 'Machine' }).selectOption('birch-03');
  await page.getByRole('button', { name: 'Compare sample waits' }).click();
  await expect(page.getByText('Another machine like birch-03.', { exact: false })).toBeVisible();
  await expect(page.getByText('21 s less wait in this sample')).toBeVisible();
  await page.getByRole('radio', { name: 'More memory on one machine' }).check();
  await page.getByRole('combobox', { name: 'Added memory' }).selectOption('8');
  await expect(page.getByText('birch-03: 16 GB + 8 GB = 24 GB in this comparison.')).toBeVisible();
  await page.getByRole('button', { name: 'Compare sample waits' }).click();
  await expect(page.getByText('No change in this sample')).toBeVisible();
  await checkWords(page);
  await page.getByRole('link', { name: 'Machines', exact: true }).last().click();
  await page.getByRole('button', { name: /^birch-03/ }).click();
  await expect(page.getByRole('dialog', { name: 'birch-03' }).getByText('16 GB for jobs')).toBeVisible();
});

test('new surfaces and prerequisites remain usable at 320 pixels', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const [route, name] of [['job-sizes', 'Job sizes'], ['try-a-change', 'Try a change'], ['organizations', 'Organizations']]) {
    await page.goto(path + route);
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
    await expect(page.locator('html').evaluate((element) => element.scrollWidth === element.clientWidth)).resolves.toBe(true);
    await checkWords(page);
  }
  await page.goto(path + 'about');
  const lastCrumb = page.getByRole('navigation', { name: 'breadcrumb' }).getByText('About this prototype');
  await expect(lastCrumb).toBeVisible();
  expect(await lastCrumb.evaluate((element) => element.scrollWidth <= element.clientWidth && element.scrollHeight <= element.clientHeight)).toBe(true);
  await page.goto(path + 'try-a-change');
  const formAction = page.getByRole('button', { name: 'Compare sample waits' });
  await formAction.click();
  const result = page.getByText('41 s less wait in this sample');
  await expect(result).toBeFocused();
  await expect(result).toBeInViewport();
  expect((await result.boundingBox())!.y).toBeLessThan((await page.getByText('What would you change?').boundingBox())!.y);
  await expect(page.locator('html').evaluate((element) => element.scrollWidth === element.clientWidth)).resolves.toBe(true);
  await page.goto(path + 'machines');
  await page.getByRole('button', { name: 'Add New Machine' }).click();
  const add = page.getByRole('dialog', { name: 'Add New Machine' });
  await add.getByText('What this machine needs').click();
  await expect(add.getByText('Ubuntu 24.04 LTS or newer', { exact: false })).toBeVisible();
  await checkWords(page);
});
