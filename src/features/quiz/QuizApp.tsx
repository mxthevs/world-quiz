import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ENTITIES, loadLocaleData } from '@/data/dataset';
import type { LocaleData } from '@/data/types';
import { PrefixIndex } from '@/domain/answers';
import { DEFAULT_CONFIG, type GameConfig } from '@/domain/config';
import {
  type GameState,
  abandonGame,
  answerCorrect,
  createGame,
  skipQuestion,
  startGame,
  summarize,
} from '@/domain/game';
import { randomSeed } from '@/domain/rng';
import { t, type Locale } from '@/i18n';
import { repository, type SaveResult } from '@/storage/repository';
import { PlayView } from './PlayView';
import { ResultsView } from './ResultsView';
import { SetupView } from './SetupView';
import { sounds } from './sound';
import { LOOKAHEAD, ensureReady, prefetch } from './assets';

type Phase =
  | { kind: 'setup' }
  | { kind: 'playing'; game: GameState }
  | { kind: 'results'; game: GameState; save: SaveResult };

export default function QuizApp({ locale }: { locale: Locale }) {
  const m = t(locale);
  const repo = repository();
  const [config, setConfig] = useState<GameConfig>(DEFAULT_CONFIG);
  const [sound, setSound] = useState(false);
  const [loc, setLoc] = useState<LocaleData | null>(null);
  const [phase, setPhaseState] = useState<Phase>({ kind: 'setup' });
  // Synchronous mirror of the phase: fast events (two keys in the same frame)
  // always see the latest state.
  const phaseRef = useRef<Phase>(phase);
  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);
  const [best, setBest] = useState(() => null as ReturnType<typeof repo.getRecord>);

  // Restore preferences and load the locale names.
  useEffect(() => {
    const s = repo.getSettings();
    if (s.lastConfig) setConfig(s.lastConfig);
    setSound(s.sound);
    let alive = true;
    void loadLocaleData(locale).then((d) => alive && setLoc(d));
    return () => {
      alive = false;
    };
  }, [locale, repo]);

  useEffect(() => setBest(repo.getRecord(config)), [config, phase.kind, repo]);

  const index = useMemo(
    () => (loc ? PrefixIndex.forMode(config.mode, loc, ENTITIES) : null),
    [loc, config.mode],
  );

  const finish = useCallback(
    (game: GameState) => {
      const summary = summarize(game);
      const save = repo.saveGame(game, summary, locale);
      if (sound && summary.completed) sounds.finish();
      setPhase({ kind: 'results', game, save });
    },
    [repo, locale, sound, setPhase],
  );

  const starting = useRef(false);
  const start = useCallback(
    async (c: GameConfig = config) => {
      if (starting.current) return;
      starting.current = true;
      try {
        repo.updateSettings({ lastConfig: c });
        const ready = createGame(ENTITIES, c, randomSeed());
        // The timer only starts once the first image is ready to show.
        prefetch(c.mode, ready.order.slice(0, 1 + LOOKAHEAD));
        await ensureReady(c.mode, ready.order[0]);
        const game = startGame(ready, performance.now());
        if (game.status === 'finished') return;
        setPhase({ kind: 'playing', game });
        window.scrollTo({ top: 0 });
      } finally {
        starting.current = false;
      }
    },
    [config, repo, setPhase],
  );

  const step = useCallback(
    (fn: (g: GameState, now: number) => GameState) => {
      const p = phaseRef.current;
      if (p.kind !== 'playing') return;
      const next = fn(p.game, performance.now());
      if (next.status === 'finished') finish(next);
      else setPhase({ kind: 'playing', game: next });
    },
    [finish, setPhase],
  );

  /** Ends the current game; saves it to history if at least one question was answered. */
  const abandon = useCallback(
    (after: () => void) => {
      const p = phaseRef.current;
      if (p.kind === 'playing' && p.game.results.length > 0) {
        const g = abandonGame(p.game, performance.now());
        repo.saveGame(g, summarize(g), locale);
      }
      after();
    },
    [repo, locale],
  );

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    repo.updateSettings({ sound: next });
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
        onRestart={() => abandon(() => void start())}
        onQuit={() => {
          if (phase.game.results.length === 0 || window.confirm(m.game.quitConfirm))
            abandon(() => setPhase({ kind: 'setup' }));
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
        onPlayAgain={() => void start(phase.game.config)}
        onChangeSetup={() => setPhase({ kind: 'setup' })}
      />
    );
  }

  return (
    <SetupView
      m={m}
      config={config}
      onChange={setConfig}
      onStart={() => void start()}
      best={best}
      ready={!!loc}
    />
  );
}
