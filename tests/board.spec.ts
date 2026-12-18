import { expect, test, type Page } from '@playwright/test';
import { checkWords } from './check-words';

const path = '/muster-prototype/';
async function picture(page: Page, name: string) {
  await page.getByRole('button', { name: 'Preview a picture' }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
}

test('Jobs now preserves unnamed waits and applies the answer clock to recent finishes', async ({ page }) => {
  await page.goto(path + '#/jobs');
  await expect(page.getByText('A job we cannot name yet')).toHaveCount(2);
  await expect(page.getByText('Run integration checks')).toBeVisible();
  await expect(page.getByText('The two waiting lists may include the same job', { exact: false })).toBeVisible();
  await expect(page.getByText('18 recorded jobs of this size', { exact: false })).toBeVisible();
  await expect(page.getByText('No estimate yet.')).toBeVisible();
  const finished = page.getByRole('table', { name: 'Jobs the pool saw finish' });
  await expect(finished.getByRole('row', { name: /Validate prototype/ })).toBeVisible();
  await expect(finished.getByRole('row', { name: /Build image/ })).toHaveCount(0);
  await picture(page, 'Read did not return · no earlier picture');
  await expect(page.getByText('These details are not known.', { exact: false })).toBeVisible();
  await expect(finished).toHaveCount(0);
  await checkWords(page);
});

test('History uses recorded file provenance and compares both cost directions', async ({ page }) => {
  await page.goto(path + '#/history');
  const finished = page.getByRole('table', { name: 'Jobs the pool saw finish' });
  await expect(finished.getByRole('row', { name: /Validate prototype/ }).getByRole('link', { name: 'Open the file on GitHub' })).toHaveAttribute('href', /^https:\/\/github\.com\/swenor-consulting\/muster-prototype\/blob\/[0-9a-f]{40}\/\.github\/workflows\/ci\.yml$/);
  await expect(finished.getByRole('row', { name: /Browser tests/ }).getByRole('link')).toHaveCount(0);
  await expect(page.getByText('4,026')).toBeVisible();
  await expect(page.getByText('Public rate')).toHaveCount(0);
  const review = page.getByText('Validate prototype · review a 6 GB memory limit');
  await expect(review).toBeVisible();
  await expect(page.getByText('For review only. Samples can miss spikes, so there’s no suggested workflow change.')).toBeVisible();
  const price = page.getByLabel('Monthly price per machine (USD)');
  await price.fill('5');
  await page.getByRole('button', { name: 'Show comparison' }).click();
  await expect(page.getByText('$19.49 less for your machines')).toBeVisible();
  await price.fill('80');
  await page.getByRole('button', { name: 'Update price' }).click();
  await expect(page.getByText('$50.51 less at GitHub')).toBeVisible();
  await expect(page.getByText('$0.006 / min', { exact: false })).toBeVisible();
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await navigation.getByRole('link', { name: 'Jobs now', exact: true }).click();
  await navigation.getByRole('link', { name: 'History', exact: true }).click();
  await expect(price).toHaveValue('80');
  await page.getByRole('button', { name: 'Clear price' }).click();
  await expect(page.getByText('less at GitHub', { exact: false })).toHaveCount(0);
  await checkWords(page);
});

test('Live view stops motion for the last picture and draws nothing without evidence', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(path + '#/live');
  const runningMotion = () => page.evaluate(() => document.getAnimations().filter((animation) => animation instanceof CSSAnimation && animation.animationName === 'reported-move').length);
  await expect.poll(runningMotion).toBe(3);
  await picture(page, 'Main machine stopped checking in');
  await expect(page.getByText('Paused · last picture at 09:42')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Pool status' })).toContainText('Last heard from oak-01 at 09:42');
  await expect.poll(runningMotion).toBe(0);
  await expect(page.getByText('Integration tests', { exact: true })).toBeVisible();
  await picture(page, 'Read did not return · no earlier picture');
  await expect(page.getByText('Integration tests', { exact: true })).toHaveCount(0);
  await expect(page.getByText('No jobs or machine activity are drawn.', { exact: false })).toBeVisible();
});

test('room now and fit on an idle machine stay distinct', async ({ page }) => {
  await page.goto(path + '#/machines');
  await page.getByRole('button', { name: /oak-01/ }).click();
  const details = page.getByRole('dialog', { name: 'oak-01' });
  await expect(details.getByRole('region', { name: 'Room right now' }).getByText('No room now').first()).toBeVisible();
  await expect(details.getByRole('region', { name: 'Job sizes that fit' }).getByText('Up to 6 at once')).toBeVisible();
});

test('Jobs, History and Live view fit a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const [route, name] of [['jobs', 'Jobs now'], ['history', 'History'], ['live', 'Live view']]) {
    await page.goto(path + '#/' + route);
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
    await expect(page.locator('html').evaluate((element) => element.scrollWidth === element.clientWidth)).resolves.toBe(true);
    await checkWords(page);
  }
});
