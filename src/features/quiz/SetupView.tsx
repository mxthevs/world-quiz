import { useMemo } from 'react';
import { ENTITIES } from '@/data/dataset';
import {
  type GameConfig,
  QUIZ_MODES,
  QUICK_GAME_SIZE,
  REGIONS,
  SCOPES,
  eligibleEntities,
} from '@/domain/config';
import { formatDuration, type Messages } from '@/i18n';
import type { GameRecord } from '@/storage/repository';
import { ModeIcon } from '../shared/ModeIcon';
import { Segmented } from '../shared/Segmented';

interface Props {
  m: Messages;
  config: GameConfig;
  onChange: (c: GameConfig) => void;
  onStart: () => void;
  best: GameRecord | null;
  ready: boolean;
  /** Shown above the setup, e.g. why a challenge link could not be opened. */
  notice?: string | null;
  className?: string;
}

export function SetupView({
  m,
  config,
  onChange,
  onStart,
  best,
  ready,
  notice,
  className = '',
}: Props) {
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
    <div className={`grid gap-8 pt-6 sm:pt-10 ${className}`}>
      {notice && (
        <p role="status" className="max-w-prose font-bold text-skip">
          {notice}
        </p>
      )}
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
                  <span className={active ? 'text-ocean' : ''}>
                    <ModeIcon mode={mode} />
                  </span>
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
            className="btn-primary px-8 py-3.5 text-xl"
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
