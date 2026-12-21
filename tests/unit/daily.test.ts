import { describe, expect, it } from 'vitest';
import { parseChallenge } from '@/data/daily-api';
import { ENTITIES } from '@/data/dataset';
import type { Entity } from '@/data/types';
import { eligibleEntities } from '@/domain/config';
import {
  DAILY_EPOCH,
  DAILY_SIZE,
  addDays,
  addMonths,
  isPlayableOrder,
  dailyKey,
  dailyOrder,
  dayStart,
  isReleased,
  latestDailyKey,
  nextReleaseAt,
  parseDailyKey,
} from '@/domain/daily';
import { answerCorrect, newGame, resumeGame, startGame, summarize } from '@/domain/game';

const at = (iso: string) => Date.parse(iso);

describe('daily dates', () => {
  it('uses UTC days', () => {
    expect(dailyKey(at('2027-03-05T23:59:59.999Z'))).toBe('2027-03-05');
    expect(dailyKey(at('2027-03-06T00:00:00Z'))).toBe('2027-03-06');
    // 21:30 in São Paulo (UTC-3) is already the next day in UTC.
    expect(dailyKey(at('2027-03-05T21:30:00-03:00'))).toBe('2027-03-06');
  });

  it('accepts only real dates', () => {
    expect(parseDailyKey('2027-02-28')).toBe('2027-02-28');
    expect(parseDailyKey('2027-02-29')).toBeNull();
    expect(parseDailyKey('2028-02-29')).toBe('2028-02-29');
    expect(parseDailyKey('2027-13-01')).toBeNull();
    expect(parseDailyKey('2027-1-01')).toBeNull();
    expect(parseDailyKey('today')).toBeNull();
    expect(parseDailyKey(undefined)).toBeNull();
  });

  it('adds months, clamping the day to the target month', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2027-03-31', -1)).toBe('2027-02-28');
    expect(addMonths('2027-12-15', 1)).toBe('2028-01-15');
    expect(addMonths('2027-01-01', -1)).toBe('2026-12-01');
  });

  it('adds days across months and years', () => {
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('releases a day at 00:00 UTC, never before launch', () => {
    expect(isReleased('2027-01-02', at('2027-01-01T23:59:59Z'))).toBe(false);
    expect(isReleased('2027-01-02', at('2027-01-02T00:00:00Z'))).toBe(true);
    expect(isReleased(addDays(DAILY_EPOCH, -1), at('2030-01-01T00:00:00Z'))).toBe(false);
    expect(isReleased('nope', at('2030-01-01T00:00:00Z'))).toBe(false);
  });

  it('knows the next release and the latest day', () => {
    expect(nextReleaseAt(at('2027-05-10T13:00:00Z'))).toBe(at('2027-05-11T00:00:00Z'));
    expect(nextReleaseAt(at('2027-05-10T00:00:00Z'))).toBe(at('2027-05-11T00:00:00Z'));
    // Before launch, the next release is the launch itself.
    expect(nextReleaseAt(at('2026-12-01T10:00:00Z'))).toBe(dayStart(DAILY_EPOCH));
    expect(latestDailyKey(at('2026-12-21T23:59:59Z'))).toBeNull();
    expect(latestDailyKey(at('2026-12-22T00:00:00Z'))).toBe('2026-12-22');
    expect(latestDailyKey(at('2027-01-01T00:00:00Z'))).toBe('2027-01-01');
  });
});

describe('daily selection', () => {
  it('picks DAILY_SIZE distinct countries, the same for the same seed', () => {
    const a = dailyOrder(ENTITIES, 'flag', 123);
    expect(a).toHaveLength(DAILY_SIZE);
    expect(new Set(a).size).toBe(DAILY_SIZE);
    expect(dailyOrder(ENTITIES, 'flag', 123)).toEqual(a);
    expect(dailyOrder(ENTITIES, 'flag', 124)).not.toEqual(a);
    const pool = new Set(
      eligibleEntities(ENTITIES, { mode: 'flag', scope: 'countries', region: 'world' }).map(
        (e) => e.id,
      ),
    );
    expect(a.every((id) => pool.has(id))).toBe(true);
  });

  it('modes with the same seed get different questions', () => {
    expect(dailyOrder(ENTITIES, 'flag', 7)).not.toEqual(dailyOrder(ENTITIES, 'silhouette', 7));
  });

  it('does not depend on the order of the data', () => {
    const reversed = [...ENTITIES].reverse();
    expect(dailyOrder(reversed, 'capital', 99)).toEqual(dailyOrder(ENTITIES, 'capital', 99));
  });

  it('removing an entity outside the top picks changes nothing', () => {
    const order = dailyOrder(ENTITIES, 'flag', 2027);
    const outsider = ENTITIES.find((e) => e.category !== 'territory' && !order.includes(e.id))!;
    const without: Entity[] = ENTITIES.filter((e) => e.id !== outsider.id);
    expect(dailyOrder(without, 'flag', 2027)).toEqual(order);
  });

  it('spreads picks over the pool', () => {
    const seen = new Set<string>();
    for (let s = 0; s < 100; s++) for (const id of dailyOrder(ENTITIES, 'flag', s)) seen.add(id);
    expect(seen.size).toBeGreaterThan(150);
  });
});

describe('resuming a game', () => {
  it('continues from the saved results with the original start time', () => {
    const order = dailyOrder(ENTITIES, 'flag', 5);
    const cfg = { mode: 'flag', scope: 'countries', region: 'world', length: 'quick' } as const;
    let s = startGame(newGame(cfg, 5, order, '2027-01-01'), 0);
    s = answerCorrect(s, 1000);
    s = answerCorrect(s, 3000);
    const resumed = resumeGame(newGame(cfg, 5, order, '2027-01-01'), s.results, -5000, -1000);
    expect(resumed.status).toBe('playing');
    expect(resumed.index).toBe(2);
    expect(resumed.daily).toBe('2027-01-01');
    expect(summarize(answerCorrect(resumed, 0)).correct).toBe(3);
  });

  it('ignores results that do not match the order', () => {
    const order = dailyOrder(ENTITIES, 'flag', 5);
    const cfg = { mode: 'flag', scope: 'countries', region: 'world', length: 'quick' } as const;
    const ready = newGame(cfg, 5, order, '2027-01-01');
    const bad = [{ id: 'nowhere', outcome: 'correct' as const, ms: 1 }];
    expect(resumeGame(ready, bad, 0, 0)).toBe(ready);
  });
});

describe('playable daily orders', () => {
  const order = dailyOrder(ENTITIES, 'flag', 42);
  const swap = (id: string) => [id, ...order.slice(1)];

  it('accepts a computed order', () => {
    expect(isPlayableOrder(ENTITIES, 'flag', order)).toBe(true);
    expect(
      parseChallenge({ date: '2027-02-10', mode: 'flag', order }, '2027-02-10', 'flag'),
    ).toEqual({ date: '2027-02-10', mode: 'flag', order });
  });

  it('rejects unknown, ineligible, out-of-pool and repeated ids', () => {
    expect(isPlayableOrder(ENTITIES, 'flag', swap('no-such-country'))).toBe(false);
    // A territory: in the dataset, outside the countries pool, and without a flag question.
    expect(isPlayableOrder(ENTITIES, 'flag', swap('french-guiana'))).toBe(false);
    expect(isPlayableOrder(ENTITIES, 'flag', swap(order[1]!))).toBe(false);
    expect(isPlayableOrder(ENTITIES, 'flag', order.slice(1))).toBe(false);
  });

  it('the client treats an unplayable id as an outdated page', () => {
    const body = { date: '2027-02-10', mode: 'flag', order: swap('french-guiana') };
    expect(() => parseChallenge(body, '2027-02-10', 'flag')).toThrow(
      expect.objectContaining({ kind: 'outdated' }),
    );
  });
});
