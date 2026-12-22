import { describe, expect, it } from 'vitest';
import { ENTITIES } from '@/data/dataset';
import { encodeChallenge, parseChallenge } from '@/domain/challenge';
import type { GameConfig } from '@/domain/config';
import {
  type GameState,
  answerCorrect,
  createGame,
  skipQuestion,
  startGame,
  summarize,
} from '@/domain/game';

const config: GameConfig = {
  mode: 'capital',
  scope: 'all',
  region: 'oceania',
  length: 'quick',
};

function play(seed: number, skips = 2, c = config): GameState {
  let s = startGame(createGame(ENTITIES, c, seed), 0);
  let now = 0;
  while (s.status === 'playing') {
    now += 1234.6;
    s = s.index < skips ? skipQuestion(s, now) : answerCorrect(s, now);
  }
  return s;
}
const link = (s: GameState) => encodeChallenge(s, summarize(s));

describe('challenge links', () => {
  it('give back the same questions and the result to beat', () => {
    for (const seed of [0, 1, 2 ** 32 - 1]) {
      const game = play(seed);
      const parsed = parseChallenge(ENTITIES, link(game));
      expect(parsed).toEqual({
        ok: true,
        challenge: {
          config,
          seed,
          order: game.order,
          target: { correct: 18, skipped: 2, totalMs: Math.round(20 * 1234.6) },
        },
      });
    }
  });

  it('use only characters that need no escaping in a URL', () => {
    const text = link(play(123456789));
    expect(encodeURIComponent(text)).toBe(text);
  });

  it('are outdated when the dataset gives other questions', () => {
    const game = play(7, 0, { ...config, length: 'full' });
    const without = ENTITIES.filter((e) => e.id !== game.order[3]);
    expect(parseChallenge(without, link(game))).toEqual({ ok: false, problem: 'outdated' });
  });

  it('are invalid when malformed or out of range', () => {
    const parts = link(play(5)).split('.');
    const change = (i: number, v: string) => parts.map((p, k) => (k === i ? v : p)).join('.');
    const broken = [
      '',
      'x',
      parts.slice(0, 7).join('.'),
      `${parts.join('.')}.1`,
      change(0, 'anthem'),
      change(2, 'atlantis'),
      change(4, 'zzzzzzz'), // above 32 bits
      change(4, '-1'),
      change(6, '21'), // more than the 20 questions
      change(6, '1e1'),
      change(7, ''),
      change(7, 'zzzzzzzz'),
    ];
    for (const text of broken) {
      expect(parseChallenge(ENTITIES, text), text).toEqual({ ok: false, problem: 'invalid' });
    }
  });
});
