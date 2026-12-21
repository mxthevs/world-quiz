import type { QuizMode } from '@/domain/config';
import { QUIZ_MODES } from '@/domain/config';
import { formatDuration, type Locale, type Messages } from '@/i18n';
import { routes } from '@/i18n/routes';
import { ModeIcon } from '../shared/ModeIcon';
import type { DayStatus } from './status';

interface Props {
  m: Messages;
  locale: Locale;
  /** Null while the day is not known yet (server render, before hydration). */
  date: string | null;
  statuses: Record<QuizMode, DayStatus> | null;
  className?: string;
}

/** The three challenges of a day, each a link with its status. */
export function DayCards({ m, locale, date, statuses, className = '' }: Props) {
  return (
    <ul
      className={`grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3 ${className}`}
      aria-label={m.daily.modesLabel}
    >
      {QUIZ_MODES.map((mode) => {
        const status = statuses?.[mode] ?? null;
        const done = status?.kind === 'done' ? status.result : null;
        const action = !status
          ? m.daily.loading
          : status.kind === 'done'
            ? m.daily.view
            : status.kind === 'progress'
              ? m.daily.resume
              : m.daily.play;
        const content = (
          <>
            <span className={done ? 'text-muted' : 'text-ocean'}>
              <ModeIcon mode={mode} />
            </span>
            <span className="grid min-w-0 gap-1">
              <span className="font-display text-xl font-bold text-ink">{m.modes[mode].name}</span>
              <span className="text-sm text-muted">
                {!status ? (
                  m.daily.loading
                ) : done ? (
                  <>
                    <span className="tabular font-bold text-ink">
                      {m.daily.score(done.correct, done.total)}
                    </span>
                    {', '}
                    <span className="tabular">{formatDuration(done.totalMs)}</span>
                    {!done.completed && ` (${m.daily.abandoned})`}
                  </>
                ) : status.kind === 'progress' ? (
                  m.daily.inProgress
                ) : (
                  m.daily.notPlayed
                )}
              </span>
            </span>
            <span
              className={[
                'mt-auto rounded-xl px-4 py-2 text-center',
                done ? 'btn-secondary' : 'btn-primary',
              ].join(' ')}
              aria-hidden="true"
            >
              {action}
            </span>
          </>
        );
        const card =
          'flex h-full flex-row items-center gap-4 rounded-2xl border-2 p-4 sm:flex-col sm:items-stretch sm:p-5';
        return (
          <li key={mode}>
            {date && status ? (
              <a
                href={routes.daily(locale, date, mode)}
                className={`${card} border-line transition-colors hover:border-ocean [&>span:last-child]:ml-auto sm:[&>span:last-child]:ml-0`}
              >
                {content}
              </a>
            ) : (
              <div className={`${card} border-line`} aria-busy="true">
                {content}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
