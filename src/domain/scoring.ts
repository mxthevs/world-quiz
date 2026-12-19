// Result comparison for records.
// Criteria: more correct → fewer skips → lower total time.
// Only completed games count as records.

export interface Comparable {
  correct: number;
  skipped: number;
  totalMs: number;
}

/** Negative if `a` is better than `b`, positive if worse, 0 on a tie. */
export function compareResults(a: Comparable, b: Comparable): number {
  if (a.correct !== b.correct) return b.correct - a.correct;
  if (a.skipped !== b.skipped) return a.skipped - b.skipped;
  return a.totalMs - b.totalMs;
}

export function isNewRecord(
  candidate: Comparable & { completed: boolean },
  best: Comparable | null,
): boolean {
  if (!candidate.completed) return false;
  return best === null || compareResults(candidate, best) < 0;
}
