import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { currentId, startGame } from './helpers';

/** Skips every question; returns the ids in order. */
async function skipAll(page: Page): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < 20; i++) {
    await expect(page.getByText(`${i + 1}/20`)).toBeVisible();
    ids.push(await currentId(page));
    await page.keyboard.press('Escape');
  }
  return ids;
}

/** Opens the challenge dialog of a finished game. */
async function openDialog(page: Page, button = 'Challenge a friend') {
  const dialog = page.getByRole('dialog', { name: 'Challenge a friend' });
  // The results buttons ignore clicks for a moment.
  await expect(async () => {
    await page.getByRole('button', { name: button }).click();
    await expect(dialog).toBeVisible({ timeout: 500 });
  }).toPass();
  return dialog;
}

const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

/** Copies the challenge of a finished game; returns its lines. */
async function copyChallenge(page: Page): Promise<string[]> {
  const dialog = await openDialog(page);
  await dialog.getByRole('button', { name: 'Copy message and link' }).click();
  await expect(dialog.getByText('Message copied.')).toBeVisible();
  return (await clipboard(page)).split('\n');
}

/** Replaces the Web Share API: records the shared texts, or removes it. */
const mockShare = (page: Page, outcome: 'shared' | 'cancelled' | 'broken' | 'missing') => {
  return page.addInitScript((outcome) => {
    const share = (data: ShareData) => {
      if (outcome === 'cancelled') return Promise.reject(new DOMException('', 'AbortError'));
      if (outcome === 'broken') return Promise.reject(new DOMException('', 'NotAllowedError'));
      sessionStorage.setItem('shared', JSON.stringify(data));
      return Promise.resolve();
    };
    Object.defineProperty(navigator, 'share', {
      value: outcome === 'missing' ? undefined : share,
      configurable: true,
    });
  }, outcome);
};

