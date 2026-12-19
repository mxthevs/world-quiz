import { expect, test } from '@playwright/test';

test('service worker installs and activates', async ({ page }) => {
  await page.goto('/en/');
  const state = await page.evaluate(async () => {
    // The page registers the worker on `load`, and a registration can exist before its worker
    // does, so poll for the worker before following its state.
    let worker: ServiceWorker | null = null;
    for (let i = 0; i < 200 && !worker; i++) {
      const reg = await navigator.serviceWorker.getRegistration();
      worker = reg?.installing ?? reg?.waiting ?? reg?.active ?? null;
      if (!worker) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (!worker) return 'missing';
    if (worker.state === 'activated') return worker.state;
    const current = worker;
    return new Promise<string>((resolve) => {
      current.addEventListener('statechange', () => {
        if (current.state === 'activated' || current.state === 'redundant') resolve(current.state);
      });
    });
  });
  // "redundant" means a precached file failed to download.
  expect(state).toBe('activated');
});
