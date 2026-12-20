import { expect, test, type Page } from '@playwright/test';

const meta = (page: Page, selector: string) => {
  return page.locator(`head ${selector}`).getAttribute('content');
};

test('root page carries the home metadata for crawlers', async ({ request }) => {
  // Crawlers do not run the redirect script, so read the raw HTML.
  const html = await (await request.get('/')).text();
  expect(html).toContain(
    '<title>World Quiz: Guess Countries by Flag, Silhouette and Capital</title>',
  );
  expect(html).toMatch(/<meta name="description" content="[^"]{50,}"/);
  expect(html).toMatch(/<meta property="og:image" content="[^"]+\/og\/en\.png"/);
  expect(html).toMatch(/<link rel="canonical" href="[^"]+\/en\/"/);
  expect(html).toMatch(/hreflang="x-default" href="[^"]+\/en\/"/);
});

test('country page has a localized title, description and preview', async ({ page }) => {
  await page.goto('/pt/paises/brasil/');
  await expect(page).toHaveTitle('Brasil: bandeira, capital e curiosidades | World Quiz');
  const description = await meta(page, 'meta[name="description"]');
  expect(description).toContain('Brasil (América do Sul)');
  expect(description).toContain('Brasília');
  expect(await meta(page, 'meta[property="og:description"]')).toBe(description);
  expect(await meta(page, 'meta[property="og:image"]')).toMatch(/\/og\/pt\/brazil\.png$/);
  expect(await meta(page, 'meta[property="og:locale"]')).toBe('pt_BR');
  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(jsonLd!)).toMatchObject({ '@type': 'BreadcrumbList' });
});

test('history is kept out of search results', async ({ page }) => {
  await page.goto('/en/history/');
  expect(await meta(page, 'meta[name="robots"]')).toBe('noindex');
});

test('robots.txt and sitemap.xml list the indexable pages', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toMatch(/^Sitemap: \S+\/sitemap\.xml$/m);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('/pt/paises/brasil/</loc>');
  expect(sitemap).toMatch(/hreflang="en" href="[^"]+\/en\/countries\/brazil\/"/);
  expect(sitemap).not.toContain('/history/');
});
