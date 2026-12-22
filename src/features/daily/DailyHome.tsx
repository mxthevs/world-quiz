import { useEffect, useState } from 'react';
import type { QuizMode } from '@/domain/config';
import { t, type Locale } from '@/i18n';
import { routes } from '@/i18n/routes';
import { repository } from '@/storage/repository';
import { DayCards } from './DayCards';
import { formatDay } from './dates';
import { FreePlayLink, NextRelease } from './parts';
import { type DayStatus, dayStatuses, savedStats } from './status';
import { useDailyClock } from './useDailyClock';
import { cx, variant } from './variant';

/** Home page: today's three challenges first, free play second. */
export default function DailyHome({ locale }: { locale: Locale }) {
  const m = t(locale);
  const clock = useDailyClock();
  const day = clock?.latest ?? null;
  const [statuses, setStatuses] = useState<Record<QuizMode, DayStatus> | null>(null);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    if (!day) return;
    setStatuses(dayStatuses(repository(), day));
    setStreak(savedStats(repository(), day).currentStreak);
  }, [day]);

  // Null before hydration: both variants render and CSS shows the right one.
  const phase = clock ? (clock.latest === null ? 'pre' : 'live') : null;
  const pre = variant(phase, 'pre');
  const live = variant(phase, 'live');

  return (
    <div className="grid gap-8 pt-6 sm:gap-10 sm:pt-10">
      <header className="grid gap-3">
        <div className="flex min-h-6 flex-wrap gap-x-4 text-muted">
          {day && <p>{`${m.daily.today}, ${formatDay(locale, day, { dateStyle: 'long' })}`}</p>}
          {streak > 0 && <p className="font-bold text-ink">{m.daily.stats.streak(streak)}</p>}
        </div>
        <h1 className="max-w-[18ch] font-display text-4xl leading-[1.05] font-extrabold sm:text-6xl">
          {m.daily.title}
        </h1>
        <p className="max-w-prose text-lg text-muted">{m.daily.intro}</p>
      </header>

      {live.show && (
        <DayCards m={m} locale={locale} date={day} statuses={statuses} className={live.className} />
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
