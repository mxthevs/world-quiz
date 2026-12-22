// Internal URL building (honors the site's `base`).

import { CHALLENGE_PARAM } from '@/domain/challenge';
import type { QuizMode } from '@/domain/config';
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
  /** Free play, or a friend challenge (encodeChallenge). */
  play: (l: Locale, challenge?: string) => {
    const query = challenge ? `?${CHALLENGE_PARAM}=${encodeURIComponent(challenge)}` : '';
    return withBase(`/${PATH_PREFIX[l]}/${SEGMENTS[l].play}/${query}`);
  },
  /** Daily challenges: the hub (today), one day, or one day's mode. */
  daily: (l: Locale, date?: string, mode?: QuizMode) => {
    const tail = date ? `${date}/${mode ? `${mode}/` : ''}` : '';
    return withBase(`/${PATH_PREFIX[l]}/${SEGMENTS[l].daily}/${tail}`);
  },
};

/**
 * Reads a daily URL path ("/en/daily/2027-01-05/flag/", base path included):
 * the date and mode segments, still unvalidated. Null when it is not a daily path.
 */
export function parseDailyPath(
  l: Locale,
  pathname: string,
): { date: string | null; mode: string | null } | null {
  const root = routes.daily(l);
  if (!pathname.startsWith(root)) return null;
  const [date = null, mode = null] = pathname.slice(root.length).split('/').filter(Boolean);
  return { date, mode };
}
