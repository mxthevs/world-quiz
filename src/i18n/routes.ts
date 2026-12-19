// Internal URL building (honors the site's `base`).

import type { Locale } from './locales';
import { PATH_PREFIX, SEGMENTS } from './locales';

export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export const routes = {
  home: (l: Locale) => withBase(`/${PATH_PREFIX[l]}/`),
  countries: (l: Locale) => withBase(`/${PATH_PREFIX[l]}/${SEGMENTS[l].countries}/`),
  country: (l: Locale, slug: string) => {
    return withBase(`/${PATH_PREFIX[l]}/${SEGMENTS[l].countries}/${slug}/`);
  },
  history: (l: Locale) => withBase(`/${PATH_PREFIX[l]}/${SEGMENTS[l].history}/`),
};
