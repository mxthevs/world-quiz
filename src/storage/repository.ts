// World Quiz persistence: settings, records, history and per-entity stats.
// Keys are versioned (`wq:v1:*`); an incompatible format change creates `v2`
// and migrates the old data here.

import type { EntityId } from '@/data/types';
import type { Locale } from '@/i18n/locales';
import { type GameConfig, type QuizMode, configKey, isValidConfig } from '@/domain/config';
import type { GameState, GameSummary } from '@/domain/game';
import { isNewRecord } from '@/domain/scoring';
import { LocalStorageAdapter, type StorageAdapter } from './adapter';

const KEYS = {
  settings: 'wq:v1:settings',
  records: 'wq:v1:records',
  history: 'wq:v1:history',
  stats: 'wq:v1:stats',
} as const;

export const HISTORY_LIMIT = 500;

export type Theme = 'light' | 'dark';

export interface Settings {
  locale: Locale | null;
  /** Explicit choice from the theme toggle; `null` follows the system preference. */
  theme: Theme | null;
  sound: boolean;
  lastConfig: GameConfig | null;
}

export const DEFAULT_SETTINGS: Settings = {
  locale: null,
  theme: null,
  sound: false,
  lastConfig: null,
};

export interface GameRecord extends GameSummary {
  /** Unique game identifier. */
  id: string;
  configKey: string;
  config: GameConfig;
  locale: Locale;
  seed: number;
  /** End date/time (epoch ms). */
  playedAt: number;
}

export interface EntityStat {
  correct: number;
  skipped: number;
  /** Sum of the correct answers' times, in ms. */
  correctMs: number;
}

export type Stats = Partial<Record<QuizMode, Record<EntityId, EntityStat>>>;

export interface SaveResult {
  record: GameRecord;
  previousBest: GameRecord | null;
  isNewRecord: boolean;
}

export class Repository {
  constructor(private readonly store: StorageAdapter = new LocalStorageAdapter()) {}

  // --- Settings -----------------------------------------------------------
  getSettings(): Settings {
    const s = this.store.get<Partial<Settings>>(KEYS.settings) ?? {};
    return {
      ...DEFAULT_SETTINGS,
      ...s,
      lastConfig: isValidConfig(s.lastConfig) ? s.lastConfig : null,
      theme: s.theme === 'dark' || s.theme === 'light' ? s.theme : null,
    };
  }

  updateSettings(patch: Partial<Settings>): Settings {
    const next = { ...this.getSettings(), ...patch };
    this.store.set(KEYS.settings, next);
    return next;
  }

  // --- Records ------------------------------------------------------------
  getRecords(): Record<string, GameRecord> {
    return this.store.get<Record<string, GameRecord>>(KEYS.records) ?? {};
  }

  getRecord(config: GameConfig): GameRecord | null {
    return this.getRecords()[configKey(config)] ?? null;
  }

  // --- History ------------------------------------------------------------
  getHistory(): GameRecord[] {
    return this.store.get<GameRecord[]>(KEYS.history) ?? [];
  }

  // --- Stats --------------------------------------------------------------
  getStats(): Stats {
    return this.store.get<Stats>(KEYS.stats) ?? {};
  }

  /** Records a finished game (completed or abandoned). */
  saveGame(
    state: GameState,
    summary: GameSummary,
    locale: Locale,
    playedAt = Date.now(),
  ): SaveResult {
    const key = configKey(state.config);
    const record: GameRecord = {
      ...summary,
      id: `${playedAt.toString(36)}-${state.seed.toString(36)}`,
      configKey: key,
      config: state.config,
      locale,
      seed: state.seed,
      playedAt,
    };

    const history = [record, ...this.getHistory()].slice(0, HISTORY_LIMIT);
    this.store.set(KEYS.history, history);

    const records = this.getRecords();
    const previousBest = records[key] ?? null;
    const newRecord = isNewRecord(summary, previousBest);
    if (newRecord) {
      records[key] = record;
      this.store.set(KEYS.records, records);
    }

    const stats = this.getStats();
    const modeStats = (stats[state.config.mode] ??= {});
    for (const r of state.results) {
      const s = (modeStats[r.id] ??= { correct: 0, skipped: 0, correctMs: 0 });
      if (r.outcome === 'correct') {
        s.correct++;
        s.correctMs += Math.round(r.ms);
      } else {
        s.skipped++;
      }
    }
    this.store.set(KEYS.stats, stats);

    return { record, previousBest, isNewRecord: newRecord };
  }

  clearAll(): void {
    for (const k of Object.values(KEYS)) if (k !== KEYS.settings) this.store.remove(k);
  }
}

let shared: Repository | null = null;
export function repository(): Repository {
  shared ??= new Repository();
  return shared;
}
