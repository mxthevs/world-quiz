import type { QuizMode } from '@/domain/config';
import { formatDuration, type Locale, type Messages } from '@/i18n';
import { routes } from '@/i18n/routes';
import { ShareNotice, quickShare, useShare } from '../shared/share';
import { dayShareText, dayTotal } from './share';
import { type DayStatus, dayResults } from './status';

/** A day's total with a button to share it, once all of its challenges are played. */
export function ShareDay({
  m,
  locale,
  date,
  statuses,
}: {
  m: Messages;
  locale: Locale;
  date: string;
  statuses: Record<QuizMode, DayStatus>;
}) {
  const { notice, run } = useShare();
  const results = dayResults(statuses);
  if (!results) return null;
  const total = dayTotal(results);
  const url = () => new URL(routes.daily(locale, date), location.origin).href;
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <p>
          <span className="block text-sm text-muted">{m.daily.dayTotal}</span>
          <span className="tabular text-2xl font-bold">
            {m.daily.score(total.correct, total.total)}, {formatDuration(total.totalMs)}
          </span>
        </p>
        <button
          type="button"
          className="btn-primary px-5 py-3"
          onClick={() => {
            void run(quickShare(dayShareText(m, locale, date, results, url())), {
              copied: m.daily.dayCopied,
              failed: m.daily.shareFailed,
            });
          }}
        >
          {m.daily.shareDay}
        </button>
      </div>
      <ShareNotice notice={notice} />
    </div>
  );
}
