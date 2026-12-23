import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import tailwindcss from '@tailwindcss/vite';
import { build, type Rolldown } from 'vite';

// The dialog system on its own (src/features/shared/dialog/), on a page bundled
// here. The specs of each feature cover the dialogs of the site.

const URL_PATH = '/dialogs-fixture/';
let html = '';

// One worker for the whole file, so the page is bundled once.
test.describe.configure({ mode: 'default' });

test.beforeAll(async () => {
  const { output } = (await build({
    configFile: false,
    logLevel: 'error',
    plugins: [tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
    build: {
      write: false,
      minify: false,
      rolldownOptions: {
        input: fileURLToPath(new URL('./fixtures/dialogs.tsx', import.meta.url)),
      },
    },
  })) as Rolldown.RolldownOutput;
  const css = output.find((o) => o.type === 'asset' && o.fileName.endsWith('.css'));
  const js = output.find((o) => o.type === 'chunk');
  if (css?.type !== 'asset' || js?.type !== 'chunk') throw new Error('Unexpected build output');
  html = `<!doctype html><html lang="en"><head><title>Dialogs</title><style>${String(css.source)}</style></head>
<body><div id="root"></div><script type="module">${js.code.replaceAll('</script', '<\\/script')}</script></body></html>`;
});

test.beforeEach(async ({ page }) => {
  await page.route(`**${URL_PATH}`, (route) => {
    return route.fulfill({ contentType: 'text/html', body: html });
  });
  await page.goto(URL_PATH);
});

const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const log = (page: Page) => page.locator('output');

test('confirm: the answer, the safe focus and the focus back on the trigger', async ({ page }) => {
  const dialog = page.getByRole('alertdialog', { name: 'Continue?' });
  const trigger = page.getByRole('button', { name: 'Confirm', exact: true });

  await trigger.click();
  await expect(dialog).toHaveAccessibleDescription('Plain text.');
  await expect(dialog.getByRole('button', { name: 'Yes' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(log(page)).toHaveText('clicked true');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await trigger.click();
  await dialog.getByRole('button', { name: 'No' }).click();
  await expect(log(page)).toHaveText('clicked true false');

  // Escape cancels; a click outside does nothing.
  await trigger.click();
  await page.mouse.click(3, 3);
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(log(page)).toHaveText('clicked true false false');
  await expect(trigger).toBeFocused();

  // A dangerous action never starts with the focus.
  await click(page, 'Confirm danger');
  await expect(dialog.getByRole('button', { name: 'No' })).toBeFocused();
});

test('the focus never reaches the page behind', async ({ page }) => {
  await click(page, 'Confirm');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  const seen = new Set<string>();
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press(key);
      // Outside the buttons, the focus is on the browser's own controls (body).
      seen.add(
        await page.evaluate(() => {
          const el = document.activeElement!;
          return el.closest('dialog') || el === document.body ? 'ok' : el.outerHTML;
        }),
      );
    }
  }
  expect([...seen]).toEqual(['ok']);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`alert: JSX, actions and every variant, ${colorScheme} theme`, async ({ page }) => {
    if (colorScheme === 'dark') {
      await page.evaluate(() => document.documentElement.classList.add('dark'));
    }
    const icons = new Set<string>();
    for (const [variant, label] of [
      ['info', 'Information'],
      ['warning', 'Warning'],
      ['error', 'Error'],
      ['success', 'Success'],
    ] as const) {
      await click(page, `Alert ${variant}`);
      // The variant is a word for screen readers and a shape for everyone else.
      const dialog = page.getByRole('alertdialog', { name: `${label}: About ${variant}` });
      await expect(dialog).toHaveAccessibleDescription('Some JSX');
      await expect(dialog.locator('strong')).toHaveText('JSX');
      icons.add(await dialog.locator('svg').innerHTML());
      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .include('dialog')
        .analyze();
      expect(axe.violations.map((v) => v.id)).toEqual([]);
      await dialog.getByRole('button', { name: 'Log' }).click();
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'Got it' }).click();
      await expect(dialog).toHaveCount(0);
    }
    expect(icons.size).toBe(4);
    await expect(log(page)).toHaveText('logged closed '.repeat(4).trim());
  });
}

test('open: a typed answer, dismissal, and a dialog on top of another', async ({ page }) => {
  const dialog = page.getByRole('dialog', { name: 'Pick a size' });
  await click(page, 'Choose');
  await dialog.getByRole('button', { name: 'Large' }).click();
  await expect(log(page)).toHaveText('2');
  await click(page, 'Choose');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(log(page)).toHaveText('2 undefined');

  await click(page, 'Choose');
  const inner = dialog.getByRole('button', { name: 'Ask on top' });
  await inner.click();
  await expect(page.getByRole('alertdialog', { name: 'Continue?' })).toBeVisible();
  // Escape closes only the top one, and the focus goes back into the other.
  await page.keyboard.press('Escape');
  await expect(log(page)).toHaveText('2 undefined false');
  await expect(dialog).toBeVisible();
  await expect(inner).toBeFocused();
});
