import path from 'node:path';
import type { APIRoute, GetStaticPaths } from 'astro';
import { LOCALES, PATH_PREFIX, localeFromPrefix, t } from '@/i18n';
import { renderHomeCard } from '@/og/render';

/** Recognizable flags from every inhabited continent, shown on the home card. */
const FLAGS = [
  'brazil',
  'japan',
  'canada',
  'south-africa',
  'india',
  'germany',
  'mexico',
  'australia',
];

export const getStaticPaths: GetStaticPaths = () => {
  return LOCALES.map((l) => ({ params: { lang: PATH_PREFIX[l] } }));
};

export const GET: APIRoute = async ({ params }) => {
  const m = t(localeFromPrefix(params.lang)!);
  const png = await renderHomeCard({
    title: m.app.tagline,
    subtitle: m.seo.cardSubtitle,
    flagFiles: FLAGS.map((id) => path.join(process.cwd(), 'public', 'flags', `${id}.svg`)),
  });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
