import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { LOC, currentId, waitForHydration } from './helpers';

// Daily challenges depend on the date, so every test fixes it twice: in the
// browser (page.clock) and on the local server (the x-local-now header, read
// only by tools/local-cloudflare.mjs). Service workers are blocked so that
// page.route sees every request.
test.use({ serviceWorkers: 'block' });

const DAY = '2027-01-05';
const NOON = Date.parse(`${DAY}T12:00:00Z`);

async function at(page: Page, now: number) {
  await page.clock.install({ time: now });
  await page.setExtraHTTPHeaders({ 'x-local-now': String(now) });
}

/** Answers the current question with the country's English name. */
async function answer(page: Page) {
  const id = await currentId(page);
  const progress = page.getByText(/^\d+\/10$/);
  const before = await progress.textContent();
  const results = page.getByRole('heading', { name: /Results|Practice run/ });
  const advanced = async () => {
    return (await results.count()) > 0 || (await progress.textContent()) !== before;
  };
  await page.locator('#answer').fill(LOC.en.entities[id as keyof typeof LOC.en.entities].name);
  // Names that start another one (Niger, Guinea…) wait for a trailing "." or Enter.
  if (!(await advanced())) await page.locator('#answer').press('Enter');
  await expect.poll(advanced).toBe(true);
}

async function startFlag(page: Page) {
  await page.goto(`/en/daily/${DAY}/flag/`);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('#answer').waitFor();
}

test('before launch the home page counts down and offers free play', async ({ page }) => {
  await at(page, Date.parse('2026-12-20T10:00:00Z'));
  await page.goto('/en/');
  await expect(
    page.getByText('The first daily challenge opens on December 22, 2026.'),
  ).toBeVisible();
  await expect(page.getByRole('timer')).toHaveText(/^1 d \d+:\d\d:\d\d$/);
  await page.getByRole('link', { name: /Free play Pick your own/ }).click();
  await expect(page).toHaveURL(/\/en\/play\/$/);
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
});

// The server HTML of the daily pages cannot know the date or the daily URL, so
// it holds every variant and an inline script picks one before paint. These
// tests block the islands' JavaScript to see exactly what shows before hydration.
async function withoutHydration(page: Page) {
  await page.route('**/_astro/*.js', (route) => route.abort());
}

test('before hydration, the pages show the right state: no mode cards before launch', async ({
  page,
}) => {
  await withoutHydration(page);
  await at(page, Date.parse('2026-12-21T12:00:00Z'));
  for (const path of ['/en/', '/en/daily/']) {
    await page.goto(path);
    await expect(page.getByText('Opens in', { exact: true })).toBeVisible();
    await expect(
      page.getByText(/The first daily challenge opens on December 22, 2026/),
    ).toBeVisible();
    await expect(page.getByRole('list', { name: 'Challenges for this day' })).toBeHidden();
    await expect(page.getByRole('region', { name: 'Calendar' })).toBeHidden();
  }
});

test('before hydration, after launch: mode cards, and a challenge URL never shows the hub', async ({
  page,
}) => {
  await withoutHydration(page);
  await at(page, NOON);
  await page.goto('/en/');
  await expect(page.getByRole('list', { name: 'Challenges for this day' })).toBeVisible();
  await expect(page.getByText('Opens in', { exact: true })).toBeHidden();

  await page.goto('/en/daily/');
  await expect(page.getByRole('region', { name: 'Calendar' })).toBeVisible();

  await page.goto(`/en/daily/${DAY}/flag/`);
  await expect(page.getByRole('heading', { name: 'Daily challenge' })).toBeHidden();
  await expect(page.getByRole('list', { name: 'Challenges for this day' })).toBeHidden();
  await expect(page.getByRole('region', { name: 'Calendar' })).toBeHidden();
});

