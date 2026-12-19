import en, { type Messages } from './messages/en';
import ptBR from './messages/pt-BR';
import type { Locale } from './locales';

const MESSAGES: Record<Locale, Messages> = { en, 'pt-BR': ptBR };

export function t(locale: Locale): Messages {
  return MESSAGES[locale];
}

export type { Messages };
export * from './locales';

/** Formats ms as m:ss.cc (or h:mm:ss.cc). E.g. 83456 → "1:23.45". */
export function formatDuration(ms: number): string {
  const totalCs = Math.floor(Math.max(0, ms) / 10);
  const cs = totalCs % 100;
  const totalS = Math.floor(totalCs / 100);
  const s = totalS % 60;
  const totalM = Math.floor(totalS / 60);
  const m = totalM % 60;
  const h = Math.floor(totalM / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}.${pad(cs)}` : `${m}:${pad(s)}.${pad(cs)}`;
}

export function formatNumber(locale: Locale, n: number, opts?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(locale, opts).format(n);
}

export function formatDate(locale: Locale, epoch: number): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(epoch);
}

/** Locale-aware name comparison (diacritics, etc.). */
export function collator(locale: Locale): Intl.Collator {
  return new Intl.Collator(locale, { sensitivity: 'base' });
}
