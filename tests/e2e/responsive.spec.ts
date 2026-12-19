import { expect, test } from '@playwright/test';

for (const path of ['/pt/', '/en/countries/', '/pt/paises/kiribati/', '/en/history/']) {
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
  await page.goto('/en/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByText('2/20')).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
