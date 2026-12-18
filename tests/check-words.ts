import { expect, type Page } from '@playwright/test';

const ruledOut = /\b(workers?|nodes?|clusters?|agents?|runner groups?|scale sets?|labels?|labell?ed|links?|linked|linking|pool(?:['’]s)? keys?|fingerprints?|enrol\w*|fenced|degraded|revisions?|cordon\w*|drain\w*|capacity|utilization|p50|p90|concurrency|provision\w*|runners?)\b/i;

export async function checkWords(page: Page) {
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
