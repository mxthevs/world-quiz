import { expect, test } from '@playwright/test';
import { LOC, currentId, startGame } from './helpers';

test('full keyboard-only flag game, no repeats, record saved', async ({ page }) => {
  await startGame(page, 'pt', 'Bandeira');
  const seen = new Set<string>();
  for (let i = 0; i < 20; i++) {
    const id = await currentId(page);
    expect(seen.has(id), `repeated ${id}`).toBe(false);
    seen.add(id);
    await expect(page.getByText(`${i + 1}/20`)).toBeVisible();
    // Type the name. Names that start another one (Níger, Guiné…) do not
    // advance on their own: the player confirms by typing a trailing ".".
    await page
      .locator('#answer')
      .pressSequentially(LOC.pt.entities[id as keyof typeof LOC.pt.entities].name, { delay: 5 });
    const advanced = () => {
      return i < 19
        ? page.getByText(`${i + 2}/20`)
        : page.getByRole('heading', { name: 'Resultado' });
    };
    if (!(await advanced().isVisible())) {
      await expect(page.getByText('Digite . (ou Enter) para confirmar')).toBeVisible();
      await page.locator('#answer').press('.');
    }
    await expect(advanced()).toBeVisible();
  }
  await expect(page.getByRole('heading', { name: 'Resultado' })).toBeVisible();
  await expect(page.getByText('20/20').first()).toBeVisible();
  await expect(page.getByText('Primeiro recorde neste modo!')).toBeVisible();

  // The record shows up in the setup after reloading.
  await page.reload();
  await expect(page.getByText(/Recorde pessoal: 20\/20/)).toBeVisible();
});

test('Esc skips and shows the answer', async ({ page }) => {
  await startGame(page, 'en', 'Silhouette');
  const id = await currentId(page);
  await page.keyboard.press('Escape');
  await expect(
    page.getByText(`It was: ${LOC.en.entities[id as keyof typeof LOC.en.entities].name}`),
  ).toBeVisible();
  await expect(page.getByText('2/20')).toBeVisible();
  // Esc works even with focus outside the input.
  await page
    .locator('h1, body')
    .first()
    .click({ position: { x: 1, y: 1 } })
    .catch(() => {});
  await page.locator('body').press('Escape');
  await expect(page.getByText('3/20')).toBeVisible();
});

test('a wrong answer does not advance; a correct answer in another form does', async ({ page }) => {
  await startGame(page, 'pt', 'Bandeira');
  const id = await currentId(page);
  await page.locator('#answer').fill('xyzxyz');
  await page.keyboard.press('Enter');
  expect(await currentId(page)).toBe(id);
  const name = LOC.pt.entities[id as keyof typeof LOC.pt.entities].name;
  await page.locator('#answer').fill('');
  // Upper case and without diacritics.
  await page
    .locator('#answer')
    .pressSequentially(name.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase());
  await page.keyboard.press('Enter').catch(() => {});
  await expect.poll(() => currentId(page)).not.toBe(id);
});

test('capital mode accepts any capital and shows the country name', async ({ page }) => {
  await startGame(page, 'pt', 'Capital');
  const prompt = page.locator('.plate p').nth(1);
  const name = (await prompt.textContent())!.trim();
  const [id, data] = Object.entries(LOC.pt.entities).find(([, e]) => e.name === name)!;
  const capital = Object.values(data.capitals)[0]!.name;
  await page.locator('#answer').pressSequentially(capital);
  await page.keyboard.press('Enter').catch(() => {});
  await expect(page.getByText('2/20')).toBeVisible();
  expect(id).toBeTruthy();
});

test('quitting midway saves an abandoned game to history, with no record', async ({ page }) => {
  await startGame(page, 'en', 'Flag');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Quit' }).click();
  await page.getByRole('button', { name: 'Quit game' }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await page.goto('/en/history/');
  await expect(page.getByText('(abandoned)')).toBeVisible();
  await expect(page.getByText('No records yet.')).toBeVisible();
});

test('dismissing the quit dialog with Esc keeps the game and skips nothing', async ({ page }) => {
  await startGame(page, 'en', 'Flag');
  await page.keyboard.press('Escape');
  await expect(page.getByText('2/20')).toBeVisible();
  const id = await currentId(page);
  const quit = page.getByRole('button', { name: 'Quit', exact: true });
  const dialog = page.getByRole('alertdialog', { name: 'Quit this game?' });

  await quit.click();
  await expect(dialog.getByRole('button', { name: 'Keep playing' })).toBeFocused();
  // Neither letters nor Esc reach the game behind, even with the focus on no control.
  await dialog.getByRole('heading').click();
  await page.keyboard.press('a');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('2/20')).toBeVisible();
  expect(await currentId(page)).toBe(id);
  await expect(page.locator('#answer')).toHaveValue('');
  await expect(quit).toBeFocused();

  // The game goes on as usual.
  await page.keyboard.press('Escape');
  await expect(page.getByText('3/20')).toBeVisible();
});

test('clearing the history asks first', async ({ page }) => {
  await startGame(page, 'en', 'Flag');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Quit' }).click();
  await page.getByRole('button', { name: 'Quit game' }).click();
  await page.goto('/en/history/');
  const clear = page.getByRole('button', { name: 'Clear history' });
  const dialog = page.getByRole('alertdialog', { name: 'Clear your history?' });
  await clear.click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('(abandoned)')).toBeVisible();
  await clear.click();
  await dialog.getByRole('button', { name: 'Clear history' }).click();
  await expect(page.getByText('(abandoned)')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('wq:v1:history'))).toBeNull();
});
