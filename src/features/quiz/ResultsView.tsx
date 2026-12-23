import { useEffect, useRef, useState } from 'react';
import { flagUrl } from '@/data/dataset';
import type { LocaleData } from '@/data/types';
import type { DailyStats } from '@/domain/daily-stats';
import type { GameState, GameSummary } from '@/domain/game';
import { formatDuration, formatNumber, type Locale, type Messages } from '@/i18n';
import { routes } from '@/i18n/routes';
import type { DailyResult, SaveResult } from '@/storage/repository';
import { shareText } from '../daily/share';
import { type Comparable, compareResults } from '@/domain/scoring';
import { StreakBadge } from '../daily/StreakBadge';
import { ShareNotice, quickShare, useShare } from '../shared/share';
import { ChallengeDialog } from './ChallengeDialog';
import { answerText } from './PlayView';

/** Extra content of a daily challenge's results. */
export interface DailyResultsProps {
  /** The official result (this run's, or the earlier one when this run was practice). */
  result: DailyResult;
  /** This run was a replay. */
  practice: boolean;
  /** Streak and freezes to show with the result. */
  stats: DailyStats;
  /** Absolute URL of the challenge, for the share text. */
  url: string;
  /** The next mode of the same day the player hasn't played, if any. */
  next: { href: string; label: string } | null;
  calendarHref: string;
  /** Share text of the whole day, once every challenge of it is played. */
  dayText: string | null;
}

/** Free play: the friend challenge this game can be sent as, or was an answer to. */
export interface ChallengeResultsProps {
  /** Text to send with the link. */
  message: string;
  url: string;
  /** The result this game had to beat; null when it was not a challenge. */
  target: Comparable | null;
}

interface Props {
  m: Messages;
  locale: Locale;
  loc: LocaleData;
  game: GameState;
  summary: GameSummary;
  /** Absent when showing a stored daily result. */
  save?: SaveResult;
  onPlayAgain: () => void;
  /** Free play only: back to the setup. */
  onChangeSetup?: () => void;
  daily?: DailyResultsProps;
  challenge?: ChallengeResultsProps;
}