test('the challenge dialog copies the link or the message, and gives the focus back', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await mockShare(page, 'missing');
  await page.setViewportSize({ width: 320, height: 640 });
  await startGame(page, 'en', 'Flag');
  await skipAll(page);
  const dialog = await openDialog(page);
  await expect(dialog.getByRole('button', { name: 'Share challenge' })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Copy message and link' })).toBeFocused();
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);

  const link = dialog.getByRole('textbox', { name: 'Challenge link' });
  const url = await link.inputValue();
  expect(url).toMatch(/\/en\/play\/\?challenge=flag\.[\w.]+$/);
  await dialog.getByRole('button', { name: 'Copy link' }).click();
  await expect(dialog.getByText('Link copied.')).toBeVisible();
  await expect(dialog.locator('[data-check]')).toBeVisible();
  expect(await clipboard(page)).toBe(url);
  await dialog.getByRole('button', { name: 'Copy message and link' }).click();
  await expect(dialog.getByText('Message copied.')).toBeVisible();
  expect((await clipboard(page)).split('\n')).toEqual([
    'World Quiz · Flag · Countries, World, Quick',
    expect.stringMatching(/^I got 0\/20 in .+ Can you beat that\?$/),
    url,
  ]);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    // Buttons fade between themes: a check halfway would read colors of neither.
    await expect(page.locator('html')).toHaveClass(
      colorScheme === 'dark' ? /\bdark\b/ : /^(?!.*\bdark\b)/,
    );
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axe.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html}`))).toEqual([]);
  }

  // Focusing the link selects all of it.
  await link.focus();
  expect(await link.evaluate((i: HTMLInputElement) => i.selectionEnd! - i.selectionStart!)).toBe(
    url.length,
  );
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Challenge a friend' })).toBeFocused();
  await openDialog(page);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
});

test('the challenge dialog uses the share sheet where there is one', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await mockShare(page, 'shared');
  await startGame(page, 'en', 'Flag');
  await skipAll(page);
  const dialog = await openDialog(page);
  const url = await dialog.getByRole('textbox', { name: 'Challenge link' }).inputValue();
  await expect(dialog.getByRole('button', { name: 'Copy message and link' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Share challenge' }).click();
  await page.waitForFunction(() => sessionStorage.getItem('shared'));
  const shared = await page.evaluate(() => {
    return JSON.parse(sessionStorage.getItem('shared')!) as ShareData;
  });
  expect(shared.text).toMatch(/Can you beat that\?\n/);
  expect(shared.text!.endsWith(`\n${url}`)).toBe(true);
  await expect(dialog.getByRole('status')).toBeEmpty();
});

for (const outcome of ['cancelled', 'broken'] as const) {
  test(`a ${outcome} share sheet ${outcome === 'broken' ? 'copies instead' : 'does nothing'}`, async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await mockShare(page, outcome);
    await startGame(page, 'en', 'Flag');
    await skipAll(page);
    await page.evaluate(() => navigator.clipboard.writeText('before'));
    const dialog = await openDialog(page);
    await dialog.getByRole('button', { name: 'Share challenge' }).click();
    if (outcome === 'broken') {
      await expect(dialog.getByText('Message copied.')).toBeVisible();
      expect(await clipboard(page)).toContain('?challenge=flag');
    } else {
      await expect(dialog.getByRole('status')).toBeEmpty();
      expect(await clipboard(page)).toBe('before');
    }
  });
}

test('a game sent as a challenge: same questions, a verdict, and no record', async ({
  page,
  context,
  browser,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await startGame(page, 'en', 'Flag');
  const sent = await skipAll(page);
  const [title, text, url] = await copyChallenge(page);
  expect(title).toBe('World Quiz · Flag · Countries, World, Quick');
  expect(text).toMatch(/^I got 0\/20 in \d:\d\d\.\d\d\. Can you beat that\?$/);
  expect(url).toMatch(/\/en\/play\/\?challenge=flag\.countries\.world\.quick\.[\w.]+$/);

  // The friend, in another browser profile, with the score to beat made easy: 0/20 in 16 minutes.
  const friend = await browser.newContext();
  const other = await friend.newPage();
  await other.goto(url!.replace(/\.[^.]+$/, '.l0000'));
  await expect(other.getByRole('heading', { name: 'You’ve been challenged!' })).toBeVisible();
  await expect(other.getByText('0/20, ')).toBeVisible();
  const axe = await new AxeBuilder({ page: other }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await other.getByRole('button', { name: 'Accept challenge' }).click();
  await other.locator('#answer').waitFor();
  expect(await skipAll(other)).toEqual(sent);
  await expect(other.getByText('You won the challenge!')).toBeVisible();
  await expect(other.getByRole('button', { name: 'Send your score' })).toBeVisible();
  await expect(other.getByText('First record for this mode!')).toHaveCount(0);

  // Leaving goes back to the usual setup, without the challenge in the URL.
  await other.getByRole('button', { name: 'Free play' }).click();
  await expect(other.getByRole('button', { name: 'Start' })).toBeVisible();
  await expect(other).toHaveURL(/\/en\/play\/$/);
  await expect(other.getByText('No record yet')).toBeVisible();
  await other.goto('/en/history/');
  await expect(other.getByText('(friend challenge)')).toBeVisible();
  await expect(other.getByText('No records yet.')).toBeVisible();
  await friend.close();
});

test('a lost challenge can be tried again with the same questions', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await startGame(page, 'en', 'Flag');
  await skipAll(page);
  const url = (await copyChallenge(page))[2]!;
  // The same game with 20/20 to beat.
  await page.goto(url.replace(/\.0\.([^.]+)$/, '.20.$1'));
  await page.getByRole('button', { name: 'Accept challenge' }).click();
  await page.locator('#answer').waitFor();
  const first = await skipAll(page);
  await expect(page.getByText('Not this time.')).toBeVisible();
  await expect(async () => {
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.locator('#answer').waitFor({ timeout: 500 });
  }).toPass();
  expect(await currentId(page)).toBe(first[0]);
});

test('a challenge link never flashes the setup, and keeps the challenge across locales', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await startGame(page, 'en', 'Flag');
  await skipAll(page);
  const url = (await copyChallenge(page))[2]!;

  await page.goto(url);
  await page.getByRole('button', { name: /Language: English/ }).click();
  await page.getByRole('link', { name: 'Português' }).click();
  await expect(page).toHaveURL(/\/pt\/jogar\/\?challenge=flag/);
  await expect(page.getByRole('button', { name: 'Aceitar desafio' })).toBeVisible();

  const fresh = await context.newPage();
  await fresh.route('**/_astro/*.js', (route) => route.abort());
  await fresh.goto(url);
  await expect(fresh.getByRole('button', { name: 'Start' })).toBeHidden();
  await fresh.goto('/en/play/');
  await expect(fresh.getByRole('button', { name: 'Start' })).toBeVisible();
});

test('a broken or outdated link explains it and offers free play', async ({ page }) => {
  await page.goto('/en/play/?challenge=nope');
  await expect(page.getByText('This challenge link is broken.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
  await page.goto('/en/play/?challenge=flag.countries.world.quick.1.1.10.rs0');
  await expect(page.getByText('made with a different version of World Quiz')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
  // Starting a game of one's own drops the broken link.
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('#answer').waitFor();
  await expect(page).toHaveURL(/\/en\/play\/$/);
});
