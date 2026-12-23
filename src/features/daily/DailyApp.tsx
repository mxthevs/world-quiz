// Daily page. One static page serves every daily URL (Cloudflare rewrites
// /<lang>/<daily>/* to it), so the route is read from location after hydration:
//   /en/daily/                  hub: today's challenges and the calendar
//   /en/daily/2027-01-05/       hub on that day
//   /en/daily/2027-01-05/flag/  the challenge

import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  DailyApiError,
  type DailyErrorKind,
  loadDaily,
  serverNow,
  syncClock,
} from '@/data/daily-api';
import type { EntityId } from '@/data/types';
import type { QuizMode } from '@/domain/config';
import {
  DAILY_EPOCH,
  challengeId,
  dailyConfig,
  dailyKey,
  dayStart,
  isDailyMode,
  isReleased,
  parseDailyKey,
} from '@/domain/daily';
import {
  type GameState,
  type GameSummary,
  answerCorrect,
  newGame,
  resumeGame,
  skipQuestion,
  summarize,
} from '@/domain/game';
import { seedFromString } from '@/domain/rng';
import { LOCALES, t, type Locale, type Messages } from '@/i18n';
import { parseDailyPath, routes } from '@/i18n/routes';
import { type DailyResult, type DailyRun, repository } from '@/storage/repository';
import { PlayView } from '../quiz/PlayView';
import { type DailyResultsProps, ResultsView } from '../quiz/ResultsView';
import { useQuizSession } from '../quiz/useQuizSession';
import { ModeIcon } from '../shared/ModeIcon';
import { DialogProvider, useDialog } from '../shared/dialog/DialogProvider';
import { confirmLoss } from '../shared/dialog/presets';
import { Countdown } from './Countdown';
import { DailyCalendar } from './DailyCalendar';
import { DayCards } from './DayCards';
import { ShareDay } from './ShareDay';
import { StatsPanel } from './StatsPanel';
import { formatDay } from './dates';
import { FreePlayLink, NextRelease } from './parts';
import { dayShareText } from './share';
import { dayResults, dayStatuses, nextUnplayed, savedStats } from './status';
import { useDailyClock } from './useDailyClock';
import { useSavedVersion } from './useSavedVersion';
import { cx, variant } from './variant';

type Route = { date: string | null; mode: string | null };

/** Points the locale menu's links at the same day and mode in each locale. */
function syncLocaleLinks(date: string | null, mode: QuizMode | null) {
  for (const l of LOCALES) {
    const a = document.querySelector<HTMLAnchorElement>(`[data-locale-menu] a[hreflang="${l}"]`);
    if (a) a.href = routes.daily(l, date ?? undefined, (date && mode) || undefined);
  }
}

export default function DailyApp({ locale }: { locale: Locale }) {
  return (
    <DialogProvider variantLabels={t(locale).dialog.variants}>
      <DailyRoutes locale={locale} />
    </DialogProvider>
  );
}

