import type { ReactNode } from 'react';
import { type DailyStats, streakTier } from '@/domain/daily-stats';
import { formatNumber, type Locale, type Messages } from '@/i18n';

/**
 * The current streak in the color of its length, from cold to hot, or in ice
 * while a freeze has just saved it; the freezes in stock sit next to it.
 */
export function StreakBadge({
  m,
  locale,
  stats,
  className = '',
}: {
  m: Messages;
  locale: Locale;
  stats: DailyStats;
  className?: string;
}) {
  const s = m.daily.stats;
  if (stats.currentStreak === 0) return null;
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <p className="streak" data-tier={stats.frozen ? 'ice' : streakTier(stats.currentStreak)}>
        {stats.frozen ? <SnowflakeIcon /> : <FlameIcon />}
        <span>{s.streak(stats.currentStreak)}</span>
        {stats.frozen && <span className="sr-only">{s.frozen}</span>}
      </p>
      {stats.freezes > 0 && (
        <p className="streak" data-tier="stock">
          <SnowflakeIcon />
          <span aria-hidden="true">{formatNumber(locale, stats.freezes)}</span>
          <span className="sr-only">{s.freezesInStock(stats.freezes)}</span>
        </p>
      )}
    </div>
  );
}

function Icon({ children, fill = 'none' }: { children: ReactNode; fill?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-[1.1em] shrink-0"
      fill={fill}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function FlameIcon() {
  return (
    <Icon fill="currentColor">
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </Icon>
  );
}

function SnowflakeIcon() {
  return (
    <Icon>
      {[0, 60, 120].map((deg) => (
        <path key={deg} transform={`rotate(${deg} 12 12)`} d="M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3" />
      ))}
    </Icon>
  );
}
