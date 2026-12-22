// Daily challenge streak and statistics, computed from the official results.
// Pure: "today" is always passed in.

import { DAILY_SIZE, addDays, dailyKey } from './daily';

/** Days played in a streak to earn a freeze. */
export const FREEZE_EVERY = 7;
/** Freezes a player can hold; earning more does nothing. */
export const MAX_FREEZES = 2;

/** First day of each streak tier after the neutral one, from cold to hot. */
const TIER_STARTS = [3, 7, 14, 30, 100];

/** Tier of a streak length, for its color: 0 (neutral) to 5 (hottest). */
export function streakTier(streak: number): number {
  return TIER_STARTS.filter((start) => streak >= start).length;
}

/** The fields of an official daily result the statistics need. */
export interface DailyResultLike {
  date: string;
  correct: number;
  total: number;
  totalMs: number;
  completed: boolean;
  /** End of the attempt (epoch ms). */
  playedAt: number;
  /** Start of the attempt (epoch ms); absent in older results. */
  startedAt?: number;
}

export interface DailyStats {
  /** Official attempts, on any day, including the ones quit. */
  played: number;
  /** Attempts with every answer correct. */
  perfect: number;
  /** Average correct answers per attempt (0 with no attempts). */
  average: number;
  /** Attempts by number of correct answers: index 0 to DAILY_SIZE. */
  distribution: number[];
  /** Days played in a row up to today, or up to yesterday while today is still open.
   * Days covered by a freeze keep it going but do not add to it. */
  currentStreak: number;
  bestStreak: number;
  /** Today already counts for the streak. */
  todayCounts: boolean;
  /** Freezes in stock: each one covers a day with no finished challenge. */
  freezes: number;
  /** A freeze covered yesterday and today is still open. */
  frozen: boolean;
}

/**
 * Whether a result keeps the streak: finished, and started on its own day.
 * Playing a past day from the calendar or quitting does not. The start decides,
 * so a run begun just before 00:00 UTC still counts. Older results have no saved
 * start: `playedAt - totalMs` is close, but late if the device slept, because
 * performance.now() may stop meanwhile. A start before the release
 * can only be clock error, so it counts too.
 */
export function countsForStreak(r: DailyResultLike): boolean {
  return r.completed && dailyKey(r.startedAt ?? r.playedAt - r.totalMs) <= r.date;
}

/** `today` is the current UTC day key. One challenge in any mode is enough for a day. */
export function dailyStats(results: readonly DailyResultLike[], today: string): DailyStats {
  const distribution = Array.from({ length: DAILY_SIZE + 1 }, () => 0);
  let correct = 0;
  let perfect = 0;
  const days = new Set<string>();
  for (const r of results) {
    correct += r.correct;
    if (r.correct === r.total) perfect++;
    if (distribution[r.correct] !== undefined) distribution[r.correct]!++;
    if (countsForStreak(r)) days.add(r.date);
  }

  // Walk every day in order: freezes are earned and spent along the way.
  let currentStreak = 0;
  let bestStreak = 0;
  let freezes = 0;
  let frozen = false;
  const first = [...days].sort()[0] ?? today;
  for (let day = first; day <= today; day = addDays(day, 1)) {
    if (days.has(day)) {
      currentStreak++;
      bestStreak = Math.max(bestStreak, currentStreak);
      if (currentStreak % FREEZE_EVERY === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
      frozen = false;
    } else if (day === today) {
      break; // still open
    } else if (freezes > 0) {
      freezes--;
      frozen = true;
    } else {
      currentStreak = 0;
      frozen = false;
    }
  }

  return {
    played: results.length,
    perfect,
    average: results.length ? correct / results.length : 0,
    distribution,
    currentStreak,
    bestStreak,
    todayCounts: days.has(today),
    freezes,
    frozen,
  };
}
