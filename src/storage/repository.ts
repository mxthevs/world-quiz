// World Quiz persistence: settings, records, history and per-entity stats.
// Keys are versioned (`wq:v1:*`); an incompatible format change creates `v2`
// and migrates the old data here.

import type { EntityId } from '@/data/types';
import type { Locale } from '@/i18n/locales';
import { type GameConfig, type QuizMode, configKey, isValidConfig } from '@/domain/config';
import { challengeId } from '@/domain/daily';
import type { GameState, GameSummary, Outcome, QuestionResult } from '@/domain/game';
import { isNewRecord } from '@/domain/scoring';
import { LocalStorageAdapter, type StorageAdapter } from './adapter';

const KEYS = {
  settings: 'wq:v1:settings',
  records: 'wq:v1:records',
  history: 'wq:v1:history',
  stats: 'wq:v1:stats',
  daily: 'wq:v1:daily',
  dailyRun: 'wq:v1:daily-run',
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
  /** Date key of a daily challenge (absent in free play and in older records). */
  daily?: string;
  /** A replay of a daily challenge: it never replaces the official result. */
  practice?: boolean;
  /** A friend challenge (src/domain/challenge.ts): it never counts as a record. */
  challenge?: boolean;
  /** Whole ms spent on each answered question, in play order (absent in older games). */
  times?: number[];
}

/** The official result of a daily challenge: the first attempt started. */
export interface DailyResult {
  date: string;
  mode: QuizMode;
  order: EntityId[];
  /** One entry per question; null where the run was quit before reaching it (no points, not a skip). */
  outcomes: (Outcome | null)[];
  /** Whole ms per question; null where not reached. Absent in results saved before it existed. */
  times?: (number | null)[];
  correct: number;
  skipped: number;
  total: number;
  totalMs: number;
  completed: boolean;
  playedAt: number;
  /** Start of the attempt on the server's clock. Absent in results saved before it existed. */
  startedAt?: number;
}

/**
 * The official daily run in progress, so a reload resumes it. Times are
 * wall-clock epoch ms: the engine's performance.now() timestamps reset on reload.
 */
export interface DailyRun {
  date: string;
  mode: QuizMode;
  order: EntityId[];
  results: QuestionResult[];
  startedAt: number;
  questionStartedAt: number;
  /** Start on the server's clock, fixed when the run begins: it decides the streak day. */
  serverStartedAt?: number;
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
  /** Daily challenges only: whether this run was the official attempt, and that result. */
  daily?: { official: boolean; result: DailyResult };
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

  // --- Daily challenges ----------------------------------------------------
  getDailyResults(): Record<string, DailyResult> {
    return this.store.get<Record<string, DailyResult>>(KEYS.daily) ?? {};
  }

  getDailyResult(date: string, mode: QuizMode): DailyResult | null {
    return this.getDailyResults()[challengeId(date, mode)] ?? null;
  }

  getDailyRun(): DailyRun | null {
    return this.store.get<DailyRun>(KEYS.dailyRun);
  }

  /** Saves the official run in progress (on start and after every question). */
  saveDailyRun(run: DailyRun): void {
    this.store.set(KEYS.dailyRun, run);
  }

  clearDailyRun(): void {
    this.store.remove(KEYS.dailyRun);
  }

  /**
   * Records a finished game (completed or abandoned). Free play updates history,
   * records and stats. A daily challenge never touches records: its first saved
   * run becomes the official result, later ones are practice. A friend challenge
   * never touches records either: its link can be replayed with known questions.
   */
  saveGame(
    state: GameState,
    summary: GameSummary,
    locale: Locale,
    playedAt = Date.now(),
    { challenge = false }: { challenge?: boolean } = {},
  ): SaveResult {
    const key = configKey(state.config);
    const daily = state.daily;
    const official = daily !== null && this.getDailyResult(daily, state.config.mode) === null;
    const record: GameRecord = {
      ...summary,
      id: `${playedAt.toString(36)}-${state.seed.toString(36)}`,
      configKey: key,
      config: state.config,
      locale,
      seed: state.seed,
      playedAt,
      times: state.results.map((r) => Math.round(r.ms)),
      ...(challenge && { challenge }),
      ...(daily !== null && { daily, ...(!official && { practice: true }) }),
    };

    const history = [record, ...this.getHistory()].slice(0, HISTORY_LIMIT);
    this.store.set(KEYS.history, history);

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

    if (daily !== null) {
      let result = this.getDailyResult(daily, state.config.mode);
      if (official) {
        const run = this.getDailyRun();
        const startedAt =
          run && challengeId(run.date, run.mode) === challengeId(daily, state.config.mode)
            ? run.serverStartedAt
            : undefined;
        result = {
          date: daily,
          mode: state.config.mode,
          order: state.order,
          outcomes: state.order.map((_, i) => state.results[i]?.outcome ?? null),
          times: state.order.map((_, i) => {
            const r = state.results[i];
            return r ? Math.round(r.ms) : null;
          }),
          correct: summary.correct,
          skipped: summary.skipped,
          total: summary.total,
          totalMs: summary.totalMs,
          completed: summary.completed,
          playedAt,
          ...(startedAt !== undefined && { startedAt }),
        };
        const all = this.getDailyResults();
        all[challengeId(daily, state.config.mode)] = result;
        this.store.set(KEYS.daily, all);
        this.clearDailyRun();
      }
      return {
        record,
        previousBest: null,
        isNewRecord: false,
        daily: { official, result: result! },
      };
    }

    if (challenge) return { record, previousBest: null, isNewRecord: false };

    const records = this.getRecords();
    const previousBest = records[key] ?? null;
    const newRecord = isNewRecord(summary, previousBest);
    if (newRecord) {
      records[key] = record;
      this.store.set(KEYS.records, records);
    }
    return { record, previousBest, isNewRecord: newRecord };
  }

  /**
   * Clears records, history and statistics. Settings and daily challenge
   * results stay: an official daily attempt cannot be reset by clearing.
   */
  clearAll(): void {
    for (const k of [KEYS.records, KEYS.history, KEYS.stats]) this.store.remove(k);
  }
}

let shared: Repository | null = null;
export function repository(): Repository {
  shared ??= new Repository();
  return shared;
}
