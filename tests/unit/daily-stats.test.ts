import { addDays } from '@/domain/daily';
import { describe, expect, it } from 'vitest';
import {
  type DailyResultLike,
  countsForStreak,
  dailyStats,
  streakTier,
} from '@/domain/daily-stats';

const at = (iso: string) => Date.parse(iso);

function result(date: string, over: Partial<DailyResultLike> = {}): DailyResultLike {
  return {
    date,
    correct: 8,
    total: 10,
    totalMs: 60_000,
    completed: true,
    playedAt: at(`${date}T12:00:00Z`),
    ...over,
  };
}

describe('countsForStreak', () => {
  it('needs a finished run started on its own day', () => {
    expect(countsForStreak(result('2027-01-05'))).toBe(true);
    expect(countsForStreak(result('2027-01-05', { completed: false }))).toBe(false);
    expect(countsForStreak(result('2027-01-05', { playedAt: at('2027-01-06T00:02:00Z') }))).toBe(
      false,
    );
  });

  it('uses the saved start over the timer, which may stop while the device sleeps', () => {
    const slept = { playedAt: at('2027-01-06T00:12:00Z'), totalMs: 180_000 };
    expect(countsForStreak(result('2027-01-05', slept))).toBe(false);
    const saved = { ...slept, startedAt: at('2027-01-05T23:55:00Z') };
    expect(countsForStreak(result('2027-01-05', saved))).toBe(true);
    const late = { startedAt: at('2027-01-06T00:01:00Z') };
    expect(countsForStreak(result('2027-01-05', late))).toBe(false);
  });

  it('accepts a run that crosses 00:00 UTC, or a clock slightly behind the release', () => {
    expect(countsForStreak(result('2027-01-05', { playedAt: at('2027-01-06T00:00:30Z') }))).toBe(
      true,
    );
    expect(countsForStreak(result('2027-01-05', { playedAt: at('2027-01-05T00:00:30Z') }))).toBe(
      true,
    );
  });
});

describe('dailyStats', () => {
  it('is all zeros with no results', () => {
    expect(dailyStats([], '2027-01-05')).toEqual({
      played: 0,
      perfect: 0,
      average: 0,
      distribution: Array(11).fill(0),
      currentStreak: 0,
      bestStreak: 0,
      todayCounts: false,
      freezes: 0,
      frozen: false,
    });
  });

  it('counts a day once, across months and years', () => {
    const results = [
      result('2027-01-01'),
      result('2026-12-31'),
      result('2027-01-01', { correct: 3 }),
      result('2026-12-30'),
    ];
    expect(dailyStats(results, '2027-01-01')).toMatchObject({
      currentStreak: 3,
      bestStreak: 3,
      todayCounts: true,
    });
  });

  it('keeps the streak until the day after the last one ends', () => {
    const results = [result('2027-01-03'), result('2027-01-04')];
    expect(dailyStats(results, '2027-01-05')).toMatchObject({
      currentStreak: 2,
      todayCounts: false,
    });
    expect(dailyStats(results, '2027-01-06')).toMatchObject({ currentStreak: 0, bestStreak: 2 });
  });

  it('a day played late does not fill a gap, but counts in the totals', () => {
    const results = [
      result('2027-01-03'),
      result('2027-01-04', { playedAt: at('2027-01-05T10:00:00Z'), correct: 10 }),
      result('2027-01-05', { correct: 0, completed: false }),
    ];
    const s = dailyStats(results, '2027-01-05');
    expect(s).toMatchObject({ currentStreak: 0, bestStreak: 1, played: 3, perfect: 1, average: 6 });
    expect(s.distribution).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1]);
  });
});

describe('streak freezes', () => {
  const START = '2027-01-01';
  const day = (n: number) => addDays(START, n);
  /** Finished results on day numbers from START, seen on day `today`. */
  const statsOn = (today: number, played: number[]) => {
    return dailyStats(
      played.map((n) => result(day(n))),
      day(today),
    );
  };
  const range = (from: number, to: number) => {
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  };

  it('earns one every 7 days played, up to 2', () => {
    expect(statsOn(5, range(0, 5)).freezes).toBe(0);
    expect(statsOn(6, range(0, 6)).freezes).toBe(1);
    expect(statsOn(13, range(0, 13)).freezes).toBe(2);
    expect(statsOn(20, range(0, 20)).freezes).toBe(2);
  });

  it('covers a missed day only once it ends, without adding to the streak', () => {
    const played = range(0, 6);
    expect(statsOn(7, played)).toMatchObject({ currentStreak: 7, freezes: 1, frozen: false });
    expect(statsOn(8, played)).toMatchObject({ currentStreak: 7, freezes: 0, frozen: true });
    expect(statsOn(8, [...played, 8])).toMatchObject({
      currentStreak: 8,
      bestStreak: 8,
      freezes: 0,
      frozen: false,
    });
  });

  it('a gap longer than the stock resets the streak and the freezes', () => {
    const played = range(0, 13);
    expect(statsOn(16, played)).toMatchObject({ currentStreak: 14, freezes: 0, frozen: true });
    expect(statsOn(17, played)).toMatchObject({
      currentStreak: 0,
      bestStreak: 14,
      freezes: 0,
      frozen: false,
    });
    expect(statsOn(17, [...played, 17])).toMatchObject({ currentStreak: 1, freezes: 0 });
  });
});

describe('streakTier', () => {
  it('goes from neutral to hottest at 3, 7, 14, 30 and 100 days', () => {
    expect([1, 2, 3, 6, 7, 13, 14, 29, 30, 99, 100, 365].map(streakTier)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5,
    ]);
  });
});
