import { describe, expect, it } from 'vitest';
import { type DailyResultLike, countsForStreak, dailyStats } from '@/domain/daily-stats';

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
