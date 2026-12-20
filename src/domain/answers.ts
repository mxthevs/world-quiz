// Accepted answers per question and ambiguous-prefix detection.
// All answer validation in the game goes through this module.

import type { Entity, EntityId, LocaleData } from '@/data/types';
import { compactAnswer, compactForms } from './normalize';
import type { QuizMode } from './config';

/** Set of accepted answers for a question, as compact keys (see `compactForms`). */
export interface AnswerKey {
  entityId: EntityId;
  accepted: ReadonlySet<string>;
}

/** Names of an entity (for the flag and silhouette modes). */
export function entityNames(loc: LocaleData, id: EntityId): string[] {
  const e = loc.entities[id];
  if (!e) throw new Error(`No names for ${id}`);
  return [e.name, e.officialName, ...e.aliases];
}

/** Names of every accepted capital of an entity. */
export function capitalNames(loc: LocaleData, entity: Entity): string[] {
  const e = loc.entities[entity.id];
  if (!e) throw new Error(`No names for ${entity.id}`);
  return entity.capitals.flatMap((c) => {
    const n = e.capitals[c.id];
    return n ? [n.name, ...n.aliases] : [];
  });
}

export function answerKey(mode: QuizMode, loc: LocaleData, entity: Entity): AnswerKey {
  const raw = mode === 'capital' ? capitalNames(loc, entity) : entityNames(loc, entity.id);
  const accepted = new Set(raw.flatMap(compactForms));
  return { entityId: entity.id, accepted };
}

/**
 * Index of every possible name in an "answer space" (countries or capitals),
 * used to tell whether a correct answer is also the start of another possible
 * answer ("niger" → "nigeria", "us" → "usa"). Names are stored in every
 * compact form, so an answer typed without spaces is checked the same way.
 */
export class PrefixIndex {
  private readonly sorted: string[];

  constructor(names: Iterable<string>) {
    this.sorted = [...new Set(names)].sort();
  }

  static forMode(mode: QuizMode, loc: LocaleData, entities: readonly Entity[]): PrefixIndex {
    const all: string[] = [];
    for (const e of entities) {
      const raw = mode === 'capital' ? capitalNames(loc, e) : entityNames(loc, e.id);
      for (const r of raw) all.push(...compactForms(r));
    }
    return new PrefixIndex(all);
  }

  /** true if another, longer name starts with `s`. */
  isStrictPrefix(s: string): boolean {
    let lo = 0;
    let hi = this.sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((this.sorted[mid] as string) <= s) lo = mid + 1;
      else hi = mid;
    }
    const next = this.sorted[lo];
    return next !== undefined && next.startsWith(s);
  }
}

export type MatchResult =
  /** Not an accepted answer yet. */
  | 'none'
  /** Accepted and unambiguous: advance immediately. */
  | 'correct'
  /** Accepted, but may be the start of another: wait for "." (or Enter). */
  | 'correct-ambiguous';

/** Character that, typed at the end, confirms an ambiguous answer ("niger."). */
export const CONFIRM_CHAR = '.';

export function matchAnswer(input: string, key: AnswerKey, index: PrefixIndex): MatchResult {
  const n = compactAnswer(input);
  if (!n || !key.accepted.has(n)) return 'none';
  // Normalization drops the period, so "niger." matches "niger"; the trailing
  // period is the player saying "yes, that one".
  if (input.trimEnd().endsWith(CONFIRM_CHAR)) return 'correct';
  return index.isStrictPrefix(n) ? 'correct-ambiguous' : 'correct';
}
