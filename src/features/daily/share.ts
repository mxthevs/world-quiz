// Share texts. Daily results show how it went as emoji rows, without giving
// the answers away; a friend challenge gives the score to beat.

import type { GameConfig } from '@/domain/config';
import type { GameSummary } from '@/domain/game';
import { formatDuration, type Locale, type Messages } from '@/i18n';
import type { DailyResult } from '@/storage/repository';
import { describeConfig } from '../shared/describe';
import { formatDay } from './dates';

const EMOJI = { correct: '🟩', skipped: '🟨', none: '⬛' } as const;

const emojiRow = (r: DailyResult) => r.outcomes.map((o) => EMOJI[o ?? 'none']).join('');

/** One challenge. */
export function shareText(m: Messages, locale: Locale, r: DailyResult, url: string): string {
  return [
    `${m.app.name} · ${m.modes[r.mode].name} · ${formatDay(locale, r.date)}`,
    emojiRow(r),
    `${r.correct}/${r.total} · ${formatDuration(r.totalMs)}`,
    url,
  ].join('\n');
}

export interface DayTotal {
  correct: number;
  total: number;
  totalMs: number;
}

export function dayTotal(results: readonly DailyResult[]): DayTotal {
  return results.reduce(
    (sum, r) => ({
      correct: sum.correct + r.correct,
      total: sum.total + r.total,
      totalMs: sum.totalMs + r.totalMs,
    }),
    { correct: 0, total: 0, totalMs: 0 },
  );
}

/** A whole day: one row per challenge and the total. */
export function dayShareText(
  m: Messages,
  locale: Locale,
  date: string,
  results: readonly DailyResult[],
  url: string,
): string {
  const { correct, total, totalMs } = dayTotal(results);
  return [
    `${m.app.name} · ${m.daily.title} · ${formatDay(locale, date)}`,
    ...results.map((r) => `${emojiRow(r)} ${r.correct}/${r.total} ${m.modes[r.mode].name}`),
    `${correct}/${total} · ${formatDuration(totalMs)}`,
    url,
  ].join('\n');
}

/** A friend challenge: a finished free-play game to beat. */
export function challengeText(
  m: Messages,
  config: GameConfig,
  result: Pick<GameSummary, 'correct' | 'total' | 'totalMs'>,
  url: string,
): string {
  return [
    `${m.app.name} · ${m.modes[config.mode].name} · ${describeConfig(m, config)}`,
    m.challenge.shareText(`${result.correct}/${result.total}`, formatDuration(result.totalMs)),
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