export function ResultsView({
  m,
  locale,
  loc,
  game,
  summary,
  save,
  onPlayAgain,
  onChangeSetup,
  daily,
  challenge,
}: Props) {
  const againRef = useRef<HTMLButtonElement>(null);
  // A "late" Enter from the last answer must not restart the game.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    againRef.current?.focus();
    const t = window.setTimeout(() => setArmed(true), 700);
    return () => window.clearTimeout(t);
  }, []);

  const prev = save?.previousBest ?? null;
  const isNewRecord = save?.isNewRecord ?? false;
  const skippedIds = game.results.filter((r) => r.outcome === 'skipped').map((r) => r.id);
  const mode = game.config.mode;

  const comparison = prev && summary.completed ? differences(m, summary, prev) : [];
  const target = challenge?.target ?? null;
  const best = isNewRecord && save ? save.record : prev;
  const { notice, run } = useShare();
  const shareDaily = (text: string, copied: string) => {
    if (armed) void run(quickShare(text), { copied, failed: m.daily.shareFailed });
  };
  const [sending, setSending] = useState(false);
  const title = daily?.practice
    ? m.daily.practiceTitle
    : summary.completed
      ? m.results.title
      : m.results.abandonedTitle;

  return (
    <section className="grid gap-8" aria-labelledby="results-title">
      <header className="grid gap-2">
        <h1 id="results-title" className="text-3xl font-extrabold sm:text-4xl">
          {title}
        </h1>
        {daily?.practice && <p className="text-muted">{m.daily.practiceNote}</p>}
        {!summary.completed && (
          <p className="text-muted">
            {daily && !daily.practice ? m.daily.abandonedNote : m.results.abandonedNote}
          </p>
        )}
        {isNewRecord && (
          <p className="font-display text-xl font-bold text-ok" role="status">
            {prev ? m.results.newRecord : m.results.firstRecord}
          </p>
        )}
        {daily && <StreakBadge m={m} locale={locale} stats={daily.stats} className="text-lg" />}
      </header>

      <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:items-end">
        <div>
          <span className="block text-sm text-muted">{m.results.totalTime}</span>
          <span className="tabular block font-display text-6xl leading-none font-extrabold tracking-tight sm:text-7xl">
            {formatDuration(summary.totalMs)}
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:pl-8">
          <Item label={m.results.correct} value={`${summary.correct}/${summary.total}`} tone="ok" />
          <Item label={m.results.skipped} value={String(summary.skipped)} tone="skip" />
          <Item
            label={m.results.accuracy}
            value={formatNumber(locale, summary.accuracy, {
              style: 'percent',
              maximumFractionDigits: 1,
            })}
          />
          <Item label={m.results.avgTime} value={formatDuration(summary.avgMs)} />
        </dl>
      </div>

      {target && summary.completed && <Verdict m={m} summary={summary} target={target} />}

      {summary.completed && best && (
        <div className="grid gap-1 rounded-2xl border border-line p-4 sm:p-5">
          <p className="text-sm text-muted">{m.results.personalBest}</p>
          <p className="tabular font-bold">
            {best.correct}/{best.total}, {formatDuration(best.totalMs)}
          </p>
          {prev && !isNewRecord && comparison.length > 0 && (
            <p className="text-sm text-muted">
              {m.results.comparison}: {comparison.join(', ')}
            </p>
          )}
          {prev && isNewRecord && comparison.length > 0 && (
            <p className="text-sm text-ok">{comparison.join(', ')}</p>
          )}
          {prev && comparison.length === 0 && (
            <p className="text-sm text-muted">{m.results.sameAsBest}</p>
          )}
        </div>
      )}

      {daily?.practice && (
        <div className="grid gap-1 rounded-2xl border border-line p-4 sm:p-5">
          <p className="text-sm text-muted">{m.daily.officialResult}</p>
          <p className="tabular font-bold">
            {daily.result.correct}/{daily.result.total}, {formatDuration(daily.result.totalMs)}
          </p>
        </div>
      )}

      {daily ? (
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-3">
            {daily.next && (
              <a href={daily.next.href} className="btn-primary px-6 py-3 text-lg">
                {daily.next.label}
              </a>
            )}
            {daily.dayText && (
              <button
                ref={againRef}
                type="button"
                onClick={() => daily.dayText && shareDaily(daily.dayText, m.daily.dayCopied)}
                className="btn-primary px-6 py-3 text-lg"
              >
                {m.daily.shareDay}
              </button>
            )}
            <button
              ref={daily.dayText ? undefined : againRef}
              type="button"
              onClick={() => {
                shareDaily(shareText(m, locale, daily.result, daily.url), m.daily.copied);
              }}
              className="btn-secondary px-5 py-3"
            >
              {daily.dayText ? m.daily.shareOnly(m.modes[mode].name) : m.daily.share}
            </button>
            <button
              type="button"
              onClick={() => armed && onPlayAgain()}
              className="btn-secondary px-5 py-3"
            >
              {m.daily.practice}
            </button>
          </div>
          <ShareNotice notice={notice} />
          {!daily.next && <p className="text-sm text-muted">{m.daily.allDone}</p>}
          <a
            href={daily.calendarHref}
            className="justify-self-start text-sm text-muted underline underline-offset-4 hover:text-ink"
          >
            {m.daily.calendar}
          </a>
        </div>
      ) : (
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-3">
            <button
              ref={againRef}
              type="button"
              onClick={() => armed && onPlayAgain()}
              className="btn-primary px-6 py-3 text-lg"
            >
              {target ? m.challenge.tryAgain : m.results.playAgain}
            </button>
            {challenge && summary.completed && (
              <button
                type="button"
                onClick={() => armed && setSending(true)}
                aria-haspopup="dialog"
                className="btn-secondary px-5 py-3"
              >
                {target ? m.challenge.sendBack : m.challenge.send}
              </button>
            )}
            {onChangeSetup && (
              <button type="button" onClick={onChangeSetup} className="btn-secondary px-5 py-3">
                {target ? m.daily.freePlay : m.results.changeSetup}
              </button>
            )}
          </div>
          {challenge && sending && (
            <ChallengeDialog
              m={m}
              message={challenge.message}
              url={challenge.url}
              onClose={() => setSending(false)}
            />
          )}
        </div>
      )}

      <div>
        <h2 className="mb-3 text-xl font-bold">{m.results.review}</h2>
        {skippedIds.length === 0 ? (
          <p className="text-muted">{m.results.reviewEmpty}</p>
        ) : (
          <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {skippedIds.map((id) => {
              const e = loc.entities[id];
              if (!e) return null;
              return (
                <li key={id} className="flex items-center gap-3">
                  <img
                    src={flagUrl(id)}
                    alt=""
                    className="h-6 w-8 rounded-sm ring-1 ring-line"
                    loading="lazy"
                  />
                  <a
                    className="underline-offset-4 hover:underline"
                    href={routes.country(locale, e.slug)}
                  >
                    {mode === 'capital' ? `${e.name}: ${answerText(mode, loc, id)}` : e.name}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

/** How `a` differs from `b`, in words ("2 more correct", "0:03.20 faster"). */
function differences(m: Messages, a: Comparable, b: Comparable): string[] {
  const out: string[] = [];
  const dc = a.correct - b.correct;
  const ds = a.skipped - b.skipped;
  const dt = a.totalMs - b.totalMs;
  if (dc > 0) out.push(m.results.moreCorrect(dc));
  if (dc < 0) out.push(m.results.fewerCorrect(-dc));
  if (ds < 0) out.push(m.results.fewerSkips(-ds));
  if (ds > 0) out.push(m.results.moreSkips(ds));
  if (dt < 0) out.push(m.results.faster(formatDuration(-dt)));
  if (dt > 0) out.push(m.results.slower(formatDuration(dt)));
  return out;
}

/** The outcome of a friend challenge. */
function Verdict({
  m,
  summary,
  target,
}: {
  m: Messages;
  summary: GameSummary;
  target: Comparable;
}) {
  const order = compareResults(summary, target);
  const verdict = order < 0 ? m.challenge.won : order > 0 ? m.challenge.lost : m.challenge.tied;
  return (
    <div className="grid gap-1 rounded-2xl border border-line p-4 sm:p-5">
      <p
        role="status"
        className={`font-display text-2xl font-bold ${order < 0 ? 'text-ok' : 'text-ink'}`}
      >
        {verdict}
      </p>
      <p className="text-sm text-muted">
        {m.challenge.target}:{' '}
        <span className="tabular font-bold text-ink">
          {target.correct}/{summary.total}, {formatDuration(target.totalMs)}
        </span>
      </p>
      {order !== 0 && (
        <p className="text-sm text-muted">{differences(m, summary, target).join(', ')}</p>
      )}
    </div>
  );
}

function Item({ label, value, tone }: { label: string; value: string; tone?: 'ok' | 'skip' }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd
        className={[
          'tabular font-display text-2xl font-bold',
          tone === 'ok' ? 'text-ok' : tone === 'skip' ? 'text-skip' : '',
        ].join(' ')}
      >
        {value}
      </dd>
    </div>
  );
}