function DailyRoutes({ locale }: { locale: Locale }) {
  const [route, setRoute] = useState<Route | null>(null);

  useEffect(() => {
    const read = () => {
      setRoute(parseDailyPath(locale, location.pathname) ?? { date: null, mode: null });
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, [locale]);

  const selectDay = useCallback(
    (date: string) => {
      history.pushState(null, '', routes.daily(locale, date));
      setRoute({ date, mode: null });
    },
    [locale],
  );

  useEffect(() => {
    if (!route) return;
    const date = parseDailyKey(route.date);
    syncLocaleLinks(date, isDailyMode(route.mode) ? route.mode : null);
  }, [route]);

  if (route?.date && route.mode) {
    return (
      <DailyChallenge
        key={`${route.date}/${route.mode}`}
        locale={locale}
        date={route.date}
        mode={route.mode}
      />
    );
  }
  if (route) return <DailyHub locale={locale} requested={route.date} onSelect={selectDay} />;
  // Before hydration the route is unknown: an inline script has already marked
  // whether a challenge URL is open, so a shared challenge link shows a blank
  // page until the challenge renders, not the hub.
  return (
    <>
      <div className="when-challenge" aria-busy="true" />
      <DailyHub locale={locale} requested={null} onSelect={selectDay} className="when-hub" />
    </>
  );
}

// --- Hub ------------------------------------------------------------------

function DailyHub({
  locale,
  requested,
  onSelect,
  className,
}: {
  locale: Locale;
  requested: string | null;
  onSelect: (date: string) => void;
  className?: string;
}) {
  const m = t(locale);
  const repo = repository();
  const clock = useDailyClock();
  const latest = clock?.latest ?? null;
  const valid = parseDailyKey(requested);
  const requestedOk = valid !== null && clock !== null && isReleased(valid, serverNow());
  const selected = requestedOk ? valid : latest;
  // Read from storage after hydration, so the first render matches the server, and on every
  // render: the hub renders rarely, and useSavedVersion renders it again when results change.
  useSavedVersion();
  const statuses = selected ? dayStatuses(repo, selected) : null;
  const stats = latest ? savedStats(repo, latest) : null;

  useEffect(() => {
    document.title = `${m.daily.title} | ${m.app.name}`;
  }, [m]);

  const problem =
    clock && requested && !requestedOk
      ? valid && valid >= DAILY_EPOCH
        ? m.daily.notReleased
        : m.daily.notFound
      : null;

  // Null before hydration: both variants render and CSS shows the right one.
  const phase = clock ? (latest === null ? 'pre' : 'live') : null;
  const pre = variant(phase, 'pre');
  const live = variant(phase, 'live');

  return (
    <div className={cx('grid gap-8 pt-6 sm:gap-10 sm:pt-10', className)}>
      <header className="grid gap-3">
        <h1 className="font-display text-4xl leading-[1.05] font-extrabold sm:text-5xl">
          {m.daily.title}
        </h1>
        <p className="min-h-6 text-lg text-muted">
          {selected
            ? `${selected === latest ? `${m.daily.today}, ` : ''}${formatDay(locale, selected, { dateStyle: 'full' })}`
            : ''}
        </p>
        {problem && (
          <p role="status" className="font-bold text-skip">
            {problem}
          </p>
        )}
      </header>

      {pre.show && (
        <div className={pre.className}>
          <NextRelease m={m} locale={locale} clock={clock} launching />
        </div>
      )}
      {live.show && (
        <div className={cx('grid gap-10 lg:grid-cols-[1fr_20rem] lg:items-start', live.className)}>
          <div className="grid gap-8">
            <DayCards m={m} locale={locale} date={selected} statuses={statuses} />
            {selected && statuses && (
              <ShareDay key={selected} m={m} locale={locale} date={selected} statuses={statuses} />
            )}
            {selected && latest && selected !== latest && (
              <a
                href={routes.daily(locale, latest)}
                onClick={(e) => {
                  e.preventDefault();
                  onSelect(latest);
                }}
                className="justify-self-start text-ocean underline underline-offset-4"
              >
                {m.daily.backToday}
              </a>
            )}
            <div className="border-t border-line pt-6">
              <NextRelease m={m} locale={locale} clock={clock} launching={false} />
            </div>
          </div>
          <section
            aria-label={m.daily.calendarTitle}
            className="rounded-2xl border border-line p-4"
          >
            {latest && selected ? (
              <DailyCalendar
                m={m}
                locale={locale}
                latest={latest}
                selected={selected}
                onSelect={onSelect}
                status={(d) => dayStatuses(repo, d)}
              />
            ) : (
              <p className="text-muted">{m.daily.loading}</p>
            )}
          </section>
        </div>
      )}

      {stats && stats.played > 0 && <StatsPanel m={m} locale={locale} stats={stats} />}

      <FreePlayLink m={m} locale={locale} />
    </div>
  );
}

// --- Challenge ------------------------------------------------------------

type View =
  | { kind: 'loading' }
  | { kind: 'error'; error: DailyErrorKind; releaseAt?: number }
  | { kind: 'intro'; order: EntityId[]; practice: boolean }
  | { kind: 'stored'; order: EntityId[]; result: DailyResult };

/** Wall-clock time of a performance.now() timestamp. */
const wall = (perf: number) => Date.now() - (performance.now() - perf);
/** performance.now() timestamp of a wall-clock time. */
const perf = (wallMs: number) => performance.now() - (Date.now() - wallMs);

/** Server-clock time of a device-clock time: the streak compares results with UTC release days. */
const serverTime = (wallMs: number) => wallMs + (serverNow() - Date.now());

/**
 * The run to save for a game in progress. `previous` is the saved run, if any: its
 * server start is kept, since one derived again later drifts if the device sleeps.
 */
function runOf(game: GameState, previous: DailyRun | null): DailyRun | null {
  if (game.daily === null || game.startedAt === null) return null;
  const id = challengeId(game.daily, game.config.mode);
  const same = previous && challengeId(previous.date, previous.mode) === id ? previous : null;
  const startedAt = wall(game.startedAt);
  return {
    date: game.daily,
    mode: game.config.mode,
    order: game.order,
    results: game.results,
    startedAt,
    questionStartedAt: wall(game.questionStartedAt ?? game.startedAt),
    serverStartedAt: same?.serverStartedAt ?? serverTime(same?.startedAt ?? startedAt),
  };
}

function readyGame(date: string, mode: QuizMode, order: EntityId[]): GameState {
  return newGame(dailyConfig(mode), seedFromString(challengeId(date, mode)), order, date);
}

/**
 * Saves an official run left in progress elsewhere (another day or mode) as
 * quit, at its last activity, before a new official run starts.
 */
function closeStaleRun(locale: Locale, keep: string) {
  const repo = repository();
  const run = repo.getDailyRun();
  if (!run || challengeId(run.date, run.mode) === keep) return;
  const game = resumeGame(
    readyGame(run.date, run.mode, run.order),
    run.results,
    run.startedAt,
    run.questionStartedAt,
  );
  if (game.status !== 'playing') {
    repo.clearDailyRun();
    return;
  }
  const quit = { ...game, status: 'abandoned' as const, finishedAt: run.questionStartedAt };
  repo.saveGame(quit, summarize(quit), locale, serverTime(run.questionStartedAt));
}

/** Summary of a stored result, to show it with ResultsView. */
function storedGame(date: string, r: DailyResult): { game: GameState; summary: GameSummary } {
  const game: GameState = {
    ...readyGame(date, r.mode, r.order),
    status: r.completed ? 'finished' : 'abandoned',
    index: r.outcomes.filter(Boolean).length,
    results: r.order.flatMap((id, i) => {
      const outcome = r.outcomes[i];
      return outcome ? [{ id, outcome, ms: r.times?.[i] ?? 0 }] : [];
    }),
  };
  const answered = game.results.length;
  return {
    game,
    summary: {
      correct: r.correct,
      skipped: r.skipped,
      total: r.total,
      answered,
      accuracy: r.total ? r.correct / r.total : 0,
      totalMs: r.totalMs,
      avgMs: answered ? r.totalMs / answered : 0,
      completed: r.completed,
    },
  };
}

function DailyChallenge({ locale, date, mode }: { locale: Locale; date: string; mode: string }) {
  const dialog = useDialog();
  const m = t(locale);
  const repo = repository();
  const validMode = isDailyMode(mode) ? mode : null;
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const official = useRef(false);

  const save = useCallback(
    (game: GameState, summary: GameSummary) => repo.saveGame(game, summary, locale, serverNow()),
    [repo, locale],
  );
  const onProgress = useCallback(
    (game: GameState) => {
      const run = official.current ? runOf(game, repo.getDailyRun()) : null;
      if (run) repo.saveDailyRun(run);
    },
    [repo],
  );
  const { loc, index, sound, toggleSound, phase, setPhase, begin, step, abandon } = useQuizSession({
    locale,
    mode: validMode,
    save,
    onProgress,
  });

  useEffect(() => {
    if (validMode) {
      document.title = `${m.modes[validMode].name}, ${formatDay(locale, date)} | ${m.daily.title} | ${m.app.name}`;
    }
  }, [m, locale, date, validMode]);

  // Decide what to show: a stored result, a run to resume, or a new challenge.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const key = parseDailyKey(date);
      if (!key || !validMode || key < DAILY_EPOCH) {
        setView({ kind: 'error', error: 'not-found' });
        return;
      }
      await syncClock();
      if (!alive) return;
      if (!isReleased(key, serverNow())) {
        setView({ kind: 'error', error: 'not-released', releaseAt: dayStart(key) });
        return;
      }
      const result = repo.getDailyResult(key, validMode);
      if (result) {
        setView({ kind: 'stored', order: result.order, result });
        return;
      }
      const run = repo.getDailyRun();
      if (run && challengeId(run.date, run.mode) === challengeId(key, validMode)) {
        const resumed = resumeGame(
          readyGame(key, validMode, run.order),
          run.results,
          perf(run.startedAt),
          perf(run.questionStartedAt),
        );
        if (resumed.status === 'playing') {
          official.current = true;
          setView({ kind: 'intro', order: run.order, practice: false });
          void begin(resumed);
          return;
        }
        repo.clearDailyRun();
      }
      try {
        const challenge = await loadDaily(key, validMode);
        if (alive) setView({ kind: 'intro', order: challenge.order, practice: false });
      } catch (e) {
        if (!alive) return;
        const err = e instanceof DailyApiError ? e : new DailyApiError('unavailable');
        setView({ kind: 'error', error: err.kind, releaseAt: err.releaseAt });
      }
    })();
    return () => {
      alive = false;
    };
  }, [date, validMode, repo, begin, attempt]);

  // A challenge that comes out while this page is open loads on its own.
  useEffect(() => {
    if (view.kind !== 'error' || view.error !== 'not-released' || !view.releaseAt) return;
    const wait = Math.max(0, view.releaseAt - serverNow()) + 500;
    if (wait > 2 ** 31 - 1) return;
    const id = window.setTimeout(() => setAttempt((a) => a + 1), wait);
    return () => window.clearTimeout(id);
  }, [view]);

  const start = (order: EntityId[], practice: boolean) => {
    if (!validMode) return;
    official.current = !practice;
    if (!practice) closeStaleRun(locale, challengeId(date, validMode));
    void begin(readyGame(date, validMode, order));
  };

  const askToQuit = async () => {
    const isOfficial = official.current;
    const text = isOfficial ? m.daily.quitDialog : m.game.quitDialog;
    if (!(await dialog.confirm(confirmLoss(text)))) return;
    const quit = abandon((g) => isOfficial || g.results.length > 0);
    if (quit?.save) setPhase({ kind: 'results', game: quit.game, save: quit.save });
    else setPhase({ kind: 'idle' });
  };

  if (!validMode) return <Problem m={m} locale={locale} message={m.daily.notFound} />;

  if (phase.kind === 'playing' && loc && index) {
    return (
      <PlayView
        m={m}
        loc={loc}
        game={phase.game}
        index={index}
        sound={sound}
        onCorrect={() => step(answerCorrect)}
        onSkip={() => step(skipQuestion)}
        onQuit={() => void askToQuit()}
        onToggleSound={toggleSound}
      />
    );
  }

  const dailyProps = (result: DailyResult, practice: boolean): DailyResultsProps => {
    const next = nextUnplayed(repo, date, validMode);
    const day = dayResults(dayStatuses(repo, date));
    const dayUrl = new URL(routes.daily(locale, date), location.origin).href;
    return {
      result,
      practice,
      stats: savedStats(repo, dailyKey(serverNow())),
      url: new URL(routes.daily(locale, date, validMode), location.origin).href,
      next: next
        ? { href: routes.daily(locale, date, next), label: m.daily.nextMode(m.modes[next].name) }
        : null,
      calendarHref: routes.daily(locale, date),
      dayText: day && dayShareText(m, locale, date, day, dayUrl),
    };
  };

  if (phase.kind === 'results' && loc && phase.save.daily) {
    const { result, official: wasOfficial } = phase.save.daily;
    return (
      <ResultsView
        m={m}
        locale={locale}
        loc={loc}
        game={phase.game}
        summary={summarize(phase.game)}
        save={phase.save}
        onPlayAgain={() => start(result.order, true)}
        daily={dailyProps(result, !wasOfficial)}
      />
    );
  }

  if (view.kind === 'stored' && loc) {
    const { game, summary } = storedGame(date, view.result);
    return (
      <ResultsView
        m={m}
        locale={locale}
        loc={loc}
        game={game}
        summary={summary}
        onPlayAgain={() => start(view.order, true)}
        daily={dailyProps(view.result, false)}
      />
    );
  }

  if (view.kind === 'error') {
    if (view.error === 'not-released') {
      return (
        <Problem m={m} locale={locale} message={m.daily.notReleased}>
          {view.releaseAt && (
            <p className="font-display text-4xl font-extrabold">
              <Countdown target={view.releaseAt} />
            </p>
          )}
        </Problem>
      );
    }
    if (view.error === 'outdated') {
      return (
        <Problem m={m} locale={locale} message={m.daily.outdated}>
          <button
            type="button"
            className="btn-primary justify-self-start px-6 py-3"
            onClick={() => location.reload()}
          >
            {m.daily.reload}
          </button>
        </Problem>
      );
    }
    if (view.error === 'unavailable') {
      return (
        <Problem m={m} locale={locale} message={m.daily.unavailable}>
          <button
            type="button"
            className="btn-primary justify-self-start px-6 py-3"
            onClick={() => {
              setView({ kind: 'loading' });
              setAttempt((a) => a + 1);
            }}
          >
            {m.daily.retry}
          </button>
        </Problem>
      );
    }
    return <Problem m={m} locale={locale} message={m.daily.notFound} />;
  }

  const ready = view.kind === 'intro' && !!loc;
  return (
    <div className="grid gap-8 pt-6 sm:pt-10">
      <header className="grid gap-3">
        <p className="text-muted">
          <a
            className="underline underline-offset-4 hover:text-ink"
            href={routes.daily(locale, date)}
          >
            {m.daily.title}, {formatDay(locale, date, { dateStyle: 'long' })}
          </a>
        </p>
        <h1 className="flex items-center gap-4 font-display text-4xl font-extrabold sm:text-6xl">
          <span className="text-ocean">
            <ModeIconLarge mode={validMode} />
          </span>
          {m.modes[validMode].name}
        </h1>
        <p className="max-w-prose text-lg text-muted">{m.modes[validMode].description}</p>
      </header>
      <p className="max-w-prose">{m.daily.rules}</p>
      <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
        <button
          type="button"
          disabled={!ready}
          onClick={() => view.kind === 'intro' && start(view.order, view.practice)}
          className="btn-primary px-8 py-3.5 text-xl"
        >
          {ready ? m.daily.start : m.daily.loading}
        </button>
        <p className="text-sm text-muted">{m.setup.keyboardHint}</p>
      </div>
    </div>
  );
}

function ModeIconLarge({ mode }: { mode: QuizMode }) {
  return (
    <span className="inline-block origin-left scale-125">
      <ModeIcon mode={mode} />
    </span>
  );
}

function Problem({
  m,
  locale,
  message,
  children,
}: {
  m: Messages;
  locale: Locale;
  message: string;
  children?: ReactNode;
}) {
  return (
    <div className="grid gap-6 pt-6 sm:pt-10">
      <h1 className="font-display text-3xl font-extrabold sm:text-4xl">{m.daily.title}</h1>
      <p role="status" className="max-w-prose text-lg">
        {message}
      </p>
      {children}
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <a href={routes.daily(locale)} className="text-ocean underline underline-offset-4">
          {m.daily.calendar}
        </a>
        <a href={routes.play(locale)} className="text-ocean underline underline-offset-4">
          {m.daily.freePlay}
        </a>
      </div>
    </div>
  );
}
