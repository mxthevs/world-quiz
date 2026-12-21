import { useEffect, useRef } from 'react';
import { serverNow } from '@/data/daily-api';
import { formatCountdown } from './dates';

/**
 * Time left until `target` (server clock), written to the DOM once a second
 * without re-rendering. Empty in the server HTML, like the game timer. Not a
 * live region: a number changing every second would flood screen readers.
 */
export function Countdown({ target, className }: { target: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const tick = () => {
      if (ref.current) ref.current.textContent = formatCountdown(target - serverNow());
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [target]);
  return <span ref={ref} className={`tabular ${className ?? ''}`} role="timer" aria-live="off" />;
}
