import { describe, expect, it } from 'vitest';
import { MemoryAdapter } from '@/storage/adapter';
import { Repository } from '@/storage/repository';
import { ENTITIES } from '@/data/dataset';
import {
  answerCorrect,
  abandonGame,
  createGame,
  newGame,
  skipQuestion,
  startGame,
  summarize,
  type GameState,
} from '@/domain/game';
import { compareResults } from '@/domain/scoring';
import { dailyConfig, dailyOrder } from '@/domain/daily';

const cfg = { mode: 'flag', scope: 'countries', region: 'europe', length: 'quick' } as const;

function finish(seed: number, stepMs: number, skips: number): GameState {
  let s = startGame(createGame(ENTITIES, cfg, seed), 0);
  let t = 0;
  let i = 0;
  while (s.status === 'playing') {
    t += stepMs;
    s = i++ < skips ? skipQuestion(s, t) : answerCorrect(s, t);
  }
  return s;
}

describe('records', () => {
  it('orders by correct answers, then skips, then time', () => {
    expect(
      compareResults(
        { correct: 10, skipped: 0, totalMs: 9999 },
        { correct: 9, skipped: 0, totalMs: 1 },
      ),
    ).toBeLessThan(0);
    expect(
      compareResults(
        { correct: 10, skipped: 1, totalMs: 1 },
        { correct: 10, skipped: 0, totalMs: 9999 },
      ),
    ).toBeGreaterThan(0);
    expect(
      compareResults(
        { correct: 10, skipped: 0, totalMs: 5 },
        { correct: 10, skipped: 0, totalMs: 6 },
      ),
    ).toBeLessThan(0);
  });

  it('saves history, record and stats', () => {
    const repo = new Repository(new MemoryAdapter());
    const a = finish(1, 2000, 2);
    const r1 = repo.saveGame(a, summarize(a), 'en', 1);
    expect(r1.isNewRecord).toBe(true);
    expect(r1.previousBest).toBeNull();

    const b = finish(2, 3000, 2); // slower
    const r2 = repo.saveGame(b, summarize(b), 'en', 2);
    expect(r2.isNewRecord).toBe(false);

    const c = finish(3, 1000, 0); // better
    const r3 = repo.saveGame(c, summarize(c), 'pt-BR', 3);
    expect(r3.isNewRecord).toBe(true);
    expect(r3.previousBest?.id).toBe(r1.record.id);

    expect(repo.getHistory()).toHaveLength(3);
    expect(repo.getRecord(cfg)?.id).toBe(r3.record.id);
    const stats = repo.getStats().flag!;
    const total = Object.values(stats).reduce((n, s) => n + s.correct + s.skipped, 0);
    expect(total).toBe(60);
  });

  it('saves the time of each question, in whole ms', () => {
    const repo = new Repository(new MemoryAdapter());
    let s = startGame(createGame(ENTITIES, cfg, 1), 0);
    s = answerCorrect(s, 1200.4);
    s = skipQuestion(s, 2000.4);
    s = abandonGame(s, 2500);
    repo.saveGame(s, summarize(s), 'en');
    expect(repo.getHistory()[0]!.times).toEqual([1200, 800]);
  });

  it('records are independent per configuration', () => {
    const repo = new Repository(new MemoryAdapter());
    const a = finish(1, 1000, 0);
    repo.saveGame(a, summarize(a), 'en');
    expect(repo.getRecord({ ...cfg, region: 'asia' })).toBeNull();
    expect(repo.getRecord({ ...cfg, mode: 'capital' })).toBeNull();
  });

  it('a friend challenge goes to history and stats, never to records', () => {
    const repo = new Repository(new MemoryAdapter());
    const a = finish(1, 1000, 0);
    const saved = repo.saveGame(a, summarize(a), 'en', 1, { challenge: true });
    expect(saved).toMatchObject({ isNewRecord: false, previousBest: null });
    expect(repo.getRecords()).toEqual({});
    expect(repo.getHistory()[0]!.challenge).toBe(true);
    expect(Object.keys(repo.getStats().flag!)).toHaveLength(20);
  });

  it('an abandoned game never becomes a record', () => {
    const repo = new Repository(new MemoryAdapter());
    let s = startGame(createGame(ENTITIES, cfg, 1), 0);
    s = answerCorrect(s, 100);
    s = { ...s, status: 'abandoned', finishedAt: 200 };
    expect(repo.saveGame(s, summarize(s), 'en').isNewRecord).toBe(false);
    expect(repo.getRecord(cfg)).toBeNull();
    expect(repo.getHistory()).toHaveLength(1);
  });

  it('settings persist and ignore invalid values', () => {
    const store = new MemoryAdapter();
    store.set('wq:v1:settings', { theme: 'neon', lastConfig: { mode: 'x' } });
    const repo = new Repository(store);
    expect(repo.getSettings().theme).toBeNull();
    expect(repo.getSettings().lastConfig).toBeNull();
    repo.updateSettings({ theme: 'dark', sound: true });
    expect(new Repository(store).getSettings()).toMatchObject({ theme: 'dark', sound: true });
  });

  it('saving other settings does not pin a theme over the system preference', () => {
    const store = new MemoryAdapter();
    const repo = new Repository(store);
    repo.updateSettings({ sound: true });
    expect(store.get<{ theme: unknown }>('wq:v1:settings')?.theme).toBeNull();
    repo.updateSettings({ theme: 'light' });
    expect(repo.getSettings().theme).toBe('light');
  });
});

