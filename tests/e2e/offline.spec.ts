import { expect, test } from '@playwright/test';

test('service worker installs and activates', async ({ page }) => {
  await page.goto('/en/');
  // The page registers the worker on `load`; wait until the registration exists.
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration()));
  const state = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const worker = reg?.installing ?? reg?.waiting ?? reg?.active;
    if (!worker) return 'missing';
    if (worker.state === 'activated') return worker.state;
    return new Promise<string>((resolve) => {
      worker.addEventListener('statechange', () => {
        if (worker.state === 'activated' || worker.state === 'redundant') resolve(worker.state);
      });
    });
  });
  // "redundant" means a precached file failed to download.
  expect(state).toBe('activated');
});
