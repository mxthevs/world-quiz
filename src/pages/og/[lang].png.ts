import type { APIRoute, GetStaticPaths } from 'astro';
import { LOCALES, PATH_PREFIX, localeFromPrefix, t } from '@/i18n';
import { renderHomeCard } from '@/og/render';

export const getStaticPaths: GetStaticPaths = () => {
  return LOCALES.map((l) => ({ params: { lang: PATH_PREFIX[l] } }));
};

export const GET: APIRoute = async ({ params }) => {
  const m = t(localeFromPrefix(params.lang)!);
  const png = await renderHomeCard({ title: m.app.tagline, subtitle: m.app.description });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
