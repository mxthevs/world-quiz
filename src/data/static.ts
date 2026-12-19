// Synchronous access to localized names, for build-time use (Astro pages).
// Interactive components use loadLocaleData(), which loads on demand.
import en from './generated/i18n/en.json';
import ptBR from './generated/i18n/pt-BR.json';
import type { LocaleData } from './types';
import type { Locale } from '@/i18n/locales';

const DATA: Record<Locale, LocaleData> = { en: en, 'pt-BR': ptBR };

export function localeData(locale: Locale): LocaleData {
  return DATA[locale];
}
