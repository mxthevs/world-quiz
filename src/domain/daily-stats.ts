// Daily challenge streak and statistics, computed from the official results.
// Pure: "today" is always passed in.

import { DAILY_SIZE, addDays, dailyKey } from './daily';

/** The fields of an official daily result the statistics need. */
export interface DailyResultLike {
  date: string;
  correct: number;
  total: number;
  totalMs: number;
  completed: boolean;
  /** End of the attempt (epoch ms). */
  playedAt: number;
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
  /** Days in a row up to today, or up to yesterday while today is still open. */
  currentStreak: number;
  bestStreak: number;
  /** Today already counts for the streak. */
  todayCounts: boolean;
}

/**
 * Whether a result keeps the streak: finished, and started on its own day.
 * Playing a past day from the calendar or quitting does not. The start decides,
 * so a run begun just before 00:00 UTC still counts. A start before the release
 * can only be clock error, so it counts too.
 */
export function countsForStreak(r: DailyResultLike): boolean {
  return r.completed && dailyKey(r.playedAt - r.totalMs) <= r.date;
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

  let bestStreak = 0;
  for (const day of days) {
    if (days.has(addDays(day, -1))) continue; // not the start of a streak
    let length = 1;
    while (days.has(addDays(day, length))) length++;
    bestStreak = Math.max(bestStreak, length);
  }

  const todayCounts = days.has(today);
  let currentStreak = 0;
  for (let d = todayCounts ? today : addDays(today, -1); days.has(d); d = addDays(d, -1)) {
    currentStreak++;
  }

  return {
    played: results.length,
    perfect,
    average: results.length ? correct / results.length : 0,
    distribution,
    currentStreak,
    bestStreak,
    todayCounts,
  };
}
