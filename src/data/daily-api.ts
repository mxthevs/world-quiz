// Client of the daily challenge API (worker/index.ts). Plain fetch: the site
// makes one kind of read-only request, so no data-fetching library is needed.
//
// Caching, nearest first: the saved result of a played day (no request at all,
// see Repository), the memo below (one request per page), the browser HTTP
// cache (released days are immutable) and the service worker runtime cache.

import type { EntityId } from './types';
import { ENTITIES } from './dataset';
import type { QuizMode } from '@/domain/config';
import { DAILY_SIZE, isPlayableOrder } from '@/domain/daily';

export interface DailyChallenge {
  date: string;
  mode: QuizMode;
  order: EntityId[];
}

export interface Today {
  date: string;
  /** Server time when the response was made (epoch ms). */
  now: number;
  nextReleaseAt: number;
}

/**
 * not-released: a future day. not-found: bad date or mode, or before launch.
 * outdated: the server knows an entity this page does not (reload needed).
 * unavailable: anything that is not our own JSON (budget exhausted, network, timeout).
 */
export type DailyErrorKind = 'not-released' | 'not-found' | 'outdated' | 'unavailable';

export class DailyApiError extends Error {
  constructor(
    readonly kind: DailyErrorKind,
    readonly releaseAt?: number,
  ) {
    super(`daily api: ${kind}`);
  }
}

const TIMEOUT_MS = 8000;
const TODAY_TTL_MS = 5 * 60_000;
const TODAY_KEY = 'wq:today';

const apiUrl = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api/${path}`;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

async function getJson(path: string, init?: RequestInit): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(apiUrl(path), { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new DailyApiError('unavailable');
  }
  // Cloudflare's own errors (such as 1027, daily request limit) are HTML.
  const type = res.headers.get('Content-Type') ?? '';
  const body: unknown = type.includes('application/json')
    ? await res.json().catch(() => null)
    : null;
  if (res.ok && body !== null) return body;
  if (res.status === 404 && isObject(body)) {
    if (body.error === 'not-released') {
      throw new DailyApiError(
        'not-released',
        typeof body.releaseAt === 'number' ? body.releaseAt : undefined,
      );
    }
    if (body.error === 'not-found') throw new DailyApiError('not-found');
  }
  throw new DailyApiError('unavailable');
}

/** Validates a response: DAILY_SIZE distinct ids, all playable in `mode` with this page's dataset. */
export function parseChallenge(body: unknown, date: string, mode: QuizMode): DailyChallenge {
  if (!isObject(body) || body.date !== date || body.mode !== mode || !Array.isArray(body.order)) {
    throw new DailyApiError('unavailable');
  }
  const order = body.order as unknown[];
  if (
    order.length !== DAILY_SIZE ||
    new Set(order).size !== DAILY_SIZE ||
    !order.every((id) => typeof id === 'string')
  ) {
    throw new DailyApiError('unavailable');
  }
  if (!isPlayableOrder(ENTITIES, mode, order)) throw new DailyApiError('outdated');
  return { date, mode, order };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One automatic retry after a short random delay, only for `unavailable`. */
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (!(e instanceof DailyApiError) || e.kind !== 'unavailable') throw e;
    await sleep(2000 + Math.random() * 3000);
    return fn();
  }
}

const challenges = new Map<string, Promise<DailyChallenge>>();

/** The questions of one day and mode; memoized per page, retried once. */
export function loadDaily(date: string, mode: QuizMode): Promise<DailyChallenge> {
  const key = `${date}:${mode}`;
  let p = challenges.get(key);
  if (!p) {
    p = withRetry(async () => parseChallenge(await getJson(`daily/${date}/${mode}`), date, mode));
    // A failure is not memoized, so a Retry button can try again.
    p.catch(() => challenges.delete(key));
    challenges.set(key, p);
  }
  return p;
}

// --- Server clock ---------------------------------------------------------

/** Server time minus device time, once /api/today has answered. */
let offset = 0;
const listeners = new Set<() => void>();

/** Current time on the server's clock (the device clock until /api/today answers). */
export function serverNow(): number {
  return Date.now() + offset;
}

/** Calls `fn` whenever the clock offset changes. */
export function onClockChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function setOffset(next: number) {
  // Ignore jitter below a second: the countdown shows whole seconds.
  if (Math.abs(next - offset) < 1000) return;
  offset = next;
  for (const fn of listeners) fn();
}

function readCachedToday(): number | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(TODAY_KEY) ?? 'null') as unknown;
    if (isObject(v) && typeof v.offset === 'number' && typeof v.at === 'number') {
      if (Date.now() - v.at < TODAY_TTL_MS) return v.offset;
    }
  } catch {
    /* storage unavailable */
  }
  return null;
}

let today: Promise<void> | null = null;

/**
 * Syncs the clock with the server, at most once per page (and once per few
 * minutes across pages of a tab). Never rejects: on failure the device clock is used.
 */
export function syncClock(opts: { force?: boolean } = {}): Promise<void> {
  if (today && !opts.force) return today;
  const cached = opts.force ? null : readCachedToday();
  if (cached !== null) {
    setOffset(cached);
    today = Promise.resolve();
    return today;
  }
  today = (async () => {
    try {
      const sentAt = Date.now();
      const body = await getJson('today', { cache: 'no-store' });
      if (!isObject(body) || typeof body.now !== 'number') return;
      // Assume the server answered halfway through the round trip.
      const next = body.now - (sentAt + Date.now()) / 2;
      setOffset(next);
      try {
        sessionStorage.setItem(TODAY_KEY, JSON.stringify({ offset: next, at: Date.now() }));
      } catch {
        /* storage unavailable */
      }
    } catch {
      /* offline or unavailable: keep the device clock */
    }
  })();
  return today;
}
