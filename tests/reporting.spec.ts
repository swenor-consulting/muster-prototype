import { expect, test, type Page } from '@playwright/test';
import { checkWords } from './check-words';

const path = '/muster-prototype/';
const open = (page: Page) => page.getByRole('region', { name: 'Open problems' });
async function preview(page: Page, name: string) {
  await page.getByRole('button', { name: 'Preview a report' }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
}

async function selectPool(page: Page, from: string, to: string) {
  await page.getByRole('button', { name: 'Switch pool: ' + from }).click();
  await page.getByRole('menuitemradio', { name: to, exact: true }).click();
}

test('waiting, over target and an open problem are three separate signals', async ({ page }) => {
  await page.goto(path + '#/problems');
  const status = page.getByRole('region', { name: 'Pool status' });
  const problem = status.getByRole('link', { name: '1 open problem' });
  await expect(status.getByText('2 jobs are waiting for room')).toBeVisible();
  await expect(status.getByText(/^Over target/)).toHaveCount(0);

  await preview(page, 'A job waited over target');
  const waiting = status.getByText('1 job is waiting for room');
  const overTarget = status.getByText('Over target · 5 min');
  await expect(waiting).toBeVisible();
  await expect(overTarget).toBeVisible();
  await expect(problem).toBeVisible();
  const colors = await Promise.all([waiting, overTarget, problem].map((item) => item.evaluate((element) => getComputedStyle(element).color)));
  expect(new Set(colors).size).toBe(3);
});

test('missing, omitted and unknown evidence do not close an open size problem', async ({ page }) => {
  await page.goto(path + '#/problems');
  await preview(page, 'A job size fits nowhere');
  const problem = open(page).getByRole('heading', { name: '8c-64g fits on no machine' });
  await expect(problem).toBeVisible();
  for (const [example, reason] of [
    ['Older main-machine version', 'This version of the main machine doesn’t report pool problems.'],
    ['Problem report too large', 'The problem report is too large to show.'],
    ['Could not check a job size', 'The pool doesn’t know whether the job size fits right now.'],
  ]) {
    await preview(page, example);
    await expect(problem).toBeVisible();
    await expect(open(page).getByText(reason, { exact: false })).toBeVisible();
  }
  await expect(page.getByText('Current job counts not reported')).toBeVisible();
  await preview(page, 'Checked, no problems');
  await expect(problem).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Recently ended' }).getByRole('heading', { name: '8c-64g fits on no machine' })).toBeVisible();
  await expect(page.getByText('No jobs are waiting for room')).toBeVisible();
  await checkWords(page);
});

test('a stale main-machine problem ends even with a check-in missing the Problems part', async ({ page }) => {
  await page.goto(path + '#/problems');
  await selectPool(page, 'Oak', 'Studio');
  const openHeading = open(page).getByRole('heading', { name: 'No recent report from your main machine' });
  await expect(openHeading).toBeVisible();
  await preview(page, 'Older main-machine version');
  await expect(openHeading).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Recently ended' }).getByRole('heading', { name: 'No recent report from your main machine' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Pool status' }).getByText('No open problems reported')).toHaveCount(0);
});

test('a similar-size question stays open after an uncovered read and dismissal persists for the name', async ({ page }) => {
  await page.goto(path + '#/problems');
  await page.getByRole('button', { name: 'Preview a similar size' }).click();
  const question = open(page).getByRole('heading', { name: 'Did you mean 4c-16g?' });
  await preview(page, 'Read did not cover the repository');
  await expect(question).toBeVisible();
  await preview(page, 'A job size fits nowhere');
  await expect(question).toBeVisible();
  await preview(page, 'Covered read no longer shows the job');
  await expect(question).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Recently ended' }).getByRole('heading', { name: 'Did you mean 4c-16g?' })).toBeVisible();
  await page.getByRole('button', { name: 'Preview a similar size' }).click();
  await page.getByRole('button', { name: 'Dismiss for 4c-16gb' }).click();
  await page.getByRole('button', { name: 'Preview a similar size' }).click();
  await expect(question).toHaveCount(0);
});

test('rename is text scoped to the pool; versions and App identity never guess', async ({ page }) => {
  await page.goto(path + '#/settings');
  const rename = '<b>Maple</b>';
  await page.getByLabel('Display name').fill(rename);
  await page.getByRole('button', { name: 'Save pool name' }).click();
  await expect(page.getByRole('button', { name: 'Switch pool: ' + rename })).toBeVisible();
  await expect(page.getByText('Willow Builds')).toBeVisible();
  await page.getByRole('link', { name: 'Problems', exact: true }).click();
  await preview(page, 'Problem report too large');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByText('An App may still be installed.', { exact: false })).toBeVisible();
  await expect(page.getByText('Willow Builds')).toHaveCount(0);
  await page.getByRole('link', { name: 'Machines', exact: true }).click();
  const machines = page.getByRole('table', { name: 'Machines in ' + rename });
  await expect(machines.getByRole('button', { name: /oak-01/ })).toBeVisible();
  await expect(machines.getByRole('row', { name: /pine-04/ }).getByText('Not reported').last()).toBeVisible();
  await selectPool(page, rename, 'Studio');
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Update instructions' })).toHaveAttribute('href', /\/README\.md#upgrade-a-joined-pool$/);
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByLabel('Display name')).toHaveValue('Studio');
  await expect(page.getByText('Willow Builds')).toHaveCount(0);
  await checkWords(page);
});

test('sample mail is silent before confirmation, while evidence is missing, and after removal', async ({ page }) => {
  await page.goto(path + '#/messages');
  const inbox = page.getByRole('region', { name: 'Sample inbox' });
  await page.getByRole('button', { name: 'Send sample confirmation' }).click();
  await expect(inbox.getByRole('heading', { name: 'Confirm your email address' })).toBeVisible();
  await expect(inbox.getByText('Oak')).toHaveCount(0);
  await page.getByRole('link', { name: 'Problems', exact: true }).click();
  await preview(page, 'Checked, no problems');
  await page.getByRole('link', { name: 'Manage messages' }).click();
  await expect(inbox.getByText('No problem emails.')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm sample address' }).click();
  await page.getByRole('link', { name: 'Problems', exact: true }).click();
  await preview(page, 'A job size fits nowhere');
  await preview(page, 'A job size fits nowhere');
  await preview(page, 'Problem report too large');
  await page.getByRole('link', { name: 'Manage messages' }).click();
  const headings = inbox.getByRole('heading', { name: 'Oak · 8c-64g fits on no machine' });
  await expect(headings).toHaveCount(1);
  await expect(inbox.getByText(/^Ended /)).toHaveCount(0);
  await inbox.getByRole('link', { name: 'View Problems' }).click();
  await preview(page, 'Checked, no problems');
  await page.getByRole('link', { name: 'Manage messages' }).click();
  await expect(inbox.getByText(/^Ended /)).toBeVisible();
  await expect(headings).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove sample address' }).click();
  await expect(page.getByRole('button', { name: 'Send sample confirmation' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Problems', exact: true }).click();
  await preview(page, 'A job size fits nowhere');
  await page.getByRole('link', { name: 'Manage messages' }).click();
  await expect(inbox.getByText('No problem emails.')).toBeVisible();
  await checkWords(page);
});
