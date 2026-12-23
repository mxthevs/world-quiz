import { useEffect, useMemo, useState } from 'react';
import { flagUrl, loadLocaleData } from '@/data/dataset';
import type { LocaleData } from '@/data/types';
import { QUIZ_MODES, parseConfigKey } from '@/domain/config';
import { formatDate, formatDuration, t, type Locale } from '@/i18n';
import { routes } from '@/i18n/routes';
import { repository, type GameRecord, type Stats } from '@/storage/repository';
import { formatDay } from '../daily/dates';
import { DialogProvider, useDialog } from '../shared/dialog/DialogProvider';
import { confirmLoss } from '../shared/dialog/presets';
import { describeConfig } from '../shared/describe';

export default function HistoryApp({ locale }: { locale: Locale }) {
  return (
    <DialogProvider variantLabels={t(locale).dialog.variants}>
      <History locale={locale} />
    </DialogProvider>
  );
}

function History({ locale }: { locale: Locale }) {
  const m = t(locale);
  const dialog = useDialog();
  const repo = repository();
  const [history, setHistory] = useState<GameRecord[]>([]);
  const [records, setRecords] = useState<GameRecord[]>([]);
  const [stats, setStats] = useState<Stats>({});
  const [loc, setLoc] = useState<LocaleData | null>(null);

  const reload = () => {
    setHistory(repo.getHistory());
    setRecords(Object.values(repo.getRecords()).sort((a, b) => b.playedAt - a.playedAt));
    setStats(repo.getStats());
  };

  useEffect(() => {
    reload();
    void loadLocaleData(locale).then(setLoc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale]);

  const clear = async () => {
    if (!(await dialog.confirm(confirmLoss(m.history.clearDialog)))) return;
    repo.clearAll();
    reload();
  };

  const hardest = useMemo(() => {
    return QUIZ_MODES.map((mode) => ({
      mode,
      items: Object.entries(stats[mode] ?? {})
        .filter(([, s]) => s.skipped > 0)
        .sort((a, b) => {
          return (
            b[1].skipped / (b[1].skipped + b[1].correct) -
              a[1].skipped / (a[1].skipped + a[1].correct) || b[1].skipped - a[1].skipped
          );
        })
        .slice(0, 8),
    })).filter((x) => x.items.length > 0);
  }, [stats]);

  if (history.length === 0) {
    return (
      <div className="grid justify-items-start gap-4 py-10">
        <p className="text-muted">{m.history.empty}</p>
        <a href={routes.home(locale)} className="btn-primary px-6 py-3 text-lg">
          {m.nav.daily}
        </a>
      </div>
    );
  }

  return (
    <div className="grid gap-12">
      <section>
        <h2 className="mb-4 text-2xl font-bold">{m.history.records}</h2>
        {records.length === 0 ? (
          <p className="text-muted">{m.history.noRecords}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {records.map((r) => {
              const c = parseConfigKey(r.configKey) ?? r.config;
              return (
                <li key={r.configKey} className="rounded-2xl border border-line p-4">
                  <p className="font-display text-lg font-bold">{m.modes[c.mode].name}</p>
                  <p className="text-sm text-muted">{describeConfig(m, c)}</p>
                  <p className="tabular mt-2 text-xl font-bold">
                    {r.correct}/{r.total}, {formatDuration(r.totalMs)}
                  </p>
                  <p className="text-xs text-muted">{formatDate(locale, r.playedAt)}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">{m.history.hardest}</h2>
        {hardest.length === 0 || !loc ? (
          <p className="text-muted">{m.history.hardestEmpty}</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-3">
            {hardest.map(({ mode, items }) => (
              <div key={mode}>
                <h3 className="mb-2 font-bold">{m.modes[mode].name}</h3>
                <ul className="grid gap-1.5">
                  {items.map(([id, s]) => {
                    const e = loc.entities[id];
                    if (!e) return null;
                    return (
                      <li key={id} className="flex items-center gap-2 text-sm">
                        <img
                          src={flagUrl(id)}
                          alt=""
                          className="h-[18px] w-6 rounded-sm ring-1 ring-line"
                          loading="lazy"
                        />
                        <a
                          className="underline-offset-4 hover:underline"
                          href={routes.country(locale, e.slug)}
                        >
                          {e.name}
                        </a>
                        <span className="tabular ml-auto text-muted">
                          {s.skipped}/{s.skipped + s.correct}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">{m.history.recent}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-line">
                <th className="py-2 pr-4 font-normal">{m.history.columns.date}</th>
                <th className="py-2 pr-4 font-normal">{m.history.columns.mode}</th>
                <th className="py-2 pr-4 font-normal">{m.history.columns.setup}</th>
                <th className="py-2 pr-4 text-right font-normal">{m.history.columns.score}</th>
                <th className="py-2 text-right font-normal">{m.history.columns.time}</th>
              </tr>
            </thead>
            <tbody>
              {history.slice(0, 100).map((r) => (
                <tr key={r.id} className="border-b border-line">
                  <td className="py-2 pr-4 whitespace-nowrap">{formatDate(locale, r.playedAt)}</td>
                  <td className="py-2 pr-4">{m.modes[r.config.mode].name}</td>
                  <td className="py-2 pr-4 text-muted">
                    {r.daily
                      ? m.history.daily(formatDay(locale, r.daily))
                      : describeConfig(m, r.config)}
                    {r.challenge && <span className="ml-2">({m.history.challenge})</span>}
                    {r.practice && <span className="ml-2">({m.history.practice})</span>}
                    {!r.completed && (
                      <span className="ml-2 text-skip">({m.history.abandoned})</span>
                    )}
                  </td>
                  <td className="tabular py-2 pr-4 text-right">
                    {r.correct}/{r.total}
                  </td>
                  <td className="tabular py-2 text-right">{formatDuration(r.totalMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div>
        <button
          type="button"
          className="text-sm text-muted underline underline-offset-4 hover:text-ink"
          onClick={() => void clear()}
        >
          {m.history.clear}
        </button>
      </div>
    </div>
  );
}
