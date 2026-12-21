import { useEffect, useState } from 'react';
import { onClockChange, serverNow, syncClock } from '@/data/daily-api';
import { dailyKey, latestDailyKey, nextReleaseAt } from '@/domain/daily';

export interface DailyClock {
  /** UTC day on the server's clock. */
  today: string;
  /** The latest released day, or null before launch. */
  latest: string | null;
  /** Next release (epoch ms, server clock). */
  nextAt: number;
}

function read(): DailyClock {
  const now = serverNow();
  return { today: dailyKey(now), latest: latestDailyKey(now), nextAt: nextReleaseAt(now) };
}

/**
 * The current UTC day, corrected by the server's clock. Null until hydrated and
 * synced, so the first client render matches the server HTML. Rechecked every
 * second and when the tab comes back: background tabs are throttled and
 * laptops sleep.
 */
export function useDailyClock(): DailyClock | null {
  const [clock, setClock] = useState<DailyClock | null>(null);
  useEffect(() => {
    let alive = true;
    const update = () => {
      if (!alive) return;
      const next = read();
      setClock((c) => (c && c.today === next.today && c.nextAt === next.nextAt ? c : next));
    };
    void syncClock().then(update);
    const off = onClockChange(update);
    const id = window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('focus', update);
    return () => {
      alive = false;
      off();
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('focus', update);
    };
  }, []);
  return clock;
}
