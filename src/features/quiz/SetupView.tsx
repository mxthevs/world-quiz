import { useMemo, type ReactElement } from 'react';
import { ENTITIES } from '@/data/dataset';
import {
  type GameConfig,
  type QuizMode,
  QUIZ_MODES,
  QUICK_GAME_SIZE,
  REGIONS,
  SCOPES,
  eligibleEntities,
} from '@/domain/config';
import { formatDuration, type Messages } from '@/i18n';
import type { GameRecord } from '@/storage/repository';
import { Segmented } from '../shared/Segmented';

interface Props {
  m: Messages;
  config: GameConfig;
  onChange: (c: GameConfig) => void;
  onStart: () => void;
  best: GameRecord | null;
  ready: boolean;
}

const MODE_ICON: Record<QuizMode, ReactElement> = {
  flag: (
    <svg viewBox="0 0 48 36" className="h-9 w-12" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="46"
        height="34"
        rx="3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect x="1" y="1" width="15.3" height="34" fill="currentColor" opacity=".9" />
      <rect x="31.7" y="1" width="15.3" height="34" fill="currentColor" opacity=".35" />
    </svg>
  ),
  silhouette: (
    <svg viewBox="0 0 48 36" className="h-9 w-12" aria-hidden="true">
      <path
        fill="currentColor"
        d="M9 6l7-3 6 3 7-1 5 4 6 1 2 6-4 4 1 6-5 5-7-1-4 4-6-2-2-5-6-2-3-6 2-5z"
      />
    </svg>
  ),
  capital: (
    <svg
      viewBox="0 0 48 36"
      className="h-9 w-12"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
    >
      <path d="M24 33s-10-9.5-10-17a10 10 0 0 1 20 0c0 7.5-10 17-10 17z" />
      <path
        d="M24 10.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  ),
};

export function SetupView({ m, config, onChange, onStart, best, ready }: Props) {
  const pool = useMemo(() => eligibleEntities(ENTITIES, config).length, [config]);
  const countFor = (scope: GameConfig['scope']) => {
    return eligibleEntities(ENTITIES, { ...config, scope }).length;
  };
  const regionCount = (region: GameConfig['region']) => {
    return eligibleEntities(ENTITIES, { ...config, region }).length;
  };
  const total = config.length === 'quick' ? Math.min(QUICK_GAME_SIZE, pool) : pool;
  const set = <K extends keyof GameConfig>(k: K, v: GameConfig[K]) => {
    return onChange({ ...config, [k]: v });
  };

  return (
    <div className="grid gap-8 pt-6 sm:pt-10">
      <h1 className="max-w-[18ch] font-display text-4xl leading-[1.05] font-extrabold sm:text-6xl">
        {m.app.tagline}
      </h1>
      <form
        className="grid gap-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (pool > 0 && ready) onStart();
        }}
      >
        <fieldset>
          <legend className="mb-2 text-sm text-muted">{m.setup.mode}</legend>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {QUIZ_MODES.map((mode) => {
              const active = mode === config.mode;
              return (
                <label
                  key={mode}
                  className={[
                    'flex cursor-pointer flex-col gap-3 rounded-2xl border-2 p-3 transition-colors sm:p-5',
                    'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ocean',
                    active
                      ? 'border-ocean bg-ocean-soft text-ink'
                      : 'border-line text-muted hover:border-muted hover:text-ink',
                  ].join(' ')}
                >
                  <input
                    type="radio"
                    name="mode"
                    value={mode}
                    checked={active}
                    onChange={() => set('mode', mode)}
                    className="sr-only"
                  />
                  <span className={active ? 'text-ocean' : ''}>{MODE_ICON[mode]}</span>
                  <span>
                    <span className="block font-display text-lg font-bold text-ink sm:text-xl">
                      {m.modes[mode].name}
                    </span>
                    <span className="mt-1 hidden text-sm sm:block">
                      {m.modes[mode].description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="grid gap-6 sm:grid-cols-2">
          <Segmented
            label={m.setup.scope}
            value={config.scope}
            onChange={(v) => set('scope', v)}
            wrap
            options={SCOPES.map((s) => ({
              value: s,
              label: `${m.scopes[s]} (${countFor(s)})`,
              hint: m.scopeHints[s],
            }))}
          />
          <Segmented
            label={m.setup.length}
            value={config.length}
            onChange={(v) => set('length', v)}
            options={[
              { value: 'quick', label: `${m.lengths.quick} (${Math.min(QUICK_GAME_SIZE, pool)})` },
              { value: 'full', label: `${m.lengths.full} (${pool})` },
            ]}
          />
        </div>

        <Segmented
          label={m.setup.region}
          value={config.region}
          onChange={(v) => set('region', v)}
          wrap
          options={REGIONS.map((r) => ({
            value: r,
            label: m.regions[r],
            disabled: regionCount(r) === 0,
          }))}
        />

        <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
          <button
            type="submit"
            disabled={pool === 0 || !ready}
            className="rounded-xl bg-ocean px-8 py-3.5 font-display text-xl font-extrabold text-paper hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {m.setup.start}
          </button>
          <div className="text-sm">
            {pool === 0 ? (
              <p className="text-skip">{m.setup.empty}</p>
            ) : (
              <>
                <p className="font-bold">{m.setup.questions(total)}</p>
                <p className="text-muted">
                  {m.setup.best}:{' '}
                  {best ? (
                    <span className="tabular text-ink">
                      {best.correct}/{best.total}, {formatDuration(best.totalMs)}
                    </span>
                  ) : (
                    m.setup.noBest
                  )}
                </p>
              </>
            )}
          </div>
          <p className="text-sm text-muted sm:ml-auto">{m.setup.keyboardHint}</p>
        </div>
      </form>
    </div>
  );
}