test('a full daily run: official result, share text, home and calendar status', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await at(page, NOON);
  await page.goto('/en/');
  await expect(page.getByText(`Today, January 5, 2027`)).toBeVisible();
  await page.getByRole('link', { name: /^Flag Not played/ }).click();
  await expect(page).toHaveURL(new RegExp(`/en/daily/${DAY}/flag/$`));
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByText('1/10')).toBeVisible();
  // No restart in a daily challenge.
  await expect(page.getByRole('button', { name: 'Restart' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  for (let i = 1; i < 10; i++) await answer(page);

  await expect(page.getByRole('heading', { name: 'Results' })).toBeVisible();
  await expect(page.getByText('9/10')).toBeVisible();
  // The results buttons ignore clicks for a moment, so a late Enter does nothing.
  await expect(async () => {
    await page.getByRole('button', { name: 'Share your result' }).click();
    await expect(page.getByText('Result copied.')).toBeVisible({ timeout: 500 });
  }).toPass();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  await expect(page.getByText('Streak: 1 day')).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem('wq:v1:daily'));
  const { times } = (JSON.parse(saved!) as Record<string, { times: number[] }>)[`${DAY}:flag`]!;
  expect(times).toHaveLength(10);
  expect(times.every((ms) => Number.isInteger(ms))).toBe(true);
  expect(text).toContain('World Quiz · Flag · Jan 5, 2027');
  expect(text).toContain('🟨🟩🟩🟩🟩🟩🟩🟩🟩🟩');
  expect(text).toMatch(new RegExp(`/en/daily/${DAY}/flag/$`));

  await page.getByRole('link', { name: 'Next: Silhouette' }).click();
  await expect(page).toHaveURL(new RegExp(`/en/daily/${DAY}/silhouette/$`));
  await page.goto('/en/');
  await expect(page.getByRole('link', { name: /^Flag 9\/10/ })).toBeVisible();
  await expect(page.getByText('Streak: 1 day')).toBeVisible();
  await page.goto('/en/daily/');
  await expect(page.getByRole('button', { name: 'January 5, 2027, 1 of 3 played' })).toBeVisible();
});

test('everyone gets the same questions; each day and mode its own', async ({ browser }) => {
  const firstQuestion = async (path: string) => {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    await at(page, NOON);
    await page.goto(path);
    await page.getByRole('button', { name: /^(Start|Começar)$/ }).click();
    await page.locator('#answer').waitFor();
    const id = await currentId(page);
    await page.close();
    return id;
  };
  const a = await firstQuestion(`/en/daily/${DAY}/flag/`);
  expect(await firstQuestion(`/pt/diario/${DAY}/flag/`)).toBe(a);
  expect(await firstQuestion('/en/daily/2027-01-04/flag/')).not.toBe(a);
});

