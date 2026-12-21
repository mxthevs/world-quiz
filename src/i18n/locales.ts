// Supported locales. To add a locale:
//   1. add it to LOCALES and PATH_PREFIX/SEGMENTS/LOCALE_LABEL/LOCALE_FLAG below;
//   2. create src/i18n/messages/<locale>.ts;
//   3. generate src/data/generated/i18n/<locale>.json in the data pipeline.

export const LOCALES = ['pt-BR', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

/** URL prefix of each locale. */
export const PATH_PREFIX: Record<Locale, string> = { 'pt-BR': 'pt', en: 'en' };

/** Localized URL segments. */
export const SEGMENTS: Record<
  Locale,
  { countries: string; history: string; play: string; daily: string }
> = {
  'pt-BR': { countries: 'paises', history: 'historico', play: 'jogar', daily: 'diario' },
  en: { countries: 'countries', history: 'history', play: 'play', daily: 'daily' },
};

/** Locale name in its own language (switcher). */
export const LOCALE_LABEL: Record<Locale, string> = { 'pt-BR': 'Português', en: 'English' };

/** Dataset entity whose flag represents each locale in the switcher. */
export const LOCALE_FLAG: Record<Locale, string> = { 'pt-BR': 'brazil', en: 'united-kingdom' };

export function localeFromPrefix(prefix: string | undefined): Locale | null {
  return LOCALES.find((l) => PATH_PREFIX[l] === prefix) ?? null;
}

/** Picks the locale from the browser preferences. */
export function detectLocale(languages: readonly string[]): Locale {
  for (const lang of languages) {
    const l = lang.toLowerCase();
    if (l.startsWith('pt')) return 'pt-BR';
    if (l.startsWith('en')) return 'en';
  }
  return DEFAULT_LOCALE;
}
