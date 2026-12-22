import { type DailyStats, FREEZE_EVERY, MAX_FREEZES } from '@/domain/daily-stats';
import { formatNumber, type Locale, type Messages } from '@/i18n';
import { StreakBadge } from './StreakBadge';

/** Streaks, totals and the distribution of correct answers across daily challenges. */
export function StatsPanel({
  m,
  locale,
  stats,
}: {
  m: Messages;
  locale: Locale;
  stats: DailyStats;
}) {
  const s = m.daily.stats;
  const max = Math.max(...stats.distribution, 1);
  const tiles = [
    { label: s.currentStreak, value: s.days(stats.currentStreak) },
    { label: s.bestStreak, value: s.days(stats.bestStreak) },
    { label: s.freezes, value: `${stats.freezes}/${MAX_FREEZES}` },
    { label: s.played, value: formatNumber(locale, stats.played) },
    {
      label: s.average,
      value: formatNumber(locale, stats.average, { maximumFractionDigits: 1 }),
    },
    { label: s.perfect, value: formatNumber(locale, stats.perfect) },
  ];
  return (
    <section
      aria-labelledby="daily-stats-title"
      className="grid gap-6 rounded-2xl border border-line p-4 sm:p-5"
    >
      <div className="grid gap-1">
        <h2 id="daily-stats-title" className="text-2xl font-bold">
          {s.title}
        </h2>
        <p className="max-w-prose text-sm text-muted">{s.streakRule(FREEZE_EVERY, MAX_FREEZES)}</p>
      </div>
      {stats.currentStreak > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <StreakBadge m={m} locale={locale} stats={stats} className="text-lg" />
          {!stats.todayCounts && <p>{stats.frozen ? s.keepFrozen : s.keepStreak}</p>}
        </div>
      )}
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="tabular text-2xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-3">
        <h3 className="font-bold">{s.distribution}</h3>
        <ul className="grid gap-0.5">
          {stats.distribution
            .map((count, correct) => ({ count, correct }))
            .reverse()
            .map(({ count, correct }) => (
              <li key={correct}>
                <span className="sr-only">{s.distributionRow(correct, count)}</span>
                <span className="flex items-center gap-2 text-sm" aria-hidden="true">
                  <span className="tabular w-6 shrink-0 text-right text-muted">{correct}</span>
                  <span className="flex min-w-0 flex-1 items-center gap-2 border-l border-line">
                    <span
                      className="h-4 rounded-r bg-ocean"
                      style={{ width: `${(count / max) * 85}%` }}
                    />
                    {count > 0 && <span className="tabular">{formatNumber(locale, count)}</span>}
                  </span>
                </span>
              </li>
            ))}
        </ul>
      </div>
    </section>
  );
}
