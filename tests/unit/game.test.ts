import { describe, expect, it } from 'vitest';
import { ENTITIES } from '@/data/dataset';
import {
  abandonGame,
  answerCorrect,
  createGame,
  currentQuestion,
  skipQuestion,
  startGame,
  summarize,
} from '@/domain/game';
import { eligibleEntities, type GameConfig } from '@/domain/config';
import { shuffle } from '@/domain/rng';

const full: GameConfig = { mode: 'flag', scope: 'countries', region: 'world', length: 'full' };

function play(cfg: GameConfig, seed: number, skipEvery = 0) {
  let s = startGame(createGame(ENTITIES, cfg, seed), 0);
  const seen: string[] = [];
  let t = 0;
  while (s.status === 'playing') {
    seen.push(currentQuestion(s)!);
    t += 1000;
    s = skipEvery && seen.length % skipEvery === 0 ? skipQuestion(s, t) : answerCorrect(s, t);
  }
  return { s, seen };
}

describe('game engine', () => {
  it('countries scope has 197 entities', () => {
    expect(eligibleEntities(ENTITIES, full)).toHaveLength(197);
  });
  it('never repeats questions and covers the whole set', () => {
    const { s, seen } = play(full, 42);
    expect(s.status).toBe('finished');
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.length).toBe(197);
  });
  it('the same seed yields the same order; different seeds, different orders', () => {
    const a = createGame(ENTITIES, full, 1).order;
    const b = createGame(ENTITIES, full, 1).order;
    const c = createGame(ENTITIES, full, 2).order;
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(a[0]).not.toBe(c[0]);
  });
  it('the first question varies between games', () => {
    const firsts = new Set(
      Array.from({ length: 50 }, (_, i) => createGame(ENTITIES, full, i * 7919).order[0]),
    );
    expect(firsts.size).toBeGreaterThan(30);
  });
  it('a quick game has 20 questions', () => {
    expect(createGame(ENTITIES, { ...full, length: 'quick' }, 3).order).toHaveLength(20);
  });
  it('summarizes correct answers, skips and times', () => {
    const { s } = play({ ...full, length: 'quick' }, 5, 4);
    const r = summarize(s);
    expect(r.correct + r.skipped).toBe(20);
    expect(r.skipped).toBe(5);
    expect(r.totalMs).toBe(20000);
    expect(r.avgMs).toBe(1000);
    expect(r.completed).toBe(true);
  });
  it('an abandoned game is not completed', () => {
    let s = startGame(createGame(ENTITIES, full, 9), 0);
    s = answerCorrect(s, 500);
    s = abandonGame(s, 900);
    const r = summarize(s);
    expect(r.completed).toBe(false);
    expect(r.answered).toBe(1);
  });
  it('filters by region and eligibility', () => {
    const cap = eligibleEntities(ENTITIES, { mode: 'capital', scope: 'all', region: 'world' });
    expect(cap.find((e) => e.id === 'antarctica')).toBeUndefined();
    const eu = eligibleEntities(ENTITIES, { mode: 'flag', scope: 'countries', region: 'europe' });
    expect(eu.every((e) => e.continent === 'europe')).toBe(true);
    const terr = eligibleEntities(ENTITIES, {
      mode: 'silhouette',
      scope: 'territories',
      region: 'world',
    });
    expect(terr.every((e) => e.category === 'territory')).toBe(true);
  });
  it('shuffle is a permutation', () => {
    const xs = Array.from({ length: 100 }, (_, i) => i);
    expect([...shuffle(xs, 123)].sort((a, b) => a - b)).toEqual(xs);
  });
});
