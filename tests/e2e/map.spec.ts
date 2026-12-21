import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// page.route cannot see requests the service worker answers (tests/e2e/offline.spec.ts covers it).
test.use({ serviceWorkers: 'block' });

/** Opens a details page and waits for its map. */
async function openMap(page: Page, path: string) {
  await page.goto(path);
  const map = page.locator('[data-map]');
  await map.scrollIntoViewIfNeeded();
  await expect(map).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
  return map;
}

/** Share of the map's pixels in the highlight color (dark theme: #60a5fa). */
async function highlighted(page: Page) {
  await page.waitForTimeout(500);
  const png = (await page.locator('[data-map-stage]').screenshot()).toString('base64');
  return page.evaluate(async (data) => {
    const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    const px = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
    let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (Math.abs(px[i]! - 0x60) + Math.abs(px[i + 1]! - 0xa5) + Math.abs(px[i + 2]! - 0xfa) < 30)
        n++;
    }
    return n / (px.length / 4);
  }, png);
}

const zoomOf = async (page: Page) => {
  return Number(await page.locator('[data-map]').getAttribute('data-zoom'));
};

test('map zooms with the buttons and the keyboard, and resets', async ({ page }) => {
  await openMap(page, '/en/countries/norway/');
  const stage = page.getByRole('application', { name: 'Map showing where Norway is' });
  await expect(stage.locator('canvas')).toHaveCount(1);
  expect(await zoomOf(page)).toBeCloseTo(1, 1);

  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(() => zoomOf(page)).toBeGreaterThan(1.5);

  // Quick presses add up, even while the previous step is still animating.
  await stage.focus();
  await page.keyboard.press('0');
  await expect.poll(() => zoomOf(page)).toBeCloseTo(1, 1);
  await page.keyboard.press('+');
  await page.keyboard.press('+');
  await page.keyboard.press('+');
  await expect.poll(() => zoomOf(page)).toBeCloseTo(1.6 ** 3, 1);
  await page.keyboard.press('0');
  await expect.poll(() => zoomOf(page)).toBeCloseTo(1, 1);

  // Zooming out ends at the whole globe: the presses add up and stop at the limit.
  for (let i = 0; i < 10; i++) await page.keyboard.press('-');
  const zoomOut = page.getByRole('button', { name: 'Zoom out' });
  await expect(zoomOut).toBeDisabled({ timeout: 10_000 });
  expect(await zoomOf(page)).toBeLessThan(0.3);
});

test('a microstate zooms in to its OpenStreetMap outline, up to the zoom cap', async ({ page }) => {
  await openMap(page, '/en/countries/vatican-city/');
  await expect(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible();
  const stage = page.locator('[data-map-stage]');
  await stage.focus();
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  for (let i = 0; i < 20 && (await zoomIn.getAttribute('aria-disabled')) !== 'true'; i++) {
    await page.keyboard.press('+');
    await page.waitForTimeout(300);
  }
  await expect(zoomIn).toBeDisabled();
  expect(await zoomOf(page)).toBeGreaterThan(50);
});

test('the claim view switches the map and its note', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  const map = await openMap(page, '/en/countries/ukraine/');
  const before = await highlighted(page);
  expect(before).toBeGreaterThan(0.05);
  const note = map.locator('[data-map-note]');
  await expect(note).toHaveText('Boundaries as administered on the ground.');
  await expect(map).toHaveAttribute('data-view', 'default');

  const claim = page.waitForResponse((r) => r.url().endsWith('/maps/ukraine.claim.json'));
  await page.getByText('As claimed by Ukraine').click();
  await claim;
  await expect(note).toContainText('Crimea');
  await expect(map).toHaveAttribute('data-view', 'claim');
  await expect(map).toHaveAttribute('data-state', 'ready');
  // Crimea joins the highlight.
  expect(await highlighted(page)).toBeGreaterThan(before * 1.01);

  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});

test('if the claim view cannot load, the current view stays', async ({ page }) => {
  await page.route('**/maps/ukraine.claim.json', (route) => route.abort());
  const map = await openMap(page, '/en/countries/ukraine/');

  await page.getByText('As claimed by Ukraine').click();
  await expect(map.locator('[data-map-hint]')).toHaveText('This view could not be loaded.');
  await expect(map.getByRole('radio', { name: 'Default' })).toBeChecked();
  await expect(map.locator('[data-map-note]')).toHaveText(
    'Boundaries as administered on the ground.',
  );
  await expect(map).toHaveAttribute('data-view', 'default');
  await expect(map).toHaveAttribute('data-state', 'ready');
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
  // The message is announced, not drawn over the map.
  await expect(map.getByText('The map could not be loaded.')).toHaveCount(0);
});

test('without a claim, there is no switch', async ({ page }) => {
  const map = await openMap(page, '/en/countries/chile/');
  await expect(map.locator('input[data-map-variant]')).toHaveCount(0);
  await expect(map.getByRole('link', { name: 'Natural Earth' })).toBeVisible();
  await expect(map.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible();
});

test('if the map cannot load, the page still works', async ({ page }) => {
  await page.route('**/maps/**', (route) => route.abort());
  await page.goto('/en/countries/brazil/');
  const map = page.locator('[data-map]');
  await map.scrollIntoViewIfNeeded();
  await expect(map).toHaveAttribute('data-state', 'failed');
  await expect(map.getByText('The map could not be loaded.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Brazil' })).toBeVisible();
});

