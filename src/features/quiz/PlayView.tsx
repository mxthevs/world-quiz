import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getEntity } from '@/data/dataset';
import type { LocaleData } from '@/data/types';
import { type PrefixIndex, answerKey, matchAnswer } from '@/domain/answers';
import { type GameState, currentQuestion, elapsedMs } from '@/domain/game';
import { formatDuration, type Messages } from '@/i18n';
import { isDialogOpen } from '../shared/dialog/Dialog';
import { Prompt } from './Prompt';
import { LOOKAHEAD, prefetch, release } from './assets';
import { sounds } from './sound';

interface Props {
  m: Messages;
  loc: LocaleData;
  game: GameState;
  index: PrefixIndex;
  sound: boolean;
  onCorrect: () => void;
  onSkip: () => void;
  onQuit: () => void;
  /** Absent for daily challenges, which cannot be restarted. */
  onRestart?: () => void;
  onToggleSound: () => void;
}

interface Reveal {
  kind: 'ok' | 'skip';
  text: string;
  n: number;
}

const REVEAL_MS = 1600;

/** Correct answer text for a question (every capital, if there are several). */
export function answerText(mode: GameState['config']['mode'], loc: LocaleData, id: string): string {
  const e = loc.entities[id];
  if (!e) return id;
  if (mode !== 'capital') return e.name;
  return getEntity(id)
    .capitals.map((c) => e.capitals[c.id]?.name)
    .filter(Boolean)
    .join(' / ');
}

