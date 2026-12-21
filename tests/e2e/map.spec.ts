import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Opens a details page and waits for its map. */
async function openMap(page: Page, path: string) {
  await page.goto(path);
  const map = page.locator('[data-map]');
  await map.scrollIntoViewIfNeeded();
  await expect(map).toHaveAttribute('data-state', 'ready');
  return map;
}

const zoomOf = async (page: Page) => {
  return Number(await page.locator('[data-map]').getAttribute('data-zoom'));
};

test('map zooms with the buttons and the keyboard, and resets', async ({ page }) => {
  await openMap(page, '/en/countries/norway/');
  const stage = page.getByRole('application', { name: 'Map showing where Norway is' });
  await expect(stage.locator('svg .map-target')).toHaveCount(1);
  expect(await zoomOf(page)).toBeCloseTo(1, 1);

  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(() => zoomOf(page)).toBeGreaterThan(1.5);

  await stage.focus();
  await page.keyboard.press('+');
  await expect.poll(() => zoomOf(page)).toBeGreaterThan(2.5);
  // From 3× closer than the start the finer level is loaded and drawn.
  await page.keyboard.press('+');
  await expect(stage.locator('g.map-level[data-level="1"]')).toHaveCount(1);

  await page.keyboard.press('0');
  await expect.poll(() => zoomOf(page)).toBeCloseTo(1, 1);
  await page.getByRole('button', { name: 'Zoom out' }).click();
  await expect.poll(() => zoomOf(page)).toBeLessThan(1);
});

test('a microstate zooms in to its OpenStreetMap outline, up to the zoom cap', async ({ page }) => {
  await openMap(page, '/en/countries/vatican-city/');
  await expect(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible();
  // At the start it is a ring marker; the glow and edge are hidden.
  await expect(page.locator('.map-marker')).toHaveCount(1);
  const reveal = () => {
    return page.locator('[data-map-stage] svg').evaluate((svg) => {
      return Number((svg as SVGSVGElement).style.getPropertyValue('--map-reveal'));
    });
  };
  expect(await reveal()).toBe(0);

  // Zoom in with the keyboard until the cap: the zoom-in button then turns off.
  const stage = page.locator('[data-map-stage]');
  await stage.focus();
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('+');
    await page.waitForTimeout(220);
  }
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeDisabled();
  expect(await zoomOf(page)).toBeGreaterThan(50);
  await expect.poll(reveal).toBe(1);
});

test('the claim view switches the map and its note', async ({ page }) => {
  const map = await openMap(page, '/en/countries/ukraine/');
  const note = map.locator('[data-map-note]');
  await expect(note).toHaveText('Boundaries as administered on the ground.');
  const before = await map.locator('.map-target').first().getAttribute('d');

  const claim = page.waitForResponse((r) => r.url().endsWith('/maps/ukraine.claim.svg'));
  await page.getByText('As claimed by Ukraine').click();
  await claim;
  await expect(note).toContainText('Crimea');
  await expect(map).toHaveAttribute('data-state', 'ready');
  await expect.poll(() => map.locator('.map-target').first().getAttribute('d')).not.toBe(before);

  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});

test('if the claim view cannot load, the current view stays', async ({ page }) => {
  await page.route('**/maps/ukraine.claim.svg', (route) => route.abort());
  const map = await openMap(page, '/en/countries/ukraine/');
  const before = await map.locator('.map-target').first().getAttribute('d');

  await page.getByText('As claimed by Ukraine').click();
  await expect(map.locator('[data-map-hint]')).toHaveText('This view could not be loaded.');
  await expect(map.getByRole('radio', { name: 'Default' })).toBeChecked();
  await expect(map.locator('[data-map-note]')).toHaveText(
    'Boundaries as administered on the ground.',
  );
  await expect(map).toHaveAttribute('data-state', 'ready');
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
  // The message is announced, not drawn over the map.
  await expect(map.getByText('The map could not be loaded.')).toHaveCount(0);
  expect(await map.locator('.map-target').first().getAttribute('d')).toBe(before);
});

test('without a claim, there is no switch and no OpenStreetMap credit', async ({ page }) => {
  const map = await openMap(page, '/en/countries/chile/');
  await expect(map.locator('input[data-map-variant]')).toHaveCount(0);
  await expect(map.getByRole('link', { name: 'Natural Earth' })).toBeVisible();
  await expect(map.getByRole('link', { name: '© OpenStreetMap contributors' })).toHaveCount(0);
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

test('after a failed first load, switching views shows the whole map', async ({ page }) => {
  await page.route('**/maps/ukraine.svg', (route) => route.abort());
  await page.goto('/en/countries/ukraine/');
  const map = page.locator('[data-map]');
  await map.scrollIntoViewIfNeeded();
  await expect(map).toHaveAttribute('data-state', 'failed');

  await page.getByText('As claimed by Ukraine').click();
  await expect(map).toHaveAttribute('data-state', 'ready');
  await expect(map).toHaveAttribute('data-zoom', '1.00');
});

test('zoom buttons keep focus at their limit', async ({ page }) => {
  await openMap(page, '/en/countries/vatican-city/');
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  await zoomIn.focus();
  for (let i = 0; i < 20 && (await zoomIn.getAttribute('aria-disabled')) !== 'true'; i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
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
  await expect(page.locator('[data-map-hint]')).toHaveCSS('opacity', '1');
  expect(await zoomOf(page)).toBeCloseTo(1, 1);

  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -200);
  await page.keyboard.up('Control');
  await expect.poll(() => zoomOf(page)).toBeGreaterThan(1.2);
});
