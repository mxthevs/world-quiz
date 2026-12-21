import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { waitForHydration } from './helpers';

test('root redirects by browser language', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'pt-BR' });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page).toHaveURL(/\/pt\/$/);
  await ctx.close();
});

test('search, filter and country details', async ({ page }) => {
  await page.goto('/pt/paises/');
  await waitForHydration(page);
  await expect(page.getByText('250 resultados')).toBeVisible();
  await page.getByLabel('Buscar pelo nome').fill('holanda');
  await expect(page.getByText('1 resultado')).toBeVisible();
  await page.getByRole('link', { name: 'Países Baixos' }).click();
  await expect(page).toHaveURL(/\/pt\/paises\/paises-baixos\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Países Baixos' })).toBeVisible();
  await expect(page.getByText('Haia (Sede do governo)')).toBeVisible();
  // Switching locale keeps the country.
  await page.getByRole('button', { name: /Idioma: Português/ }).click();
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/countries\/netherlands\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Netherlands' })).toBeVisible();
});

test('locale menu works with the keyboard', async ({ page }) => {
  await page.goto('/en/');
  const button = page.getByRole('button', { name: /Language: English/ });
  const list = page.getByRole('list', { name: 'Language' });
  await expect(list).toBeHidden();
  await button.focus();
  await page.keyboard.press('ArrowDown');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('link', { name: 'English' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('link', { name: 'Português' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  await page.locator('main').click();
  await expect(list).toBeHidden();
});

test('filter by category and continent', async ({ page }) => {
  await page.goto('/en/countries/');
  await waitForHydration(page);
  await page.getByLabel('Category').selectOption('territory');
  await expect(page.getByText('53 results')).toBeVisible();
  await page.getByLabel('Continent').selectOption('europe');
  await expect(page.getByRole('link', { name: /Faroe Islands/ })).toBeVisible();
  await expect(page).toHaveURL(/cat=territory/);
});

test('dark theme persists across pages', async ({ page }) => {
  await page.goto('/en/');
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.goto('/en/countries/');
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('follows the system color scheme until the user picks a theme', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark' });
  const page = await ctx.newPage();
  await page.goto('/en/');
  const html = page.locator('html');
  await expect(html).toHaveClass(/dark/);
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).not.toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveClass(/dark/);
  // An explicit choice wins over the system preference, across pages.
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(html).not.toHaveClass(/dark/);
  await page.goto('/en/countries/');
  await expect(html).not.toHaveClass(/dark/);
  await ctx.close();
});

for (const path of ['/pt/', '/en/play/', '/en/countries/', '/pt/paises/brasil/', '/en/history/']) {
  test(`accessibility (axe) ${path}`, async ({ page }) => {
    await page.goto(path);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}
