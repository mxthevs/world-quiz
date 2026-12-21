// Date formatting for daily challenges. Day keys are UTC dates, so they are
// always formatted in UTC: local time would put players west of Greenwich a
// day off in the evening.

import { dayStart } from '@/domain/daily';
import type { Locale } from '@/i18n';

/** "Jan 5, 2027" / "5 de jan. de 2027". */
export function formatDay(locale: Locale, key: string, opts?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC', ...opts }).format(
    dayStart(key),
  );
}

/** "January 2027" / "janeiro de 2027", for the month starting at `key`. */
export function formatMonth(locale: Locale, key: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dayStart(key));
}

/** A time of day in the player's own time zone ("9:00 PM"). */
export function formatLocalTime(locale: Locale, epoch: number): string {
  return new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(epoch);
}

/** Countdown text: "5:04:09", or "3 d 5:04:09" when more than a day away. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(total / 86_400);
  const h = Math.floor((total % 86_400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const time = `${h}:${pad(m)}:${pad(s)}`;
  return d > 0 ? `${d} d ${time}` : time;
}
