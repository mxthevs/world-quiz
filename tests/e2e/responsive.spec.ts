import { expect, test } from '@playwright/test';

for (const path of [
  '/pt/',
  '/pt/diario/',
  '/en/play/',
  '/en/countries/',
  '/pt/paises/kiribati/',
  '/en/history/',
]) {
  test(`no horizontal scroll ${path}`, async ({ page }) => {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('game fits the screen and the Skip button works without a physical keyboard', async ({
  page,
}) => {
  await page.goto('/en/play/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByText('2/20')).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('the header fits a small phone in every locale', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
  // Fallback fonts are wider: block the web fonts to check the worst case
  // (before they load, or if they never do).
  await page.route(/\.woff2?$/, (route) => route.abort());
  for (const path of ['/pt/', '/en/', '/pt/jogar/']) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
  await page.close();
});
