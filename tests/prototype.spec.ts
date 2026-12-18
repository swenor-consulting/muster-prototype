import { expect, test, type Page } from '@playwright/test';

const root = '/muster-prototype/';
const ruledOut = /\b(workers?|nodes?|clusters?|agents?|runner groups?|scale sets?|labels?|labell?ed|links?|linked|linking|pool(?:['’]s)? keys?|fingerprints?|enrol\w*|fenced|degraded|revisions?|cordon\w*|drain\w*|capacity|utilization|p50|p90|concurrency|provision\w*|runners?)\b/i;

async function checkWords(page: Page) {
  const pageWords = await page.evaluate(() => {
    const body = document.body;
    let words = body.innerText;
    for (const quote of body.querySelectorAll('pre, [data-readme]')) {
      if (quote instanceof HTMLElement && quote.innerText) words = words.replace(quote.innerText, '');
    }
    for (const control of body.querySelectorAll('[aria-label], [title], [placeholder]')) {
      if (!control.getClientRects().length) continue;
      words += ' ' + ['aria-label', 'title', 'placeholder'].map((name) => control.getAttribute(name) ?? '').join(' ');
    }
    return words;
  });
  expect(pageWords.replace(/(?:self|github)-hosted runners?/gi, '')).not.toMatch(ruledOut);
}

const screenHeading = (page: Page, name: string) => page.getByRole('main').getByRole('heading', { name, exact: true, level: 1 });

test('the project root opens on Overview and the public navigation resolves', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (request) => { if (!request.url().startsWith('http://127.0.0.1:4178/')) outside.push(request.url()); });
  await page.goto(root);
  await expect(screenHeading(page, 'Overview')).toBeVisible();
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex, nofollow');
  const attention = page.getByRole('region', { name: 'Pool status' });
  await expect(attention.getByText('2 jobs are waiting for room')).toBeVisible();
  await expect(attention.getByRole('button', { name: 'Add New Machine' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name: 'Add New Machine' })).toHaveCount(1);
  await page.getByRole('button', { name: '7 days' }).click();
  await expect(page.getByLabel('Queue wait over 7 days', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Feedback' })).toHaveAttribute('href', 'https://github.com/swenor-consulting/muster-prototype/issues/new?title=Prototype%20feedback%3A%20Overview');
  await checkWords(page);

  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  for (const name of ['Machines', 'Jobs', 'History', 'Job sizes', 'Settings', 'Problems', 'Live view']) {
    await nav.getByRole('link', { name: name === 'Problems' ? /^Problems/ : name, exact: true }).click();
    await expect(screenHeading(page, name)).toBeVisible();
    await checkWords(page);
  }
  await page.getByRole('link', { name: 'About this prototype', exact: true }).click();
  await expect(screenHeading(page, 'About this prototype')).toBeVisible();
  await checkWords(page);
  await page.goBack();
  await expect(screenHeading(page, 'Live view')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to Overview' })).toBeVisible();
  await page.goto(root + '#/unknown');
  await expect(screenHeading(page, 'Page not found')).toBeVisible();
  expect(outside).toEqual([]);
});

test('machine search, state filter, details and pool switch preserve context', async ({ page }) => {
  await page.goto(root + '#/machines');
  const search = page.getByRole('searchbox', { name: 'Search machines' });
  await search.fill('cedar');
  await expect(page.getByRole('button', { name: /cedar-02/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /oak-01/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Filter machine state: All states' }).click();
  await page.getByRole('menuitemradio', { name: 'Offline' }).click();
  await expect(page.getByText('No matching machines')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();

  const oak = page.getByRole('button', { name: /oak-01/ });
  await oak.click();
  const detail = page.getByRole('dialog', { name: 'oak-01' });
  await expect(detail.getByText('5 GB held, not in use')).toBeVisible();
  await expect(detail.getByText('Room for 1 job')).toBeVisible();
  await checkWords(page);
  await page.keyboard.press('Escape');
  await expect(detail).not.toBeVisible();
  await expect(oak).toBeFocused();
  await page.getByRole('button', { name: /pine-04/ }).click();
  await expect(page.getByRole('dialog', { name: 'pine-04' }).getByText('Not measured')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Switch pool: Oak' }).click();
  await page.getByRole('menuitemradio', { name: 'Studio' }).click();
  await expect(screenHeading(page, 'Machines')).toBeVisible();
  await expect(page.getByRole('button', { name: /studio-01/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /oak-01/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add New Machine' })).toHaveCount(0);
  await expect(page.getByText('No recent report from your main machine')).toBeVisible();
});

test('the setup command is preceded by the complete read notice', async ({ page }) => {
  await page.goto(root);
  await page.getByRole('button', { name: 'Add New Machine' }).click();
  const drawer = page.getByRole('dialog', { name: 'Add New Machine' });
  const notice = drawer.getByRole('region', { name: 'What Muster reads' });
  await expect(notice.getByText(/allowed those reads and the pool verified its GitHub App installation/)).toBeVisible();
  await expect(notice.getByText(/Repository, workflow and job names for finished and running jobs/)).toBeVisible();
  await expect(notice.getByText(/each job, all jobs together and by job size/)).toBeVisible();
  await expect(notice.getByText(/Repository, job name, branch and pull request number for jobs waiting at GitHub/)).toBeVisible();
  expect(await notice.evaluate((disclosure) => Boolean(disclosure.compareDocumentPosition(disclosure.ownerDocument.querySelector('[role=dialog] pre')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await checkWords(page);
});

test('copy, recovery and reported admission do not depend on room for jobs', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(root);
  await page.getByRole('button', { name: 'Add New Machine' }).click();
  const drawer = page.getByRole('dialog', { name: 'Add New Machine' });
  const code = drawer.locator('pre code');
  const first = await code.innerText();
  expect(first).toMatch(/^# [^\r\n]+https:\/\/get\.muster\.invalid\/v[\d.]+ \| sh -s -- SAMPLEONLY-\d+$/);
  await drawer.getByRole('button', { name: 'Copy sample command' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(first);
  await expect(drawer.getByText('Waiting for the new machine')).toBeVisible();
  await drawer.getByRole('button', { name: 'Make a new command' }).click();
  await expect(code).not.toHaveText(first);
  await drawer.getByRole('button', { name: /^Machine requirements/ }).click();
  await expect(page.getByText(/Ubuntu 24\.04 or newer/)).toBeVisible();
  await page.keyboard.press('Escape');
  await drawer.getByRole('button', { name: 'More examples' }).click();
  await page.getByRole('menuitem', { name: 'Show a firewall check that stops' }).click();
  await expect(drawer.getByText('The firewall is off')).toBeVisible();
  await expect(drawer.getByText(/allow your SSH port before turning the firewall on/)).toBeVisible();
  await expect(drawer.getByRole('link', { name: 'Firewall instructions' })).toHaveAttribute('href', 'https://github.com/swenor-consulting/muster/blob/main/README.md#add-a-main-machine-from-muster-hosted');
  await checkWords(page);
  await drawer.getByRole('button', { name: 'Retry sample setup' }).click();
  await expect(drawer.getByText('In progress', { exact: true })).toBeVisible();
  await expect(drawer.getByRole('heading', { name: 'Machine added' })).toBeVisible();
  await expect(drawer.getByText('elm-05 was added to Oak.')).toBeVisible();
  const confirmationSteps = drawer.getByRole('list', { name: 'Setup steps' }).getByRole('listitem')
    .filter({ hasText: /Main machine confirmed|New machine reported it is ready/ });
  await expect(confirmationSteps).toHaveText([/Main machine confirmed.*Done/s, /New machine reported it is ready.*Done/s]);
  await expect(drawer.getByText(/ready (?:for jobs|to take jobs)/i)).toHaveCount(0);
  await checkWords(page);
  await drawer.getByRole('link', { name: 'View machines' }).click();
  await expect(screenHeading(page, 'Machines')).toBeVisible();
  await page.getByRole('button', { name: /elm-05/ }).click();
  await expect(page.getByRole('dialog', { name: 'elm-05' }).getByText('No room now').first()).toBeVisible();
});

test('an expired command cannot be copied or used in the sample', async ({ page }) => {
  await page.clock.install();
  await page.goto(root + '#/machines');
  await page.getByRole('button', { name: 'Add New Machine' }).click();
  const drawer = page.getByRole('dialog', { name: 'Add New Machine' });
  await page.clock.fastForward(901_000);
  await expect(drawer.getByText('Sample command expired')).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Copy sample command' })).toBeDisabled();
  await expect(drawer.getByRole('button', { name: 'Preview setup' })).toBeDisabled();
  await drawer.getByRole('button', { name: 'Make a new command' }).click();
  await expect(drawer.getByRole('button', { name: 'Preview setup' })).toBeEnabled();
});

test('navigation and setup work at 320px with dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(root);
  await expect(screenHeading(page, 'Overview')).toBeVisible();
  const noOverflow = () => expect(page.locator('html').evaluate((root) => root.scrollWidth === root.clientWidth)).resolves.toBe(true);
  await noOverflow();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const navigation = page.getByRole('dialog', { name: 'Navigation' });
  await navigation.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveClass('dark');
  await navigation.getByRole('link', { name: 'Machines' }).click();
  await expect(screenHeading(page, 'Machines')).toBeVisible();
  await noOverflow();
  await page.getByRole('button', { name: 'Add New Machine' }).click();
  await expect(page.getByRole('dialog', { name: 'Add New Machine' }).getByRole('button', { name: 'Preview setup' })).toBeVisible();
  await noOverflow();
  await page.reload();
  await expect(page.locator('html')).toHaveClass('dark');
});
