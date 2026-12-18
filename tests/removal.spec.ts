import { expect, test, type Page } from '@playwright/test';
import { checkWords } from './check-words';

const path = '/muster-prototype/#/';
async function openMachine(page: Page, name: string) {
  await page.getByRole('button', { name: new RegExp('^' + name) }).click();
  return page.getByRole('dialog', { name });
}

test('pause and resume are not reported until the main machine answers', async ({ page }) => {
  await page.goto(path + 'machines');
  const machine = await openMachine(page, 'oak-01');
  await machine.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(machine.getByText('Ready', { exact: true })).toBeVisible();
  await machine.getByRole('button', { name: 'Preview pause report' }).click();
  await expect(machine.getByText('Paused', { exact: true })).toBeVisible();
  await expect(machine.getByText('A paused main machine keeps running the pool', { exact: false })).toBeVisible();
  await machine.getByRole('button', { name: 'Resume', exact: true }).click();
  await expect(machine.getByText('Paused', { exact: true })).toBeVisible();
  await machine.getByRole('button', { name: 'Preview resume report' }).click();
  await expect(machine.getByText('Ready', { exact: true })).toBeVisible();
  await machine.getByRole('button', { name: 'Close', exact: true }).last().click();
  await page.getByRole('button', { name: /Switch pool/ }).click();
  await page.getByRole('menuitemradio', { name: /Studio/ }).click();
  const linked = await openMachine(page, 'studio-01');
  await expect(linked.getByRole('region', { name: 'Machine changes' })).toHaveCount(0);
});

test('Add opens a pending-removal example without first visiting Machines', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/muster-prototype/');
  await page.getByRole('button', { name: 'Add New Machine' }).click();
  const add = page.getByRole('dialog', { name: 'Add New Machine' });
  await add.getByRole('button', { name: 'Preview pending removal of cedar-02' }).click();
  await expect(add.getByRole('heading', { name: 'Finish removing cedar-02 first' })).toBeFocused();
  await expect(add.getByRole('button', { name: 'Copy sample command' })).toHaveCount(0);
  await add.getByRole('link', { name: 'Go to removal' }).click();
  await expect(page.getByRole('button', { name: 'Preview pause report' })).toBeVisible();
});

test('after-job removal survives navigation but cancellation is permanent', async ({ page }) => {
  await page.goto(path + 'machines');
  await page.getByRole('link', { name: 'View removal steps for cedar-02' }).click();
  await expect(page.getByText('Check types', { exact: true })).toBeVisible();
  await expect(page.getByText('Jobs can be missing from this list and are at risk too.')).toBeVisible();
  const steps = page.locator('[data-readme]');
  await expect(steps).toContainText(/withdraw --node NODE.*no unfinished runner pods.*systemctl disable --now k3s-agent.service.*Remove machine.*leave --local-cleanup/s);
  await checkWords(page);
  await page.getByRole('button', { name: 'Let it finish, then remove' }).click();
  await page.getByRole('button', { name: 'Preview pause report' }).click();
  await expect(page.getByText('Check types', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Preview completed site removal' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Your machines', exact: true }).click();
  await page.getByRole('button', { name: 'Add New Machine' }).click();
  const add = page.getByRole('dialog', { name: 'Add New Machine' });
  await expect(add.getByRole('heading', { name: 'Finish removing cedar-02 first' })).toBeVisible();
  await expect(add.locator('pre')).toHaveCount(0);
  await add.getByRole('link', { name: 'Go to removal' }).click();
  await page.getByRole('button', { name: 'Preview resume and cancel' }).click();
  await page.getByRole('link', { name: 'Your machines', exact: true }).click();
  const pausedAgain = await openMachine(page, 'cedar-02');
  await pausedAgain.getByRole('button', { name: 'Pause', exact: true }).click();
  await pausedAgain.getByRole('button', { name: 'Preview pause report' }).click();
  await pausedAgain.getByRole('link', { name: 'View removal steps' }).click();
  await expect(page.getByText('Removal not finished')).toHaveCount(0);
  await page.getByRole('button', { name: 'Let it finish, then remove' }).click();
  await page.getByRole('button', { name: 'Preview jobs finishing' }).click();
  await expect(page.getByText('Check types', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Preview main machine check' }).click();
  await expect(page.getByText('This does not confirm work on the machine.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Preview completed site removal' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Review pine-04' }).click();
  await page.getByRole('button', { name: 'Remove now' }).click();
  await page.getByRole('button', { name: 'Preview completed site removal' }).click();
  await expect(page.getByText('pine-04 · site removal finished')).toBeVisible();
  await page.getByRole('link', { name: 'Finish removing cedar-02' }).click();
  await page.getByRole('button', { name: 'Preview completed site removal' }).click();
  await expect(page.getByText('cedar-02 · site removal finished')).toBeVisible();
  await expect(page.getByText('Existing private network access can last until the machines next check in.').last()).toBeVisible();
  await page.getByRole('link', { name: 'Your machines', exact: true }).click();
  await page.getByRole('button', { name: 'Add New Machine' }).click();
  await expect(add.getByText('What Muster reads')).toBeVisible();
});

test('unreachable machines warn about unknown jobs; the main machine has no after-job action', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(path + 'removal?machine=pine-04');
  await expect(page.getByText('No current job list. Any job on this machine is at risk', { exact: false })).toBeVisible();
  await expect(page.getByText('Unreachable worker or incomplete setup:')).toBeVisible();
  await expect(page.locator('[data-readme]')).toContainText(/leave --local-cleanup.*Unreachable worker or incomplete setup:.*If removal is pending, bring every other machine.*cannot count as confirmation/s);
  await expect(page.getByRole('button', { name: 'Let it finish, then remove' })).toHaveCount(0);
  await expect(page.locator('html').evaluate((element) => element.scrollWidth === element.clientWidth)).resolves.toBe(true);
  await checkWords(page);
  await page.getByRole('button', { name: 'Remove now' }).click();
  await expect(page.getByText('Removal not finished')).toBeVisible();
  await page.getByRole('button', { name: 'Preview completed site removal' }).click();
  await expect(page.getByText('pine-04 · site removal finished')).toBeVisible();
  await page.goto(path + 'removal?machine=oak-01');
  await expect(page.getByText('Remove all other machines before removing the main machine.')).toBeVisible();
  await expect(page.getByText('Uninstall the main machine before removing it', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Let it finish, then remove' })).toHaveCount(0);
  await checkWords(page);
});
