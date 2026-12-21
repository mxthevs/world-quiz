// Small pieces shared by the daily home and the daily page.

import { DAILY_EPOCH } from '@/domain/daily';
import type { Locale, Messages } from '@/i18n';
import { routes } from '@/i18n/routes';
import { Countdown } from './Countdown';
import { formatDay, formatLocalTime } from './dates';
import type { DailyClock } from './useDailyClock';

/** "Next challenge in 5:04:09", with the release in the player's local time. */
export function NextRelease({
  m,
  locale,
  clock,
  launching,
}: {
  m: Messages;
  locale: Locale;
  /** Null before hydration: the digits stay blank. */
  clock: DailyClock | null;
  /** Before the first daily challenge: counts down to the launch. */
  launching: boolean;
}) {
  return (
    <div className="grid gap-1">
      <p className="text-sm text-muted">{launching ? m.daily.launchIn : m.daily.next}</p>
      <p className="font-display text-4xl leading-none font-extrabold tracking-tight sm:text-5xl">
        {clock ? <Countdown target={clock.nextAt} /> : <span aria-hidden="true">&nbsp;</span>}
      </p>
      <p className="min-h-5 text-sm text-muted">
        {launching
          ? m.daily.launch(formatDay(locale, DAILY_EPOCH, { dateStyle: 'long' }))
          : clock && m.daily.nextLocal(formatLocalTime(locale, clock.nextAt))}
      </p>
    </div>
  );
}

/** Secondary entry to free play. */
export function FreePlayLink({ m, locale }: { m: Messages; locale: Locale }) {
  return (
    <a
      href={routes.play(locale)}
      className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-line p-4 transition-colors hover:border-muted sm:p-5"
    >
      <span className="font-display text-lg font-bold">{m.daily.freePlay}</span>
      <span className="text-sm text-muted">{m.daily.freePlayHint}</span>
      <span className="ml-auto text-ocean" aria-hidden="true">
        →
      </span>
    </a>
  );
}
