import type { QuizMode } from '@/domain/config';
import { QUIZ_MODES } from '@/domain/config';
import { challengeId } from '@/domain/daily';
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

/** The next mode of a day not played yet, in mode order after `after`. */
export function nextUnplayed(repo: Repository, date: string, after: QuizMode): QuizMode | null {
  const i = QUIZ_MODES.indexOf(after);
  for (let k = 1; k < QUIZ_MODES.length; k++) {
    const mode = QUIZ_MODES[(i + k) % QUIZ_MODES.length]!;
    if (!repo.getDailyResult(date, mode)) return mode;
  }
  return null;
}
