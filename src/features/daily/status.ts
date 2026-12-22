import type { QuizMode } from '@/domain/config';
import { QUIZ_MODES } from '@/domain/config';
import { challengeId } from '@/domain/daily';
import { type DailyStats, dailyStats } from '@/domain/daily-stats';
import type { DailyResult, Repository } from '@/storage/repository';

export type DayStatus =
  { kind: 'none' } | { kind: 'progress' } | { kind: 'done'; result: DailyResult };

/** Status of one challenge from saved data: played, in progress or not played. */
export function challengeStatus(repo: Repository, date: string, mode: QuizMode): DayStatus {
  const result = repo.getDailyResult(date, mode);
  if (result) return { kind: 'done', result };
  const run = repo.getDailyRun();
  if (run && challengeId(run.date, run.mode) === challengeId(date, mode))
    return { kind: 'progress' };
  return { kind: 'none' };
}

export function dayStatuses(repo: Repository, date: string): Record<QuizMode, DayStatus> {
  return Object.fromEntries(
    QUIZ_MODES.map((mode) => [mode, challengeStatus(repo, date, mode)]),
  ) as Record<QuizMode, DayStatus>;
}

/** The official results of a day in mode order, or null until every challenge is played. */
export function dayResults(statuses: Record<QuizMode, DayStatus>): DailyResult[] | null {
  const results = QUIZ_MODES.flatMap((mode) => {
    const s = statuses[mode];
    return s.kind === 'done' ? [s.result] : [];
  });
  return results.length === QUIZ_MODES.length ? results : null;
}

/** Streak and statistics of every official result; `today` is the current UTC day. */
export function savedStats(repo: Repository, today: string): DailyStats {
  return dailyStats(Object.values(repo.getDailyResults()), today);
}

/** The next mode of a day not played yet, in mode order after `after`. */
export function nextUnplayed(repo: Repository, date: string, after: QuizMode): QuizMode | null {
  const i = QUIZ_MODES.indexOf(after);
  for (let k = 1; k < QUIZ_MODES.length; k++) {
    const mode = QUIZ_MODES[(i + k) % QUIZ_MODES.length]!;
    if (!repo.getDailyResult(date, mode)) return mode;
  }
  return null;
}
