// Game engine: pure functions over an immutable state.
// The clock is injected (`now`, in ms from performance.now()), so the engine is
// deterministic and testable without a DOM.

import type { Entity, EntityId } from '@/data/types';
import { type GameConfig, QUICK_GAME_SIZE, eligibleEntities } from './config';
import { shuffle } from './rng';

export type Outcome = 'correct' | 'skipped';

export interface QuestionResult {
  id: EntityId;
  outcome: Outcome;
  /** Time spent on the question, in ms. */
  ms: number;
}

export type GameStatus = 'ready' | 'playing' | 'finished' | 'abandoned';

export interface GameState {
  config: GameConfig;
  seed: number;
  /** Shuffled question order, fixed at the start. */
  order: EntityId[];
  /** Date key ('YYYY-MM-DD') of a daily challenge; null in free play. */
  daily: string | null;
  index: number;
  results: QuestionResult[];
  status: GameStatus;
  startedAt: number | null;
  questionStartedAt: number | null;
  finishedAt: number | null;
}

/** Question order of a free-play game: the eligible pool, shuffled by the seed. */
export function gameOrder(
  entities: readonly Entity[],
  config: GameConfig,
  seed: number,
): EntityId[] {
  const pool = eligibleEntities(entities, config).map((e) => e.id);
  // Sort before shuffling: the final order depends only on the seed, not on
  // the order of the data file.
  pool.sort();
  const order = shuffle(pool, seed);
  return config.length === 'quick' ? order.slice(0, QUICK_GAME_SIZE) : order;
}

/** A game ready to start, with a fixed question order. */
export function newGame(
  config: GameConfig,
  seed: number,
  order: EntityId[],
  daily: string | null = null,
): GameState {
  return {
    config,
    seed,
    order,
    daily,
    index: 0,
    results: [],
    status: 'ready',
    startedAt: null,
    questionStartedAt: null,
    finishedAt: null,
  };
}

export function createGame(
  entities: readonly Entity[],
  config: GameConfig,
  seed: number,
): GameState {
  return newGame(config, seed, gameOrder(entities, config, seed));
}

export function currentQuestion(s: GameState): EntityId | null {
  return s.status === 'playing' ? (s.order[s.index] ?? null) : null;
}

export function startGame(s: GameState, now: number): GameState {
  if (s.status !== 'ready') return s;
  if (s.order.length === 0) return { ...s, status: 'finished', startedAt: now, finishedAt: now };
  return { ...s, status: 'playing', startedAt: now, questionStartedAt: now };
}

function advance(s: GameState, outcome: Outcome, now: number): GameState {
  const id = currentQuestion(s);
  if (id === null || s.questionStartedAt === null) return s;
  const results = [...s.results, { id, outcome, ms: Math.max(0, now - s.questionStartedAt) }];
  const index = s.index + 1;
  if (index >= s.order.length) {
    return { ...s, results, index, status: 'finished', questionStartedAt: null, finishedAt: now };
  }
  return { ...s, results, index, questionStartedAt: now };
}

/**
 * Rebuilds a game in progress from saved results (a daily run reopened after a
 * reload). `startedAt` and `questionStartedAt` are on the caller's clock.
 */
export function resumeGame(
  ready: GameState,
  results: readonly QuestionResult[],
  startedAt: number,
  questionStartedAt: number,
): GameState {
  if (ready.status !== 'ready') return ready;
  const done = results.slice(0, ready.order.length);
  if (done.some((r, i) => r.id !== ready.order[i])) return ready;
  const index = done.length;
  const finished = index >= ready.order.length;
  return {
    ...ready,
    results: [...done],
    index,
    status: finished ? 'finished' : 'playing',
    startedAt,
    questionStartedAt: finished ? null : questionStartedAt,
    finishedAt: finished ? questionStartedAt : null,
  };
}

export const answerCorrect = (s: GameState, now: number) => advance(s, 'correct', now);
export const skipQuestion = (s: GameState, now: number) => advance(s, 'skipped', now);

export function abandonGame(s: GameState, now: number): GameState {
  if (s.status !== 'playing') return s;
  return { ...s, status: 'abandoned', finishedAt: now, questionStartedAt: null };
}

export function elapsedMs(s: GameState, now: number): number {
  if (s.startedAt === null) return 0;
  return Math.max(0, (s.finishedAt ?? now) - s.startedAt);
}

export interface GameSummary {
  correct: number;
  skipped: number;
  /** Total questions in the game (includes unanswered ones, if abandoned). */
  total: number;
  answered: number;
  /** Correct / total, from 0 to 1. */
  accuracy: number;
  totalMs: number;
  /** Average time per answered question (correct or skipped). */
  avgMs: number;
  completed: boolean;
}

export function summarize(s: GameState): GameSummary {
  const correct = s.results.filter((r) => r.outcome === 'correct').length;
  const skipped = s.results.length - correct;
  const total = s.order.length;
  const totalMs = s.startedAt !== null && s.finishedAt !== null ? s.finishedAt - s.startedAt : 0;
  return {
    correct,
    skipped,
    total,
    answered: s.results.length,
    accuracy: total ? correct / total : 0,
    totalMs,
    avgMs: s.results.length ? totalMs / s.results.length : 0,
    completed: s.status === 'finished',
  };
}
