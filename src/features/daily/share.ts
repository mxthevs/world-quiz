// Share text of a daily result: an emoji row that shows how it went without
// giving the answers away.

import { formatDuration, type Locale, type Messages } from '@/i18n';
import type { DailyResult } from '@/storage/repository';
import { formatDay } from './dates';

const EMOJI = { correct: '🟩', skipped: '🟨', none: '⬛' } as const;

export function shareText(m: Messages, locale: Locale, r: DailyResult, url: string): string {
  const row = r.outcomes.map((o) => EMOJI[o ?? 'none']).join('');
  return [
    `${m.app.name} · ${m.modes[r.mode].name} · ${formatDay(locale, r.date)}`,
    row,
    `${r.correct}/${r.total} · ${formatDuration(r.totalMs)}`,
    url,
  ].join('\n');
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Uses the system share sheet where there is one, else the clipboard. */
export async function share(text: string): Promise<ShareOutcome> {
  if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
