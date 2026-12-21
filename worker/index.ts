// Cloudflare Worker: the daily challenge API. Every other path is a static
// asset served by Cloudflare before this code runs (run_worker_first: /api/*).
//
// GET /api/today                  { date, now, nextReleaseAt }   never cached
// GET /api/daily/:date/:mode      { date, mode, order }          cached for good once released
//
// The questions of a day come from HMAC-SHA256(DAILY_SECRET, "v1:<date>:<mode>"),
// so future days cannot be computed without the secret, and the release is
// checked against the server clock. The first response for a day is saved in
// KV (when bound), which freezes it: later dataset edits or a secret rotation
// never change a day that was already served, unless the dataset no longer has
// one of its entities: then the day is recomputed so it stays playable.

import { ENTITIES } from '../src/data/dataset';
import type { EntityId } from '../src/data/types';
import type { QuizMode } from '../src/domain/config';
import {
  DAILY_SIZE,
  challengeId,
  dailyKey,
  dailyOrder,
  dayStart,
  isDailyMode,
  isReleased,
  nextReleaseAt,
  parseDailyKey,
} from '../src/domain/daily';

/** The subset of a KV namespace binding the Worker uses. */
export interface KvStore {
  get(key: string, type: 'json'): Promise<unknown>;
  put(key: string, value: string): Promise<void>;
}

export interface Env {
  /** Secret that salts the daily seed (`wrangler secret put DAILY_SECRET`). */
  DAILY_SECRET?: string;
  /** Optional: freezes each day's questions on first request. */
  DAILY_KV?: KvStore;
  /** Static assets binding, for any request that is not an API route. */
  ASSETS?: { fetch(req: Request): Promise<Response> };
}

export interface Ctx {
  waitUntil(p: Promise<unknown>): void;
}

export interface TodayResponse {
  date: string;
  now: number;
  nextReleaseAt: number;
}

export interface DailyResponse {
  date: string;
  mode: QuizMode;
  order: EntityId[];
}

/** Version of the selection algorithm, part of the HMAC input and the KV key. */
const VERSION = 'v1';
const DAILY_RE = /^\/api\/daily\/(\d{4}-\d{2}-\d{2})\/([a-z]+)\/?$/;
const IMMUTABLE = 'public, max-age=31536000, immutable';
const NO_STORE = 'no-store';

function json(body: unknown, status: number, cache: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
  });
}

/** 32-bit seed for a day: the first 4 bytes of HMAC-SHA256(secret, "v1:<date>:<mode>"). */
export async function dailySeed(secret: string, date: string, mode: QuizMode): Promise<number> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(`${VERSION}:${date}:${mode}`));
  return new DataView(mac).getUint32(0);
}

const kvKey = (date: string, mode: QuizMode) => `daily:${VERSION}:${challengeId(date, mode)}`;

const KNOWN_IDS: ReadonlySet<string> = new Set(ENTITIES.map((e) => e.id));

/** A saved order the current dataset can still play: right size, every id known. */
function isPlayableOrder(v: unknown): v is EntityId[] {
  return (
    Array.isArray(v) &&
    v.length === DAILY_SIZE &&
    v.every((x) => typeof x === 'string' && KNOWN_IDS.has(x))
  );
}

async function dailyResponse(
  date: string,
  mode: QuizMode,
  now: number,
  env: Env,
  ctx: Ctx,
): Promise<Response> {
  if (!isReleased(date, now)) {
    return parseDailyKey(date) && dayStart(date) > now
      ? json({ error: 'not-released', now, releaseAt: dayStart(date) }, 404, NO_STORE)
      : json({ error: 'not-found' }, 404, NO_STORE);
  }
  if (!env.DAILY_SECRET) return json({ error: 'unavailable' }, 503, NO_STORE);

  const saved = env.DAILY_KV ? await env.DAILY_KV.get(kvKey(date, mode), 'json') : null;
  let order: EntityId[];
  if (isPlayableOrder(saved)) {
    order = saved;
  } else {
    order = dailyOrder(ENTITIES, mode, await dailySeed(env.DAILY_SECRET, date, mode));
    if (env.DAILY_KV) ctx.waitUntil(env.DAILY_KV.put(kvKey(date, mode), JSON.stringify(order)));
  }
  const body: DailyResponse = { date, mode, order };
  return json(body, 200, IMMUTABLE);
}

/** Answers an API request, or returns null when the path is not an API route. */
export async function handleApi(
  req: Request,
  env: Env,
  ctx: Ctx,
  now: number,
): Promise<Response | null> {
  const { pathname } = new URL(req.url);
  if (!pathname.startsWith('/api/')) return null;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return json({ error: 'method-not-allowed' }, 405, NO_STORE);
  }
  if (pathname === '/api/today' || pathname === '/api/today/') {
    const body: TodayResponse = { date: dailyKey(now), now, nextReleaseAt: nextReleaseAt(now) };
    return json(body, 200, NO_STORE);
  }
  const m = DAILY_RE.exec(pathname);
  if (m && isDailyMode(m[2])) return dailyResponse(m[1]!, m[2], now, env, ctx);
  return json({ error: 'not-found' }, 404, NO_STORE);
}

export default {
  async fetch(req: Request, env: Env, ctx: Ctx): Promise<Response> {
    const api = await handleApi(req, env, ctx, Date.now());
    if (api) return api;
    return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404 });
  },
};
