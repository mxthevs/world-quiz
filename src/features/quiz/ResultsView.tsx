import { useEffect, useRef, useState } from 'react';
import { flagUrl } from '@/data/dataset';
import type { LocaleData } from '@/data/types';
import type { GameState, GameSummary } from '@/domain/game';
import { formatDuration, formatNumber, type Locale, type Messages } from '@/i18n';
import { routes } from '@/i18n/routes';
import type { SaveResult } from '@/storage/repository';
import { answerText } from './PlayView';

interface Props {
  m: Messages;
  locale: Locale;
  loc: LocaleData;
  game: GameState;
  summary: GameSummary;
  save: SaveResult;
  onPlayAgain: () => void;
  onChangeSetup: () => void;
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
}: Props) {
  const againRef = useRef<HTMLButtonElement>(null);
  // A "late" Enter from the last answer must not restart the game.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    againRef.current?.focus();
    const t = window.setTimeout(() => setArmed(true), 700);
    return () => window.clearTimeout(t);
  }, []);

  const prev = save.previousBest;
  const skippedIds = game.results.filter((r) => r.outcome === 'skipped').map((r) => r.id);
  const mode = game.config.mode;

  const comparison: string[] = [];
  if (prev && summary.completed) {
    const dc = summary.correct - prev.correct;
    const ds = summary.skipped - prev.skipped;
    const dt = summary.totalMs - prev.totalMs;
    if (dc > 0) comparison.push(m.results.moreCorrect(dc));
    if (dc < 0) comparison.push(m.results.fewerCorrect(-dc));
    if (ds < 0) comparison.push(m.results.fewerSkips(-ds));
    if (ds > 0) comparison.push(m.results.moreSkips(ds));
    if (dt < 0) comparison.push(m.results.faster(formatDuration(-dt)));
    if (dt > 0) comparison.push(m.results.slower(formatDuration(dt)));
  }
  const best = save.isNewRecord ? save.record : prev;

  return (
    <section className="grid gap-8" aria-labelledby="results-title">
      <header className="grid gap-2">
        <h1 id="results-title" className="text-3xl font-extrabold sm:text-4xl">
          {summary.completed ? m.results.title : m.results.abandonedTitle}
        </h1>
        {!summary.completed && <p className="text-muted">{m.results.abandonedNote}</p>}
        {save.isNewRecord && (
          <p className="font-display text-xl font-bold text-ok" role="status">
            {prev ? m.results.newRecord : m.results.firstRecord}
          </p>
        )}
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

      {summary.completed && best && (
        <div className="grid gap-1 rounded-2xl border border-line p-4 sm:p-5">
          <p className="text-sm text-muted">{m.results.personalBest}</p>
          <p className="tabular font-bold">
            {best.correct}/{best.total}, {formatDuration(best.totalMs)}
          </p>
          {prev && !save.isNewRecord && comparison.length > 0 && (
            <p className="text-sm text-muted">
              {m.results.comparison}: {comparison.join(', ')}
            </p>
          )}
          {prev && save.isNewRecord && comparison.length > 0 && (
            <p className="text-sm text-ok">{comparison.join(', ')}</p>
          )}
          {prev && comparison.length === 0 && (
            <p className="text-sm text-muted">{m.results.sameAsBest}</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          ref={againRef}
          type="button"
          onClick={() => armed && onPlayAgain()}
          className="rounded-xl bg-ocean px-6 py-3 font-display text-lg font-extrabold text-paper hover:opacity-90"
        >
          {m.results.playAgain}
        </button>
        <button
          type="button"
          onClick={onChangeSetup}
          className="rounded-xl border-2 border-line px-5 py-3 font-bold hover:border-muted"
        >
          {m.results.changeSetup}
        </button>
      </div>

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
                    className="h-6 w-8 rounded-sm shadow-[0_0_0_1px_var(--color-line)]"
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
