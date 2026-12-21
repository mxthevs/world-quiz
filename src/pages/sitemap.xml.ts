// Sitemap of the indexable pages, with hreflang alternates for each locale.
// History is user-specific (noindex) and is left out, and so are per-date daily URLs.
import type { APIRoute } from 'astro';
import { ENTITIES } from '@/data/dataset';
import { localeData } from '@/data/static';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/i18n';
import { routes } from '@/i18n/routes';

type Alternates = Record<Locale, string>;

const XML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};
const escapeXml = (s: string) => s.replace(/[&<>"']/g, (c) => XML_ENTITIES[c]!);

function pages(): Alternates[] {
  const perLocale = (path: (l: Locale) => string) => {
    return Object.fromEntries(LOCALES.map((l) => [l, path(l)])) as Alternates;
  };
  return [
    perLocale(routes.home),
    perLocale(routes.play),
    // Only the daily page itself: every date shares its HTML and canonical URL.
    perLocale((l) => routes.daily(l)),
    perLocale(routes.countries),
    ...ENTITIES.map((e) => perLocale((l) => routes.country(l, localeData(l).entities[e.id]!.slug))),
  ];
}

export const GET: APIRoute = ({ site }) => {
  const abs = (path: string) => escapeXml(new URL(path, site).href);
  const urls = pages().flatMap((alternates) => {
    const links = [
      ...LOCALES.map(
        (l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${abs(alternates[l])}"/>`,
      ),
      `<xhtml:link rel="alternate" hreflang="x-default" href="${abs(alternates[DEFAULT_LOCALE])}"/>`,
    ].join('');
    return LOCALES.map((l) => `<url><loc>${abs(alternates[l])}</loc>${links}</url>`);
  });
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
  ].join('\n');
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
