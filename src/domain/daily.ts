// Daily challenge rules: date keys, release times and question selection.
// Pure: the clock and the seed are always passed in. The seed comes from the
// server (an HMAC of the date with a secret, see worker/index.ts), so future
// days cannot be computed in the browser.

import type { Entity, EntityId } from '@/data/types';
import { type GameConfig, type QuizMode, QUIZ_MODES, eligibleEntities } from './config';
import { seedFromString } from './rng';

/** Questions in a daily challenge. */
export const DAILY_SIZE = 10;

/** Launch date: the first daily challenge. Nothing earlier exists. */
export const DAILY_EPOCH = '2027-01-01';

/** Every daily challenge draws from the same pool. */
export const DAILY_POOL = { scope: 'countries', region: 'world' } as const;

const DAY_MS = 86_400_000;
const KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** UTC date key ('YYYY-MM-DD') of a point in time. */
export function dailyKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/** Start of a day key, in epoch ms (00:00 UTC). */
export function dayStart(key: string): number {
  return Date.parse(`${key}T00:00:00Z`);
}

/** Validates a date key: a real calendar date in 'YYYY-MM-DD' form. */
export function parseDailyKey(s: string | null | undefined): string | null {
  if (!s) return null;
  const m = KEY_RE.exec(s);
  if (!m) return null;
  const t = dayStart(s);
  return Number.isNaN(t) || dailyKey(t) !== s ? null : s;
}

export function isDailyMode(s: string | null | undefined): s is QuizMode {
  return QUIZ_MODES.includes(s as QuizMode);
}

/** Adds whole days to a key (negative to go back). */
export function addDays(key: string, days: number): string {
  return dailyKey(dayStart(key) + days * DAY_MS);
}

/**
 * Adds whole months to a key, keeping the day of the month where it exists
 * and clamping it to the month's last day otherwise (Jan 31 + 1 → Feb 28).
 */
export function addMonths(key: string, months: number): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return dailyKey(Date.UTC(y, m - 1 + months, Math.min(d, lastDay)));
}

/** True when the challenge of `key` exists: on or after launch and not in the future. */
export function isReleased(key: string, nowMs: number): boolean {
  return parseDailyKey(key) !== null && key >= DAILY_EPOCH && dayStart(key) <= nowMs;
}

/** Next 00:00 UTC after `nowMs`, or the launch if it has not happened yet. */
export function nextReleaseAt(nowMs: number): number {
  return Math.max(dayStart(dailyKey(nowMs)) + DAY_MS, dayStart(DAILY_EPOCH));
}

/** The most recent released day, or null before launch. */
export function latestDailyKey(nowMs: number): string | null {
  const today = dailyKey(nowMs);
  return isReleased(today, nowMs) ? today : null;
}

/** Game configuration of a daily challenge (records never use it: see Repository). */
export function dailyConfig(mode: QuizMode): GameConfig {
  return { mode, ...DAILY_POOL, length: 'quick' };
}

/**
 * Picks the day's questions by ranking, not by shuffling the whole pool: each
 * id gets a score from the seed and the id alone, and the lowest scores win.
 * Adding or removing an entity only changes days where it ranks in the top
 * DAILY_SIZE, so past challenges stay as they were.
 */
export function dailyOrder(entities: readonly Entity[], mode: QuizMode, seed: number): EntityId[] {
  const prefix = `${(seed >>> 0).toString(16)}:${mode}:`;
  return eligibleEntities(entities, { mode, ...DAILY_POOL })
    .map((e) => ({ id: e.id, score: seedFromString(prefix + e.id) }))
    .sort((a, b) => a.score - b.score || (a.id < b.id ? -1 : 1))
    .slice(0, DAILY_SIZE)
    .map((x) => x.id);
}

/**
 * True when `order` is a day the current dataset can play in `mode`: DAILY_SIZE
 * distinct ids, each still in the daily pool and eligible for the mode. A day
 * saved before a data change can fail this (an entity removed, or no longer
 * eligible), and must then not be served or played.
 */
export function isPlayableOrder(
  entities: readonly Entity[],
  mode: QuizMode,
  order: readonly unknown[],
): order is EntityId[] {
  const pool = new Set(eligibleEntities(entities, { mode, ...DAILY_POOL }).map((e) => e.id));
  return (
    order.length === DAILY_SIZE &&
    new Set(order).size === DAILY_SIZE &&
    order.every((id) => typeof id === 'string' && pool.has(id))
  );
}

/** Ids of a day as `date:mode` (storage and request keys). */
export function challengeId(date: string, mode: QuizMode): string {
  return `${date}:${mode}`;
}
