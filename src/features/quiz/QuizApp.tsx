import { useCallback, useEffect, useState } from 'react';
import { ENTITIES } from '@/data/dataset';
import {
  CHALLENGE_PARAM,
  type Challenge,
  type ChallengeProblem,
  encodeChallenge,
  parseChallenge,
} from '@/domain/challenge';
import { DEFAULT_CONFIG, type GameConfig } from '@/domain/config';
import {
  type GameState,
  type GameSummary,
  answerCorrect,
  createGame,
  newGame,
  skipQuestion,
  summarize,
} from '@/domain/game';
import { randomSeed } from '@/domain/rng';
import { LOCALES, t, type Locale } from '@/i18n';
import { routes } from '@/i18n/routes';
import { repository } from '@/storage/repository';
import { challengeText } from '../daily/share';
import { DialogProvider, useDialog } from '../shared/dialog/DialogProvider';
import { confirmLoss } from '../shared/dialog/presets';
import { ChallengeView } from './ChallengeView';
import { PlayView } from './PlayView';
import { ResultsView } from './ResultsView';
import { SetupView } from './SetupView';
import { useQuizSession } from './useQuizSession';

/** What the page's URL opens. */
type Link =
  /** Before hydration: the URL is not known yet. */
  | { kind: 'unknown' }
  | { kind: 'none' }
  | { kind: 'problem'; problem: ChallengeProblem }
  | { kind: 'challenge'; challenge: Challenge };

function readLink(): Link {
  const text = new URLSearchParams(location.search).get(CHALLENGE_PARAM);
  if (text === null) return { kind: 'none' };
  const parsed = parseChallenge(ENTITIES, text);
  return parsed.ok
    ? { kind: 'challenge', challenge: parsed.challenge }
    : { kind: 'problem', problem: parsed.problem };
}

/** Keeps the challenge (or its absence) in the locale menu's links. */
function syncLocaleLinks() {
  const text = new URLSearchParams(location.search).get(CHALLENGE_PARAM) ?? undefined;
  for (const l of LOCALES) {
    const a = document.querySelector<HTMLAnchorElement>(`[data-locale-menu] a[hreflang="${l}"]`);
    if (a) a.href = routes.play(l, text);
  }
}

/**
 * Free play: pick a mode, scope, region and length; records per configuration.
 * A friend challenge link opens a fixed game with a result to beat instead.
 */
export default function QuizApp({ locale }: { locale: Locale }) {
  return (
    <DialogProvider variantLabels={t(locale).dialog.variants}>
      <FreePlay locale={locale} />
    </DialogProvider>
  );
}

function FreePlay({ locale }: { locale: Locale }) {
  const m = t(locale);
  const dialog = useDialog();
  const repo = repository();
  const [config, setConfig] = useState<GameConfig>(DEFAULT_CONFIG);
  const [link, setLink] = useState<Link>({ kind: 'unknown' });
  const challenge = link.kind === 'challenge' ? link.challenge : null;
  const save = useCallback(
    (game: GameState, summary: GameSummary) => {
      return repo.saveGame(game, summary, locale, Date.now(), { challenge: challenge !== null });
    },
    [repo, locale, challenge],
  );
  const { loc, index, sound, toggleSound, phase, setPhase, begin, step, abandon } = useQuizSession({
    locale,
    mode: config.mode,
    save,
  });
  const [best, setBest] = useState(() => null as ReturnType<typeof repo.getRecord>);

  // A challenge brings its own configuration; otherwise restore the last one.
  useEffect(() => {
    const next = readLink();
    setLink(next);
    syncLocaleLinks();
    const { lastConfig } = repo.getSettings();
    if (next.kind === 'challenge') setConfig(next.challenge.config);
    else if (lastConfig) setConfig(lastConfig);
  }, [repo]);

  const leaveChallenge = () => {
    history.replaceState(null, '', routes.play(locale));
    syncLocaleLinks();
    setLink({ kind: 'none' });
    setConfig(repo.getSettings().lastConfig ?? DEFAULT_CONFIG);
    setPhase({ kind: 'idle' });
  };

  useEffect(() => setBest(repo.getRecord(config)), [config, phase.kind, repo]);

  const start = useCallback(
    (c: GameConfig = config) => {
      if (challenge) {
        void begin(newGame(challenge.config, challenge.seed, challenge.order));
        return;
      }
      if (link.kind === 'problem') {
        // The notice has done its job.
        history.replaceState(null, '', routes.play(locale));
        syncLocaleLinks();
        setLink({ kind: 'none' });
      }
      repo.updateSettings({ lastConfig: c });
      void begin(createGame(ENTITIES, c, randomSeed()));
    },
    [config, repo, begin, challenge, link.kind, locale],
  );

  const askToQuit = async () => {
    if (await dialog.confirm(confirmLoss(m.game.quitDialog)))
      quit(() => setPhase({ kind: 'idle' }));
  };

  /** Ends the current game; saves it to history if at least one question was answered. */
  const quit = (after: () => void) => {
    abandon((g) => g.results.length > 0);
    after();
  };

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
        onRestart={() => quit(() => start())}
        onQuit={() => {
          if (phase.game.results.length === 0) quit(() => setPhase({ kind: 'idle' }));
          else void askToQuit();
        }}
        onToggleSound={toggleSound}
      />
    );
  }

  if (phase.kind === 'results' && loc) {
    const summary = summarize(phase.game);
    const url = new URL(routes.play(locale, encodeChallenge(phase.game, summary)), location.origin);
    return (
      <ResultsView
        m={m}
        locale={locale}
        loc={loc}
        game={phase.game}
        summary={summary}
        save={phase.save}
        onPlayAgain={() => start(phase.game.config)}
        onChangeSetup={challenge ? leaveChallenge : () => setPhase({ kind: 'idle' })}
        challenge={{
          message: challengeText(m, phase.game.config, summary),
          url: url.href,
          target: challenge?.target ?? null,
        }}
      />
    );
  }

  if (challenge) {
    return (
      <ChallengeView
        m={m}
        challenge={challenge}
        ready={!!loc}
        onStart={() => start()}
        onLeave={leaveChallenge}
      />
    );
  }

  return (
    <SetupView
      m={m}
      config={config}
      onChange={setConfig}
      onStart={() => start()}
      best={best}
      notice={link.kind === 'problem' ? m.challenge[link.problem] : null}
      className={link.kind === 'unknown' ? 'when-setup' : ''}
      ready={!!loc}
    />
  );
}
