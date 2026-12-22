// Friend challenges: a link that carries a finished free-play game (its
// configuration and seed) and the result to beat. The seed gives the same
// questions in the same order, as long as both players have the same dataset:
// a checksum of the order tells when they do not.

import type { Entity, EntityId } from '@/data/types';
import { type GameConfig, configKey, parseConfigKey } from './config';
import { type GameState, type GameSummary, gameOrder } from './game';
import { seedFromString } from './rng';
import type { Comparable } from './scoring';

/** Query parameter of the free play page that holds a challenge. */
export const CHALLENGE_PARAM = 'challenge';

export interface Challenge {
  config: GameConfig;
  seed: number;
  order: EntityId[];
  /** The result to beat. */
  target: Comparable;
}

/**
 * invalid: not a challenge this site wrote.
 * outdated: well formed, but this dataset gives other questions for its seed.
 */
export type ChallengeProblem = 'invalid' | 'outdated';

export type ParsedChallenge =
  { ok: true; challenge: Challenge } | { ok: false; problem: ChallengeProblem };

/** Longest time a link can claim, in ms (a sanity limit: about 11 days). */
const MAX_MS = 1e9;

const checksum = (order: readonly EntityId[]) => seedFromString(order.join()).toString(36);

/**
 * `mode.scope.region.length.seed.checksum.correct.ms`, only with characters that
 * need no escaping in a URL. Seed, checksum and ms are in base 36.
 */
export function encodeChallenge(game: GameState, result: GameSummary): string {
  return [
    ...configKey(game.config).split(':'),
    (game.seed >>> 0).toString(36),
    checksum(game.order),
    result.correct,
    Math.round(result.totalMs).toString(36),
  ].join('.');
}

function parseInteger(s: string | undefined, radix: 10 | 36, max: number): number | null {
  if (!s || !(radix === 10 ? /^\d{1,10}$/ : /^[\da-z]{1,8}$/).test(s)) return null;
  const n = parseInt(s, radix);
  return n <= max ? n : null;
}

export function parseChallenge(entities: readonly Entity[], text: string): ParsedChallenge {
  const invalid: ParsedChallenge = { ok: false, problem: 'invalid' };
  const parts = text.split('.');
  if (parts.length !== 8) return invalid;
  const config = parseConfigKey(parts.slice(0, 4).join(':'));
  const seed = parseInteger(parts[4], 36, 2 ** 32 - 1);
  const correct = parseInteger(parts[6], 10, entities.length);
  const totalMs = parseInteger(parts[7], 36, MAX_MS);
  if (!config || seed === null || correct === null || totalMs === null) return invalid;

  const order = gameOrder(entities, config, seed);
  if (checksum(order) !== parts[5]) return { ok: false, problem: 'outdated' };
  if (order.length === 0 || correct > order.length) return invalid;
  return {
    ok: true,
    challenge: {
      config,
      seed,
      order,
      target: { correct, skipped: order.length - correct, totalMs },
    },
  };
}
