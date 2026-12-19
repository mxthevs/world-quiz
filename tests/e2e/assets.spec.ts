import { expect, test, type Page } from '@playwright/test';
import { LOCALE_FLAG } from '../../src/i18n/locales';
import { startGame } from './helpers';

// The header's locale menu shows these flags on every page; they are not quiz
// assets, and the page reload in startGame requests them twice.
const HEADER_FLAGS = new Set(Object.values(LOCALE_FLAG).map((id) => `/flags/${id}.svg`));

/**
 * Checks, in the same frame in which the question changes, whether the asset
 * is ready to paint: a decoded flag or an inline silhouette with its path.
 */
async function skipAndCheckSameFrame(page: Page) {
  return page.evaluate(() => {
    return new Promise<boolean>((resolve) => {
      const before = document.querySelector('.plate')!.innerHTML;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      requestAnimationFrame(() => {
        const plate = document.querySelector('.plate')!;
        if (plate.innerHTML === before) return resolve(false);
        const img = plate.querySelector('img');
        if (img) return resolve(img.complete && img.naturalWidth > 0);
        resolve(!!plate.querySelector('svg path'));
      });
    });
  });
}

for (const mode of ['Flag', 'Silhouette']) {
  test(`${mode}: the asset appears in the same frame as the question change`, async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (r) => {
      const url = r.url();
      if (HEADER_FLAGS.has(new URL(url).pathname.replace(/^.*(?=\/flags\/)/, ''))) return;
      if (/\/(flags|silhouettes)\//.test(url)) requests.push(url);
    });
    await startGame(page, 'en', mode);
    // The first question is already ready.
    const first = page.locator('.plate img, .plate svg path').first();
    await expect(first).toBeAttached();
    // Give the lookahead window time to preload.
    await page.waitForTimeout(300);
    for (let i = 0; i < 6; i++) {
      expect(await skipAndCheckSameFrame(page), `question ${i + 2}`).toBe(true);
    }
    // Each asset is requested only once.
    expect(new Set(requests).size).toBe(requests.length);
  });
}
