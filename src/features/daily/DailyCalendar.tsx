import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { QUIZ_MODES } from '@/domain/config';
import { DAILY_EPOCH, addDays, dayStart } from '@/domain/daily';
import type { Locale, Messages } from '@/i18n';
import { formatDay, formatMonth } from './dates';
import type { DayStatus } from './status';

interface Props {
  m: Messages;
  locale: Locale;
  /** Latest released day: later days are disabled. */
  latest: string;
  selected: string;
  onSelect: (date: string) => void;
  status: (date: string) => Record<(typeof QUIZ_MODES)[number], DayStatus>;
}

const monthOf = (key: string) => `${key.slice(0, 7)}-01`;
const addMonths = (month: string, n: number) => {
  const d = new Date(dayStart(month));
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
};
const weekday = (key: string) => new Date(dayStart(key)).getUTCDay();

/** Weeks of a month (Sunday first); null pads the days of other months. */
function weeks(month: string): (string | null)[][] {
  const cells: (string | null)[] = Array.from({ length: weekday(month) }, () => null);
  for (let d = month; d.slice(0, 7) === month.slice(0, 7); d = addDays(d, 1)) cells.push(d);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/**
 * Month grid of daily challenges from the launch to the latest day, following
 * the WAI-ARIA date grid keyboard pattern: arrows move by day and week,
 * Home/End to the week's ends, PageUp/PageDown by month.
 */
export function DailyCalendar({ m, locale, latest, selected, onSelect, status }: Props) {
  const [month, setMonth] = useState(monthOf(selected));
  const [focus, setFocus] = useState(selected);
  const gridRef = useRef<HTMLTableElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    setMonth(monthOf(selected));
    setFocus(selected);
  }, [selected]);

  // Keyboard moves the focus to the new day once it is rendered.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focus}"]`)?.focus();
  }, [focus, month]);

  const firstMonth = monthOf(DAILY_EPOCH);
  const lastMonth = monthOf(latest);
  const clamp = (d: string) => (d < DAILY_EPOCH ? DAILY_EPOCH : d > latest ? latest : d);

  const moveTo = (d: string) => {
    const next = clamp(d);
    moved.current = true;
    setFocus(next);
    setMonth(monthOf(next));
  };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, date: string) => {
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(date, -1),
      ArrowRight: () => addDays(date, 1),
      ArrowUp: () => addDays(date, -7),
      ArrowDown: () => addDays(date, 7),
      Home: () => addDays(date, -weekday(date)),
      End: () => addDays(date, 6 - weekday(date)),
      PageUp: () => addMonths(date, -1),
      PageDown: () => addMonths(date, 1),
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    moveTo(move());
  };

  const weekdays = Array.from({ length: 7 }, (_, i) => {
    // 2027-01-03 is a Sunday.
    const d = addDays('2027-01-03', i);
    return {
      short: formatDay(locale, d, { dateStyle: undefined, weekday: 'narrow' }),
      long: formatDay(locale, d, { dateStyle: undefined, weekday: 'long' }),
    };
  });

  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2">
        <h2 id="calendar-month" className="mr-auto text-xl font-bold capitalize" aria-live="polite">
          {formatMonth(locale, month)}
        </h2>
        <button
          type="button"
          className="btn-ghost p-2 disabled:opacity-40"
          aria-label={m.daily.previousMonth}
          disabled={month <= firstMonth}
          onClick={() => setMonth(addMonths(month, -1))}
        >
          <Chevron dir="left" />
        </button>
        <button
          type="button"
          className="btn-ghost p-2 disabled:opacity-40"
          aria-label={m.daily.nextMonth}
          disabled={month >= lastMonth}
          onClick={() => setMonth(addMonths(month, 1))}
        >
          <Chevron dir="right" />
        </button>
      </div>
      <table ref={gridRef} className="w-full table-fixed" aria-labelledby="calendar-month">
        <thead>
          <tr>
            {weekdays.map((w) => (
              <th key={w.long} scope="col" className="pb-1 text-xs font-normal text-muted">
                <abbr title={w.long} className="no-underline">
                  {w.short}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks(month).map((week, i) => (
            <tr key={i}>
              {week.map((date, j) => {
                if (!date) return <td key={j} />;
                const open = date >= DAILY_EPOCH && date <= latest;
                const st = open ? status(date) : null;
                const played = st ? QUIZ_MODES.filter((mode) => st[mode].kind === 'done') : [];
                const label = [
                  formatDay(locale, date, { dateStyle: 'long' }),
                  open && m.daily.played(played.length),
                ]
                  .filter(Boolean)
                  .join(', ');
                const tabbable = date === (monthOf(focus) === month ? focus : null);
                return (
                  <td key={date} className="p-0.5">
                    <button
                      type="button"
                      data-date={date}
                      aria-label={label}
                      aria-disabled={!open || undefined}
                      aria-pressed={date === selected}
                      aria-current={date === latest ? 'date' : undefined}
                      tabIndex={tabbable || (monthOf(focus) !== month && date === month) ? 0 : -1}
                      onKeyDown={(e) => onKey(e, date)}
                      onClick={() => {
                        setFocus(date);
                        if (open) onSelect(date);
                      }}
                      className={[
                        'grid aspect-square w-full place-items-center content-center gap-1 rounded-lg text-sm',
                        open ? 'hover:bg-panel' : 'cursor-default text-muted opacity-50',
                        date === selected ? 'bg-ocean-soft font-bold text-ink' : '',
                        date === latest ? 'ring-2 ring-ocean' : '',
                      ].join(' ')}
                    >
                      <span className="tabular">{Number(date.slice(8))}</span>
                      <span className="flex h-1.5 gap-0.5" aria-hidden="true">
                        {open &&
                          QUIZ_MODES.map((mode) => {
                            const s = st?.[mode];
                            const tone =
                              s?.kind === 'done'
                                ? s.result.completed
                                  ? 'bg-ok'
                                  : 'bg-skip'
                                : 'bg-line';
                            return <span key={mode} className={`size-1.5 rounded-full ${tone}`} />;
                          })}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={dir === 'left' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
    </svg>
  );
}
