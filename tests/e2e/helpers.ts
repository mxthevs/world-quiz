import { expect, type Page } from '@playwright/test';
import pt from '../../src/data/generated/i18n/pt-BR.json' with { type: 'json' };
import en from '../../src/data/generated/i18n/en.json' with { type: 'json' };

export const LOC = { pt, en } as const;

/** Entity ID of the current question (flag or silhouette). */
export async function currentId(page: Page): Promise<string> {
  const img = page.locator('.plate img');
  if (await img.count()) {
    const src = (await img.getAttribute('src'))!;
    return src.match(/flags\/([^/]+)\.svg/)![1]!;
  }
  return (await page.locator('.plate [role="img"]').getAttribute('data-entity'))!;
}

export async function startGame(
  page: Page,
  lang: 'pt' | 'en',
  mode: string,
  opts: { length?: string } = {},
) {
  await page.goto(lang === 'pt' ? '/pt/jogar/' : '/en/play/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('radio', { name: new RegExp(mode, 'i') }).check({ force: true });
  if (opts.length)
    await page.getByRole('radio', { name: new RegExp(opts.length, 'i') }).check({ force: true });
  await page.getByRole('button', { name: lang === 'pt' ? 'Começar' : 'Start' }).click();
  await page.locator('#answer').waitFor();
}

/**
 * Waits until every React island on the page has hydrated. Astro removes the
 * `ssr` attribute once an island is interactive; acting before that loses the
 * input, because hydration resets controlled fields to their initial state.
 */
export async function waitForHydration(page: Page) {
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}
