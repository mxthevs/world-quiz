import { useEffect, useState } from 'react';
import type { QuizMode } from '@/domain/config';
import type { DailyStats } from '@/domain/daily-stats';
import { t, type Locale } from '@/i18n';
import { routes } from '@/i18n/routes';
import { repository } from '@/storage/repository';
import { DayCards } from './DayCards';
import { formatDay } from './dates';
import { FreePlayLink, NextRelease } from './parts';
import { type DayStatus, dayStatuses, savedStats } from './status';
import { ShareDay } from './ShareDay';
import { StreakBadge } from './StreakBadge';
import { useDailyClock } from './useDailyClock';
import { useSavedVersion } from './useSavedVersion';
import { cx, variant } from './variant';

/** Home page: today's three challenges first, free play second. */
export default function DailyHome({ locale }: { locale: Locale }) {
  const m = t(locale);
  const clock = useDailyClock();
  const day = clock?.latest ?? null;
  const [statuses, setStatuses] = useState<Record<QuizMode, DayStatus> | null>(null);
  const [stats, setStats] = useState<DailyStats | null>(null);

  const version = useSavedVersion();

  useEffect(() => {
    if (!day) return;
    setStatuses(dayStatuses(repository(), day));
    setStats(savedStats(repository(), day));
  }, [day, version]);

  // Null before hydration: both variants render and CSS shows the right one.
  const phase = clock ? (clock.latest === null ? 'pre' : 'live') : null;
  const pre = variant(phase, 'pre');
  const live = variant(phase, 'live');

  return (
    <div className="grid gap-8 pt-6 sm:gap-10 sm:pt-10">
      <header className="grid gap-3">
        <div className="flex min-h-8 flex-wrap items-center gap-x-4 gap-y-2 text-muted">
          {day && <p>{`${m.daily.today}, ${formatDay(locale, day, { dateStyle: 'long' })}`}</p>}
          {stats && <StreakBadge m={m} locale={locale} stats={stats} />}
        </div>
        <h1 className="max-w-[18ch] font-display text-4xl leading-[1.05] font-extrabold sm:text-6xl">
          {m.daily.title}
        </h1>
        <p className="max-w-prose text-lg text-muted">{m.daily.intro}</p>
      </header>

      {live.show && (
        <DayCards m={m} locale={locale} date={day} statuses={statuses} className={live.className} />
      )}
      {day && statuses && (
        <ShareDay key={day} m={m} locale={locale} date={day} statuses={statuses} />
      )}

      {pre.show && (
        <div className={cx('border-t border-line pt-6', pre.className)}>
          <NextRelease m={m} locale={locale} clock={clock} launching />
        </div>
      )}
      {live.show && (
        <div
          className={cx(
            'flex flex-wrap items-end justify-between gap-6 border-t border-line pt-6',
            live.className,
          )}
        >
          <NextRelease m={m} locale={locale} clock={clock} launching={false} />
          <a
            href={routes.daily(locale)}
            className="text-ocean underline underline-offset-4 hover:opacity-80"
          >
            {m.daily.calendar}
          </a>
        </div>
      )}

      <FreePlayLink m={m} locale={locale} />
    </div>
  );
}