export function PlayView({
  m,
  loc,
  game,
  index,
  sound,
  onCorrect,
  onSkip,
  onQuit,
  onRestart,
  onToggleSound,
}: Props) {
  const id = currentQuestion(game);
  const mode = game.config.mode;
  const key = useMemo(() => (id ? answerKey(mode, loc, getEntity(id)) : null), [id, mode, loc]);

  const [value, setValue] = useState('');
  const [pending, setPending] = useState(false);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [flash, setFlash] = useState<{ kind: 'ok' | 'skip'; n: number } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<HTMLSpanElement>(null);
  const revealTimer = useRef<number | null>(null);
  const gameRef = useRef(game);
  useLayoutEffect(() => {
    gameRef.current = game;
  }, [game]);

  // Timer: updates the DOM directly, without re-rendering React every frame.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (timerRef.current)
        timerRef.current.textContent = formatDuration(
          elapsedMs(gameRef.current, performance.now()),
        );
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Keep the next questions ready and release the answered ones.
  useEffect(() => {
    prefetch(mode, game.order.slice(game.index, game.index + 1 + LOOKAHEAD));
    if (game.index > 1) release(game.order.slice(0, game.index - 1));
  }, [mode, game.index, game.order]);
  useEffect(() => () => release(gameRef.current.order), []);

  const showReveal = (kind: Reveal['kind'], text: string) => {
    if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
    setReveal((r) => ({ kind, text, n: (r?.n ?? 0) + 1 }));
    revealTimer.current = window.setTimeout(() => setReveal(null), REVEAL_MS);
  };

  const commit = useCallback(() => {
    const current = currentQuestion(gameRef.current);
    if (!current) return;
    setPending(false);
    setValue('');
    setFlash((f) => ({ kind: 'ok', n: (f?.n ?? 0) + 1 }));
    if (sound) sounds.correct();
    // In capital mode, show every capital when there is more than one.
    if (mode === 'capital' && getEntity(current).capitals.length > 1)
      showReveal('ok', answerText(mode, loc, current));
    onCorrect();
  }, [mode, loc, onCorrect, sound]);

  const skip = useCallback(() => {
    const current = currentQuestion(gameRef.current);
    if (!current) return;
    setPending(false);
    setValue('');
    setFlash((f) => ({ kind: 'skip', n: (f?.n ?? 0) + 1 }));
    if (sound) sounds.skip();
    showReveal('skip', answerText(mode, loc, current));
    onSkip();
    inputRef.current?.focus();
  }, [mode, loc, onSkip, sound]);

  const onInput = (v: string) => {
    setValue(v);
    if (!key) return;
    // An ambiguous answer ("niger" → "nigeria") only counts with a trailing "." or Enter.
    const r = matchAnswer(v, key, index);
    if (r === 'correct') commit();
    else setPending(r === 'correct-ambiguous');
  };

  // Global shortcuts: Esc skips even outside the input; typing outside the input focuses it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Behind a dialog, Esc closes the dialog instead of skipping.
      if (e.defaultPrevented || e.isComposing || isDialogOpen()) return;
      const inInput = document.activeElement === inputRef.current;
      if (e.key === 'Escape') {
        e.preventDefault();
        skip();
      } else if (!inInput && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [skip]);

  useEffect(
    () => () => {
      if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
    },
    [],
  );

  const correct = game.results.filter((r) => r.outcome === 'correct').length;
  const skipped = game.results.length - correct;
  const total = game.order.length;
  const progress = Math.min(game.index + 1, total);

  return (
    <section className="grid gap-4 sm:gap-6" aria-label={m.modes[mode].name}>
      <div className="flex items-end gap-4 sm:gap-8">
        <Stat label={m.game.progress} value={`${progress}/${total}`} />
        <Stat label={m.game.correct} value={String(correct)} tone="ok" />
        <Stat label={m.game.skipped} value={String(skipped)} tone="skip" />
        <div className="ml-auto text-right">
          <span className="block text-xs text-muted">{m.game.time}</span>
          <span
            ref={timerRef}
            className="tabular block font-display text-3xl leading-none font-extrabold tracking-tight sm:text-5xl"
            role="timer"
            aria-live="off"
          >
            0:00.00
          </span>
        </div>
      </div>
      <div
        className="h-1 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={game.index}
        aria-label={m.game.progress}
      >
        <div
          className="h-full bg-ocean transition-[width] duration-200"
          style={{ width: `${(game.index / total) * 100}%` }}
        />
      </div>

      <div
        key={flash ? `${flash.kind}-${flash.n}` : 'none'}
        className={[
          'plate mx-auto flex aspect-[4/3] max-h-[44dvh] w-full max-w-2xl items-center justify-center overflow-hidden sm:max-h-[52dvh]',
          flash?.kind === 'ok' ? 'flash-ok' : flash?.kind === 'skip' ? 'flash-skip' : '',
        ].join(' ')}
      >
        {id && <Prompt mode={mode} id={id} loc={loc} m={m} />}
      </div>

      <div className="mx-auto grid w-full max-w-2xl gap-2">
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="answer">
            {m.game.answerLabel}
          </label>
          <input
            ref={inputRef}
            id="answer"
            value={value}
            onChange={(e) => onInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                skip();
              } else if (e.key === 'Enter') {
                e.preventDefault();
                if (key && matchAnswer(value, key, index) !== 'none') commit();
              }
            }}
            placeholder={mode === 'capital' ? m.game.placeholderCapital : m.game.placeholderCountry}
            // The answer field is the whole game: it must take focus when a game starts.
            // eslint-disable-next-line jsx-a11y-x/no-autofocus
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
            className="field min-w-0 flex-1 rounded-xl border-2 px-4 py-3 text-xl sm:text-2xl"
          />
          <button
            type="button"
            onClick={skip}
            className="btn-secondary flex shrink-0 items-center gap-2 px-4 sm:px-5"
          >
            {m.game.skip} <kbd className="hidden sm:inline">Esc</kbd>
          </button>
        </div>
        <p className="min-h-6 text-sm sm:text-base" aria-live="polite">
          {pending ? (
            <span className="text-muted">{m.game.confirmHint}</span>
          ) : reveal ? (
            <span key={reveal.n} className={reveal.kind === 'ok' ? 'text-ok' : 'text-skip'}>
              {reveal.kind === 'skip' ? `${m.game.answerWas}: ` : ''}
              <strong>{reveal.text}</strong>
            </span>
          ) : null}
        </p>
      </div>

      <div className="mx-auto flex w-full max-w-2xl gap-1 text-sm text-muted">
        <button
          type="button"
          onClick={onToggleSound}
          className="btn-ghost px-2 py-1"
          aria-pressed={sound}
        >
          {sound ? m.nav.soundOn : m.nav.soundOff}
        </button>
        {onRestart && (
          <button type="button" onClick={onRestart} className="btn-ghost ml-auto px-2 py-1">
            {m.game.restart}
          </button>
        )}
        <button
          type="button"
          onClick={onQuit}
          className={`btn-ghost px-2 py-1 ${onRestart ? '' : 'ml-auto'}`}
        >
          {m.game.quit}
        </button>
      </div>
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'ok' | 'skip' }) {
  return (
    <div>
      <span className="block text-xs text-muted">{label}</span>
      <span
        className={[
          'tabular block font-display text-xl leading-none font-bold sm:text-2xl',
          tone === 'ok' ? 'text-ok' : tone === 'skip' ? 'text-skip' : '',
        ].join(' ')}
      >
        {value}
      </span>
    </div>
  );
}