test('a reload resumes the official run; a replay is practice', async ({ page }) => {
  await at(page, NOON);
  await startFlag(page);
  await answer(page);
  await answer(page);
  await page.reload();
  // Straight back into the game, on the third question.
  await expect(page.getByText('3/10')).toBeVisible();
  await expect(page.getByText('2', { exact: true }).first()).toBeVisible();

  // Dismissing the question spends no question of the official run.
  await page.getByRole('button', { name: 'Quit' }).click();
  await expect(page.getByRole('alertdialog', { name: 'Quit this challenge?' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByText('3/10')).toBeVisible();
  await page.getByRole('button', { name: 'Quit' }).click();
  await page.getByRole('button', { name: 'Quit challenge' }).click();
  await expect(page.getByRole('heading', { name: 'Game abandoned' })).toBeVisible();
  await expect(page.getByText('Quitting counts as your attempt')).toBeVisible();

  await expect(async () => {
    await page.getByRole('button', { name: 'Practice again' }).click();
    await page.locator('#answer').waitFor({ timeout: 500 });
  }).toPass();
  for (let i = 0; i < 10; i++) await answer(page);
  await expect(page.getByRole('heading', { name: 'Practice run' })).toBeVisible();
  await expect(page.getByText('Your official result', { exact: true })).toBeVisible();
  await expect(page.getByText(/^2\/10, /)).toBeVisible();

  await page.goto('/en/history/');
  await expect(page.getByText('(practice)')).toBeVisible();
  await expect(page.getByText('No records yet.')).toBeVisible();
});

test('future days are not playable, from the page or the API', async ({ page, request }) => {
  await at(page, NOON);
  await page.goto('/en/daily/2027-01-06/flag/');
  await expect(page.getByText('This challenge isn’t out yet.')).toBeVisible();
  const api = await request.get('/api/daily/2027-01-06/flag', {
    headers: { 'x-local-now': String(NOON) },
  });
  expect(api.status()).toBe(404);
  expect(await api.json()).toMatchObject({ error: 'not-released' });
  await page.goto('/en/daily/2026-12-21/flag/');
  await expect(page.getByText('There is no daily challenge for this date.')).toBeVisible();
});

test('a challenge opens by itself at 00:00 UTC', async ({ page }) => {
  const before = Date.parse('2027-01-05T23:59:57Z');
  await at(page, before);
  await page.goto('/en/daily/2027-01-06/flag/');
  await expect(page.getByText('This challenge isn’t out yet.')).toBeVisible();
  await page.setExtraHTTPHeaders({ 'x-local-now': String(before + 5000) });
  await page.clock.fastForward(5000);
  await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
});

test('calendar: keyboard navigation selects past days', async ({ page }) => {
  await at(page, NOON);
  await page.goto('/en/daily/');
  await waitForHydration(page);
  const today = page.getByRole('button', { name: /^January 5, 2027/ });
  await today.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('button', { name: /^January 4, 2027/ })).toBeFocused();
  // Future days and days before launch cannot be reached.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(today).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/en\/daily\/2027-01-04\/$/);
  await expect(page.getByText('Monday, January 4, 2027')).toBeVisible();
  await expect(page.getByRole('link', { name: /^Flag Not played/ })).toHaveAttribute(
    'href',
    '/en/daily/2027-01-04/flag/',
  );
  await page.getByRole('link', { name: 'Back to today' }).click();
  await expect(page).toHaveURL(/\/en\/daily\/2027-01-05\/$/);
});

/** Stores finished 8/10 flag results; `playedOn` defaults to the challenge's own day. */
async function seedResults(page: Page, days: { date: string; playedOn?: string }[]) {
  const results = Object.fromEntries(
    days.map(({ date, playedOn = date }) => {
      const result = {
        date,
        mode: 'flag',
        order: [],
        outcomes: [],
        correct: 8,
        skipped: 2,
        total: 10,
        totalMs: 60_000,
        completed: true,
        playedAt: Date.parse(`${playedOn}T12:00:00Z`),
      };
      return [`${date}:flag`, result];
    }),
  );
  await page.addInitScript((v) => localStorage.setItem('wq:v1:daily', v), JSON.stringify(results));
}

test('stats: the streak skips days played late and waits for today', async ({ page }) => {
  await at(page, NOON);
  await seedResults(page, [
    { date: '2027-01-02', playedOn: '2027-01-04' },
    { date: '2027-01-03' },
    { date: '2027-01-04' },
  ]);
  await page.goto('/en/');
  await expect(page.getByText('Streak: 2 days')).toBeVisible();
  await page.goto('/en/daily/');
  const stats = page.getByRole('region', { name: 'Your daily stats' });
  await expect(stats.getByText('Finish one of today’s challenges to keep')).toBeVisible();
  await expect(stats.getByText('8 correct: 3 challenges')).toBeAttached();
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test('a run that crosses 00:00 UTC while the device sleeps keeps its streak day', async ({
  page,
}) => {
  await at(page, Date.parse(`${DAY}T23:55:00Z`));
  await startFlag(page);
  await answer(page);
  // Sleep: the wall clock moves on, performance.now() does not.
  const awake = Date.parse('2027-01-06T00:10:00Z');
  await page.clock.setSystemTime(awake);
  await page.setExtraHTTPHeaders({ 'x-local-now': String(awake) });
  for (let i = 1; i < 10; i++) await answer(page);
  await expect(page.getByRole('heading', { name: 'Results' })).toBeVisible();
  await expect(page.getByText('Streak: 1 day')).toBeVisible();
});

for (const path of ['/en/', '/en/daily/']) {
  test(`${path} shows a result saved elsewhere, in another tab or before Back`, async ({
    page,
    context,
  }) => {
    await at(page, NOON);
    await page.goto(path);
    await expect(page.getByRole('link', { name: /^Flag Not played/ })).toBeVisible();
    const result = (mode: string) => ({
      [`${DAY}:${mode}`]: {
        date: DAY,
        mode,
        order: [],
        outcomes: [],
        correct: 8,
        skipped: 2,
        total: 10,
        totalMs: 60_000,
        completed: true,
        playedAt: NOON,
      },
    });
    const save = (v: string) => localStorage.setItem('wq:v1:daily', v);

    const other = await context.newPage();
    await other.goto('/en/play/');
    await other.evaluate(save, JSON.stringify(result('flag')));
    await expect(page.getByRole('link', { name: /^Flag 8\/10/ })).toBeVisible();
    await expect(page.getByText('Streak: 1 day').first()).toBeVisible();

    // Back/forward cache: a write in the same tab fires no storage event, only pageshow.
    await page.evaluate(save, JSON.stringify({ ...result('flag'), ...result('capital') }));
    await expect(page.getByRole('link', { name: /^Capital Not played/ })).toBeVisible();
    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    await expect(page.getByRole('link', { name: /^Capital 8\/10/ })).toBeVisible();
  });
}

test('a day with every challenge played can be shared whole', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await at(page, NOON);
  const played = (mode: string, skipped: number, completed = true) => ({
    [`${DAY}:${mode}`]: {
      date: DAY,
      mode,
      order: [],
      outcomes: Array.from({ length: 10 }, (_, i) => {
        return i < skipped ? 'skipped' : completed ? 'correct' : null;
      }),
      correct: completed ? 10 - skipped : 0,
      skipped,
      total: 10,
      totalMs: 30_000,
      completed,
      playedAt: NOON,
    },
  });
  await page.addInitScript(
    (v) => {
      if (!localStorage.getItem('wq:v1:daily')) localStorage.setItem('wq:v1:daily', v);
    },
    JSON.stringify({ ...played('silhouette', 1), ...played('capital', 2, false) }),
  );
  const shareDay = page.getByRole('button', { name: 'Share your results' });
  await page.goto('/en/');
  await expect(page.getByRole('link', { name: /^Silhouette 9\/10/ })).toBeVisible();
  await expect(shareDay).toHaveCount(0);

  await startFlag(page);
  for (let i = 0; i < 10; i++) await answer(page);
  await expect(page.getByText('You’ve played every challenge for this day.')).toBeVisible();
  await expect(shareDay).toBeFocused();
  await expect(page.getByRole('button', { name: 'Share only Flag' })).toBeVisible();
  const expected = [
    /^World Quiz · Daily challenge · Jan 5, 2027$/,
    /^🟩{10} 10\/10 Flag$/u,
    /^🟨🟩{9} 9\/10 Silhouette$/u,
    /^🟨🟨⬛{8} 0\/10 Capital$/u,
    /^19\/30 · 1:\d\d\.\d\d$/,
    new RegExp(`/en/daily/${DAY}/$`),
  ];
  for (const path of [null, '/en/', '/en/daily/']) {
    if (path) await page.goto(path);
    await page.evaluate(() => navigator.clipboard.writeText(''));
    await expect(async () => {
      await shareDay.click();
      await expect(page.getByText('Results copied.')).toBeVisible({ timeout: 500 });
    }).toPass();
    await expect(page.locator('[data-check]')).toBeVisible();
    const lines = (await page.evaluate(() => navigator.clipboard.readText())).split('\n');
    expect(lines).toHaveLength(expected.length);
    expected.forEach((re, i) => expect(lines[i]).toMatch(re));
  }
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

// Every streak color, in both themes: axe checks the contrast.
for (const colorScheme of ['light', 'dark'] as const) {
  test(`streak colors and freezes, ${colorScheme} theme`, async ({ page }) => {
    const now = Date.parse('2027-06-01T12:00:00Z');
    const back = (n: number) => new Date(now - n * 86_400_000).toISOString().slice(0, 10);
    await page.emulateMedia({ colorScheme });
    await at(page, now);
    const cases = [
      { played: 1, missed: 0, tier: '0' },
      { played: 3, missed: 0, tier: '1' },
      { played: 7, missed: 0, tier: '2' },
      { played: 14, missed: 0, tier: '3' },
      { played: 30, missed: 0, tier: '4' },
      { played: 100, missed: 0, tier: '5' },
      { played: 14, missed: 1, tier: 'ice' },
    ];
    for (const { played, missed, tier } of cases) {
      // The last day played is yesterday, or earlier when days were missed.
      await seedResults(
        page,
        Array.from({ length: played }, (_, i) => ({ date: back(1 + missed + i) })),
      );
      await page.goto('/en/daily/');
      const stats = page.getByRole('region', { name: 'Your daily stats' });
      const days = played === 1 ? '1 day' : `${played} days`;
      const badge = stats.locator('.streak', { hasText: `Streak: ${days}` });
      await expect(badge).toHaveAttribute('data-tier', tier);
      if (tier === 'ice') {
        await expect(stats.getByText('A freeze saved your streak.')).toBeVisible();
        await expect(stats.getByText('1 streak freeze in stock')).toBeAttached();
      }
      const r = await new AxeBuilder({ page })
        .include('[aria-labelledby="daily-stats-title"]')
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      expect(r.violations.map((v) => `${tier} ${v.id}`)).toEqual([]);
    }
  });
}

test('switching the locale keeps the day and mode', async ({ page }) => {
  await at(page, NOON);
  await page.goto(`/en/daily/${DAY}/capital/`);
  await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
  await page.getByRole('button', { name: /Language: English/ }).click();
  await page.getByRole('link', { name: 'Português' }).click();
  await expect(page).toHaveURL(new RegExp(`/pt/diario/${DAY}/capital/$`));
  await expect(page.getByRole('heading', { name: 'Capital' })).toBeVisible();
});

test('when the API is down, new days explain it and played days still work', async ({ page }) => {
  await at(page, NOON);
  await startFlag(page);
  for (let i = 0; i < 10; i++) await answer(page);
  await expect(page.getByRole('heading', { name: 'Results' })).toBeVisible();

  // Cloudflare answers with an HTML error page once the daily budget is spent.
  await page.route('**/api/**', (route) => {
    return route.fulfill({ status: 429, contentType: 'text/html', body: '<h1>Error 1027</h1>' });
  });
  await page.goto(`/en/daily/${DAY}/capital/`);
  await expect(page.getByText('Daily challenges are temporarily unavailable.')).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await page.goto(`/en/daily/${DAY}/flag/`);
  await expect(page.getByRole('heading', { name: 'Results' })).toBeVisible();
  await expect(page.getByText('10/10')).toBeVisible();
});

test('a blue bar announces the new challenge at 00:00 UTC', async ({ page }) => {
  const before = Date.parse('2027-01-05T23:59:50Z');
  await at(page, before);
  await page.route('**/api/today', (route) => {
    return route.fulfill({
      json: { date: '2027-01-06', now: before + 60_000, nextReleaseAt: before + 86_410_000 },
      headers: { 'Cache-Control': 'no-store' },
    });
  });
  await page.goto('/en/play/');
  const bar = page.getByText('A new daily challenge is out!');
  await expect(bar).toBeHidden();
  await page.clock.fastForward(30_000);
  await expect(bar).toBeVisible();
  await expect(page.getByRole('link', { name: 'Play it now' })).toHaveAttribute(
    'href',
    '/en/daily/',
  );
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(bar).toBeHidden();
});

for (const path of ['/en/', '/pt/diario/', `/en/daily/${DAY}/flag/`]) {
  test(`accessibility (axe) ${path}`, async ({ page }) => {
    await at(page, NOON);
    await page.goto(path);
    await waitForHydration(page);
    await expect(page.getByText(/Loading|Carregando/)).toHaveCount(0);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}