test('after a failed first load, switching views shows the map', async ({ page }) => {
  await page.route('**/maps/ukraine.json', (route) => route.abort(), { times: 1 });
  await page.goto('/en/countries/ukraine/');
  const map = page.locator('[data-map]');
  await map.scrollIntoViewIfNeeded();
  await expect(map).toHaveAttribute('data-state', 'failed');

  await page.getByText('As claimed by Ukraine').click();
  await expect(map).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
  await expect(map).toHaveAttribute('data-view', 'claim');
  await expect(map).toHaveAttribute('data-zoom', '1.00');
});

test('without WebGL, the map is left out and nothing is downloaded', async ({ page }) => {
  await page.addInitScript(() => {
    const proto = HTMLCanvasElement.prototype;
    const original = Object.getOwnPropertyDescriptor(proto, 'getContext')!.value as (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) => unknown;
    Object.defineProperty(proto, 'getContext', {
      value(this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        return type.startsWith('webgl') ? null : original.call(this, type, ...rest);
      },
    });
  });
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('/en/countries/brazil/');
  await page.mouse.wheel(0, 3000);
  await page.waitForTimeout(500);
  await expect(page.locator('[data-map]')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Brazil' })).toBeVisible();
  expect(requests.filter((u) => u.includes('/maps/') || /maplibre/.test(u))).toEqual([]);
});

test('zoom buttons keep focus at their limit', async ({ page }) => {
  await openMap(page, '/en/countries/vatican-city/');
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  await zoomIn.focus();
  for (let i = 0; i < 20 && (await zoomIn.getAttribute('aria-disabled')) !== 'true'; i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
  }
  await expect(zoomIn).toBeDisabled();
  await expect(zoomIn).toBeFocused();
});

test('browser shortcuts pass through while the map has focus', async ({ page }) => {
  const map = await openMap(page, '/en/countries/norway/');
  const stage = page.locator('[data-map-stage]');
  await stage.focus();
  const blocked = await stage.evaluate((el) => {
    return ['ArrowLeft', '+', '-', '0'].flatMap((key) => {
      return [{ ctrlKey: true }, { metaKey: true }, { altKey: true }].map((mods) => {
        const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...mods });
        el.dispatchEvent(e);
        return e.defaultPrevented;
      });
    });
  });
  expect(blocked.every((b) => !b)).toBe(true);
  await expect(map).toHaveAttribute('data-zoom', '1.00');
});

test('the wheel scrolls the page unless Ctrl is held', async ({ page }) => {
  await openMap(page, '/en/countries/norway/');
  const box = (await page.locator('[data-map-stage]').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 200);
  await expect(
    page.getByText('Use Ctrl + scroll (⌘ + scroll on a Mac) to zoom the map'),
  ).toBeVisible();
  expect(await zoomOf(page)).toBeCloseTo(1, 1);

  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -200);
  await page.keyboard.up('Control');
  await expect.poll(() => zoomOf(page)).toBeGreaterThan(1.2);
});

test('a view picked while the map loads is shown once it is ready', async ({ page }) => {
  await page.route('**/maps/ukraine.json', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/en/countries/ukraine/');
  const map = page.locator('[data-map]');
  await map.scrollIntoViewIfNeeded();
  await expect(map.getByText('Loading map…')).toBeVisible();
  await page.getByText('As claimed by Ukraine').click();
  await expect(map).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
  await expect(map).toHaveAttribute('data-view', 'claim');
  await expect(map.getByRole('radio', { name: 'As claimed by Ukraine' })).toBeChecked();
});

test('a claim view that loads on a second try clears its error', async ({ page }) => {
  await page.route('**/maps/ukraine.claim.json', (route) => route.abort(), { times: 1 });
  const map = await openMap(page, '/en/countries/ukraine/');
  const status = map.locator('[data-map-status]');
  await page.getByText('As claimed by Ukraine').click();
  await expect(status).toHaveText('This view could not be loaded.');
  await page.getByText('As claimed by Ukraine').click();
  await expect(map).toHaveAttribute('data-view', 'claim');
  await expect(status).toHaveText('');
});

test('tiles that fail to load leave the rest of the map working', async ({ page }) => {
  await page.route('**/maps/tiles/**', (route) => route.abort());
  const map = await openMap(page, '/en/countries/ireland/');
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
  await expect(map.getByText('The map could not be loaded.')).toHaveCount(0);
});

test('Ctrl + wheel stops at the same zoom-out limit as the buttons', async ({ page }) => {
  await openMap(page, '/en/countries/norway/');
  const stage = page.locator('[data-map-stage]');
  await stage.focus();
  for (let i = 0; i < 10; i++) await page.keyboard.press('-');
  const zoomOut = page.getByRole('button', { name: 'Zoom out' });
  await expect(zoomOut).toBeDisabled({ timeout: 10_000 });
  await page.waitForTimeout(500);
  const limit = await zoomOf(page);

  const box = (await stage.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.down('Control');
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 400);
  await page.keyboard.up('Control');
  await page.waitForTimeout(800);
  expect(await zoomOf(page)).toBeGreaterThan(limit * 0.95);
  await expect(zoomOut).toBeDisabled();
});
