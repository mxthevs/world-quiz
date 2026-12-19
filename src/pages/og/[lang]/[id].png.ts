import path from 'node:path';
import type { APIRoute, GetStaticPaths } from 'astro';
import { ENTITIES, getEntity } from '@/data/dataset';
import { localeData } from '@/data/static';
import { LOCALES, PATH_PREFIX, localeFromPrefix, t } from '@/i18n';
import { renderEntityCard } from '@/og/render';

export const getStaticPaths: GetStaticPaths = () => {
  return LOCALES.flatMap((l) => {
    return ENTITIES.map((e) => ({ params: { lang: PATH_PREFIX[l], id: e.id } }));
  });
};

export const GET: APIRoute = async ({ params }) => {
  const locale = localeFromPrefix(params.lang)!;
  const e = getEntity(params.id!);
  const n = localeData(locale).entities[e.id]!;
  const m = t(locale);
  const png = await renderEntityCard({
    name: n.name,
    subtitle: `${m.regions[e.continent]}, ${e.category === 'territory' && e.territoryType ? m.territoryTypes[e.territoryType] : m.categoriesShort[e.category]}`,
    flagFile: path.join(process.cwd(), 'public', 'flags', `${e.id}.svg`),
  });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
