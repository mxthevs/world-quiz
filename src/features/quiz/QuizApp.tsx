import { useCallback, useEffect, useState } from 'react';
import { ENTITIES } from '@/data/dataset';
import { DEFAULT_CONFIG, type GameConfig } from '@/domain/config';
import {
  type GameState,
  type GameSummary,
  answerCorrect,
  createGame,
  skipQuestion,
  summarize,
} from '@/domain/game';
import { randomSeed } from '@/domain/rng';
import { t, type Locale } from '@/i18n';
import { repository } from '@/storage/repository';
import { PlayView } from './PlayView';
import { ResultsView } from './ResultsView';
import { SetupView } from './SetupView';
import { useQuizSession } from './useQuizSession';

/** Free play: pick a mode, scope, region and length; records per configuration. */
export default function QuizApp({ locale }: { locale: Locale }) {
  const m = t(locale);
  const repo = repository();
  const [config, setConfig] = useState<GameConfig>(DEFAULT_CONFIG);
  const save = useCallback(
    (game: GameState, summary: GameSummary) => repo.saveGame(game, summary, locale),
    [repo, locale],
  );
  const { loc, index, sound, toggleSound, phase, setPhase, begin, step, abandon } = useQuizSession({
    locale,
    mode: config.mode,
    save,
  });
  const [best, setBest] = useState(() => null as ReturnType<typeof repo.getRecord>);

  // Restore the last configuration.
  useEffect(() => {
    const s = repo.getSettings();
    if (s.lastConfig) setConfig(s.lastConfig);
  }, [repo]);

  useEffect(() => setBest(repo.getRecord(config)), [config, phase.kind, repo]);

  const start = useCallback(
    (c: GameConfig = config) => {
      repo.updateSettings({ lastConfig: c });
      void begin(createGame(ENTITIES, c, randomSeed()));
    },
    [config, repo, begin],
  );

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
          if (phase.game.results.length === 0 || window.confirm(m.game.quitConfirm))
            quit(() => setPhase({ kind: 'idle' }));
        }}
        onToggleSound={toggleSound}
      />
    );
  }

  if (phase.kind === 'results' && loc) {
    return (
      <ResultsView
        m={m}
        locale={locale}
        loc={loc}
        game={phase.game}
        summary={summarize(phase.game)}
        save={phase.save}
        onPlayAgain={() => start(phase.game.config)}
        onChangeSetup={() => setPhase({ kind: 'idle' })}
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
      ready={!!loc}
    />
  );
}
