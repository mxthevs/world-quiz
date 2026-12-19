import type { ContinentId, Entity } from '@/data/types';
import { CONTINENTS } from '@/data/types';

export type QuizMode = 'flag' | 'silhouette' | 'capital';
export const QUIZ_MODES: readonly QuizMode[] = ['flag', 'silhouette', 'capital'];

/**
 * countries   = UN members + observers + limited recognition
 * all         = countries + territories
 * territories = territories only
 */
export type Scope = 'countries' | 'all' | 'territories';
export const SCOPES: readonly Scope[] = ['countries', 'all', 'territories'];

export type RegionFilter = ContinentId | 'world';
export const REGIONS: readonly RegionFilter[] = ['world', ...CONTINENTS];

export type GameLength = 'quick' | 'full';
export const GAME_LENGTHS: readonly GameLength[] = ['quick', 'full'];
export const QUICK_GAME_SIZE = 20;

export interface GameConfig {
  mode: QuizMode;
  scope: Scope;
  region: RegionFilter;
  length: GameLength;
}

export const DEFAULT_CONFIG: GameConfig = {
  mode: 'flag',
  scope: 'countries',
  region: 'world',
  length: 'quick',
};

/** Stable configuration key: records are kept separately per key. */
export function configKey(c: GameConfig): string {
  return `${c.mode}:${c.scope}:${c.region}:${c.length}`;
}

export function parseConfigKey(key: string): GameConfig | null {
  const [mode, scope, region, length] = key.split(':');
  const c = { mode, scope, region, length } as GameConfig;
  return isValidConfig(c) ? c : null;
}

export function isValidConfig(c: Partial<GameConfig> | null | undefined): c is GameConfig {
  return (
    !!c &&
    QUIZ_MODES.includes(c.mode as QuizMode) &&
    SCOPES.includes(c.scope as Scope) &&
    REGIONS.includes(c.region as RegionFilter) &&
    GAME_LENGTHS.includes(c.length as GameLength)
  );
}

export function inScope(e: Entity, scope: Scope): boolean {
  const isTerritory = e.category === 'territory';
  if (scope === 'all') return true;
  return scope === 'territories' ? isTerritory : !isTerritory;
}

/** Entities eligible for a configuration (before shuffling). */
export function eligibleEntities(
  entities: readonly Entity[],
  c: Pick<GameConfig, 'mode' | 'scope' | 'region'>,
): Entity[] {
  return entities.filter((e) => {
    return (
      inScope(e, c.scope) &&
      (c.region === 'world' || e.continent === c.region) &&
      e.eligibility[c.mode]
    );
  });
}