describe('daily challenges', () => {
  const date = '2027-01-05';
  const order = dailyOrder(ENTITIES, 'flag', 11);
  const run = (answers: number, abandon = false) => {
    let s = startGame(newGame(dailyConfig('flag'), 11, order, date), 0);
    for (let i = 0; i < answers; i++)
      s = i % 3 === 2 ? skipQuestion(s, i + 1) : answerCorrect(s, i + 1);
    return abandon ? abandonGame(s, answers + 1) : s;
  };

  it('the first saved run is official; later runs are practice', () => {
    const repo = new Repository(new MemoryAdapter());
    repo.saveDailyRun({
      date,
      mode: 'flag',
      order,
      results: [],
      startedAt: 0,
      questionStartedAt: 0,
    });
    const a = run(10);
    const first = repo.saveGame(a, summarize(a), 'en', 100);
    expect(first.daily?.official).toBe(true);
    expect(first.record.daily).toBe(date);
    expect(first.record.practice).toBeUndefined();
    expect(repo.getDailyRun()).toBeNull();
    const result = repo.getDailyResult(date, 'flag')!;
    expect(result).toMatchObject({ date, mode: 'flag', order, completed: true, total: 10 });
    expect(result.outcomes.filter((o) => o === 'skipped')).toHaveLength(3);

    const b = run(10);
    const second = repo.saveGame(b, summarize(b), 'en', 200);
    expect(second.daily?.official).toBe(false);
    expect(second.daily?.result.playedAt).toBe(100);
    expect(second.record.practice).toBe(true);
    expect(repo.getHistory()).toHaveLength(2);
  });

  it('keeps the server start of the run in progress, only for the same challenge', () => {
    const save = (mode: 'flag' | 'capital') => {
      const repo = new Repository(new MemoryAdapter());
      const start = { startedAt: 0, questionStartedAt: 0, serverStartedAt: 42 };
      repo.saveDailyRun({ date, mode, order, results: [], ...start });
      const a = run(10);
      repo.saveGame(a, summarize(a), 'en', 100);
      return repo.getDailyResult(date, 'flag')!.startedAt;
    };
    expect(save('flag')).toBe(42);
    expect(save('capital')).toBeUndefined();
  });

  it('never creates records', () => {
    const repo = new Repository(new MemoryAdapter());
    const a = run(10);
    expect(repo.saveGame(a, summarize(a), 'en').isNewRecord).toBe(false);
    expect(repo.getRecords()).toEqual({});
  });

  it('a quit run is official; its counts match the live results', () => {
    const repo = new Repository(new MemoryAdapter());
    const a = run(4, true); // correct, correct, skipped, correct, then quit
    const live = summarize(a);
    repo.saveGame(a, live, 'en');
    const result = repo.getDailyResult(date, 'flag')!;
    expect(result.completed).toBe(false);
    expect(result).toMatchObject({ correct: live.correct, skipped: live.skipped, total: 10 });
    expect(result.skipped).toBe(1);
    expect(result.outcomes.slice(2, 5)).toEqual(['skipped', 'correct', null]);
    expect(result.times).toEqual([1, 1, 1, 1, null, null, null, null, null, null]);
  });

  it('clearing the history keeps daily results, so a replay stays practice', () => {
    const repo = new Repository(new MemoryAdapter());
    const a = run(10);
    repo.saveGame(a, summarize(a), 'en');
    const official = repo.getDailyResult(date, 'flag');
    repo.clearAll();
    expect(repo.getHistory()).toEqual([]);
    expect(repo.getDailyResult(date, 'flag')).toEqual(official);
    const b = run(10);
    expect(repo.saveGame(b, summarize(b), 'en').daily?.official).toBe(false);
  });
});
