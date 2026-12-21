// Game session shared by free play (QuizApp) and daily challenges (DailyApp):
// locale names, answer index, sound setting, and the phase machine around the
// pure engine (idle → playing → results).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ENTITIES, loadLocaleData } from '@/data/dataset';
import type { LocaleData } from '@/data/types';
import { PrefixIndex } from '@/domain/answers';
import type { QuizMode } from '@/domain/config';
import { type GameState, type GameSummary, abandonGame, startGame, summarize } from '@/domain/game';
import type { Locale } from '@/i18n';
import { repository, type SaveResult } from '@/storage/repository';
import { LOOKAHEAD, ensureReady, prefetch } from './assets';
import { sounds } from './sound';

export type Phase =
  | { kind: 'idle' }
  | { kind: 'playing'; game: GameState }
  | { kind: 'results'; game: GameState; save: SaveResult };

interface Options {
  locale: Locale;
  /** Mode of the answer index; null while unknown. */
  mode: QuizMode | null;
  /** Saves a finished or abandoned game. */
  save: (game: GameState, summary: GameSummary) => SaveResult;
  /** Called after every transition of a game in progress (start, answer, skip). */
  onProgress?: (game: GameState) => void;
}

export function useQuizSession({ locale, mode, save, onProgress }: Options) {
  const repo = repository();
  const [sound, setSound] = useState(false);
  const [loc, setLoc] = useState<LocaleData | null>(null);
  const [phase, setPhaseState] = useState<Phase>({ kind: 'idle' });
  // Synchronous mirror of the phase: fast events (two keys in the same frame)
  // always see the latest state.
  const phaseRef = useRef<Phase>(phase);
  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  useEffect(() => {
    setSound(repo.getSettings().sound);
    let alive = true;
    void loadLocaleData(locale).then((d) => alive && setLoc(d));
    return () => {
      alive = false;
    };
  }, [locale, repo]);

  const index = useMemo(
    () => (loc && mode ? PrefixIndex.forMode(mode, loc, ENTITIES) : null),
    [loc, mode],
  );

  // Read through a ref, so that toggling the sound mid-game keeps `begin` and
  // `step` stable (effects that depend on them do not run again).
  const soundRef = useRef(sound);
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  const finish = useCallback(
    (game: GameState) => {
      const summary = summarize(game);
      const result = save(game, summary);
      if (soundRef.current && summary.completed) sounds.finish();
      setPhase({ kind: 'results', game, save: result });
    },
    [save, setPhase],
  );

  const starting = useRef(false);
  /**
   * Starts a game once its first image is ready (the timer starts then), or
   * reopens a game already in progress. Returns the playing game, or null.
   */
  const begin = useCallback(
    async (game: GameState, onStarted?: (g: GameState) => void): Promise<GameState | null> => {
      if (starting.current) return null;
      starting.current = true;
      try {
        const m = game.config.mode;
        prefetch(m, game.order.slice(game.index, game.index + 1 + LOOKAHEAD));
        await ensureReady(m, game.order[game.index]);
        const playing = game.status === 'ready' ? startGame(game, performance.now()) : game;
        if (playing.status === 'finished') {
          finish(playing);
          return null;
        }
        onStarted?.(playing);
        onProgress?.(playing);
        setPhase({ kind: 'playing', game: playing });
        window.scrollTo({ top: 0 });
        return playing;
      } finally {
        starting.current = false;
      }
    },
    [finish, onProgress, setPhase],
  );

  const step = useCallback(
    (fn: (g: GameState, now: number) => GameState) => {
      const p = phaseRef.current;
      if (p.kind !== 'playing') return;
      const next = fn(p.game, performance.now());
      if (next.status === 'finished') {
        finish(next);
      } else {
        onProgress?.(next);
        setPhase({ kind: 'playing', game: next });
      }
    },
    [finish, onProgress, setPhase],
  );

  /**
   * Abandons the game in progress. It is saved when `shouldSave` says so, and
   * the abandoned game and its save are returned (null when nothing was playing).
   */
  const abandon = useCallback(
    (shouldSave: (g: GameState) => boolean) => {
      const p = phaseRef.current;
      if (p.kind !== 'playing') return null;
      const game = abandonGame(p.game, performance.now());
      return { game, save: shouldSave(game) ? save(game, summarize(game)) : null };
    },
    [save],
  );

  const toggleSound = useCallback(() => {
    setSound(!sound);
    repo.updateSettings({ sound: !sound });
  }, [repo, sound]);

  return { loc, index, sound, toggleSound, phase, setPhase, begin, step, abandon };
}
