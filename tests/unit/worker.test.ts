import { describe, expect, it } from 'vitest';
import { DAILY_SIZE, dailyOrder } from '@/domain/daily';
import { ENTITIES } from '@/data/dataset';
import { type Ctx, type Env, type KvStore, dailySeed, handleApi } from '../../worker/index';

const SECRET = 'test-secret';
const NOW = Date.parse('2027-02-10T12:00:00Z');

class MemoryKv implements KvStore {
  data = new Map<string, string>();
  get(key: string) {
    const v = this.data.get(key);
    return Promise.resolve(v === undefined ? null : (JSON.parse(v) as unknown));
  }
  put(key: string, value: string) {
    this.data.set(key, value);
    return Promise.resolve();
  }
}

function setup(env: Env = { DAILY_SECRET: SECRET }) {
  const pending: Promise<unknown>[] = [];
  const ctx: Ctx = { waitUntil: (p) => void pending.push(p) };
  const call = async (path: string, init?: RequestInit, now = NOW) => {
    const res = await handleApi(new Request(`https://example.test${path}`, init), env, ctx, now);
    await Promise.all(pending);
    return res;
  };
  return { call };
}

describe('worker API', () => {
  it('ignores paths outside /api/', async () => {
    expect(await setup().call('/en/daily/')).toBeNull();
  });

  it('returns the server time, never cached', async () => {
    const res = (await setup().call('/api/today'))!;
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      date: '2027-02-10',
      now: NOW,
      nextReleaseAt: Date.parse('2027-02-11T00:00:00Z'),
    });
  });

  it('serves a released day from the HMAC seed, cached for good', async () => {
    const res = (await setup().call('/api/daily/2027-02-10/flag'))!;
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('immutable');
    const body = (await res.json()) as { order: string[] };
    const expected = dailyOrder(ENTITIES, 'flag', await dailySeed(SECRET, '2027-02-10', 'flag'));
    expect(body).toEqual({ date: '2027-02-10', mode: 'flag', order: expected });
    expect(body.order).toHaveLength(DAILY_SIZE);
  });

  it('another secret gives other questions', async () => {
    const a = await dailySeed(SECRET, '2027-02-10', 'flag');
    const b = await dailySeed('other', '2027-02-10', 'flag');
    expect(a).not.toBe(b);
  });

  it('refuses future days and days before launch', async () => {
    const future = (await setup().call('/api/daily/2027-02-11/flag'))!;
    expect(future.status).toBe(404);
    expect(future.headers.get('Cache-Control')).toBe('no-store');
    expect(await future.json()).toEqual({
      error: 'not-released',
      now: NOW,
      releaseAt: Date.parse('2027-02-11T00:00:00Z'),
    });
    const early = (await setup().call('/api/daily/2026-12-21/flag'))!;
    expect(await early.json()).toEqual({ error: 'not-found' });
  });

  it('rejects bad input', async () => {
    const { call } = setup();
    for (const path of [
      '/api/daily/2027-02-30/flag',
      '/api/daily/2027-02-10/anthem',
      '/api/daily/../flag',
      '/api/other',
    ]) {
      expect((await call(path))!.status, path).toBe(404);
    }
    expect((await call('/api/today', { method: 'POST' }))!.status).toBe(405);
  });

  it('fails closed without a secret', async () => {
    const res = (await setup({}).call('/api/daily/2027-02-10/flag'))!;
    expect(res.status).toBe(503);
  });

  it('freezes a day in KV on first request', async () => {
    const kv = new MemoryKv();
    const first = (await setup({ DAILY_SECRET: SECRET, DAILY_KV: kv }).call(
      '/api/daily/2027-02-10/capital',
    ))!;
    const order = ((await first.json()) as { order: string[] }).order;
    expect(kv.data.get('daily:v1:2027-02-10:capital')).toBe(JSON.stringify(order));
    // A rotated secret no longer changes a day that was already served.
    const later = (await setup({ DAILY_SECRET: 'rotated', DAILY_KV: kv }).call(
      '/api/daily/2027-02-10/capital',
    ))!;
    expect(((await later.json()) as { order: string[] }).order).toEqual(order);
  });

  it('recomputes a frozen day whose entities left the dataset', async () => {
    const kv = new MemoryKv();
    const key = 'daily:v1:2027-02-10:flag';
    const stale = ['no-such-country', ...ENTITIES.slice(0, DAILY_SIZE - 1).map((e) => e.id)];
    kv.data.set(key, JSON.stringify(stale));
    const res = (await setup({ DAILY_SECRET: SECRET, DAILY_KV: kv }).call(
      '/api/daily/2027-02-10/flag',
    ))!;
    const order = ((await res.json()) as { order: string[] }).order;
    const fresh = (await setup({ DAILY_SECRET: SECRET }).call('/api/daily/2027-02-10/flag'))!;
    expect(order).toEqual(((await fresh.json()) as { order: string[] }).order);
    expect(kv.data.get(key)).toBe(JSON.stringify(order));
  });

  it('recomputes a frozen day with an entity no longer eligible for the mode', async () => {
    const kv = new MemoryKv();
    const key = 'daily:v1:2027-02-10:flag';
    // french-guiana exists in the dataset but is a territory without its own flag.
    const stale = ['french-guiana', ...ENTITIES.slice(0, DAILY_SIZE - 1).map((e) => e.id)];
    kv.data.set(key, JSON.stringify(stale));
    const res = (await setup({ DAILY_SECRET: SECRET, DAILY_KV: kv }).call(
      '/api/daily/2027-02-10/flag',
    ))!;
    expect(((await res.json()) as { order: string[] }).order).not.toContain('french-guiana');
  });
});
