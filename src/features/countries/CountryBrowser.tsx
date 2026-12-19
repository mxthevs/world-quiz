import { useEffect, useMemo, useState } from 'react';
import type { Category, ContinentId } from '@/data/types';
import { CONTINENTS } from '@/data/types';
import { normalizeAnswer } from '@/domain/normalize';
import { collator, t, type Locale } from '@/i18n';

export interface BrowserItem {
  id: string;
  name: string;
  href: string;
  flag: string;
  continent: ContinentId;
  category: Category;
  /** Pre-normalized searchable text (names, official name and aliases). */
  search: string;
}

type CategoryFilter = 'all' | 'countries' | Category;

interface Props {
  locale: Locale;
  items: BrowserItem[];
}

/** Reads/writes the filters in the query string, so a filtered URL is shareable. */
function readParams() {
  if (typeof window === 'undefined') return null;
  const p = new URLSearchParams(window.location.search);
  return {
    q: p.get('q') ?? '',
    c: p.get('continente') ?? p.get('continent') ?? 'all',
    k: p.get('cat') ?? 'all',
    s: p.get('ordem') ?? p.get('sort') ?? 'asc',
  };
}

export default function CountryBrowser({ locale, items }: Props) {
  const m = t(locale);
  const [query, setQuery] = useState('');
  const [continent, setContinent] = useState<'all' | ContinentId>('all');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [desc, setDesc] = useState(false);

  useEffect(() => {
    const p = readParams();
    if (!p) return;
    // Only apply what the URL sets: input typed between hydration and this effect must survive.
    if (p.q) setQuery(p.q);
    if ((CONTINENTS as readonly string[]).includes(p.c)) setContinent(p.c as ContinentId);
    if (['countries', 'sovereign', 'observer', 'limited_recognition', 'territory'].includes(p.k))
      setCategory(p.k as CategoryFilter);
    if (p.s === 'desc') setDesc(true);
  }, []);

  useEffect(() => {
    const p = new URLSearchParams();
    if (query) p.set('q', query);
    if (continent !== 'all') p.set(locale === 'pt-BR' ? 'continente' : 'continent', continent);
    if (category !== 'all') p.set('cat', category);
    if (desc) p.set(locale === 'pt-BR' ? 'ordem' : 'sort', 'desc');
    const qs = p.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
  }, [query, continent, category, desc, locale]);

  const sorted = useMemo(() => {
    const c = collator(locale);
    return [...items].sort((a, b) => c.compare(a.name, b.name));
  }, [items, locale]);

  const visible = useMemo(() => {
    const q = normalizeAnswer(query);
    const list = sorted.filter((i) => {
      return (
        (continent === 'all' || i.continent === continent) &&
        (category === 'all' ||
          (category === 'countries' ? i.category !== 'territory' : i.category === category)) &&
        (!q || i.search.includes(q))
      );
    });
    return desc ? list.reverse() : list;
  }, [sorted, query, continent, category, desc]);

  const selectCls =
    'rounded-lg border border-line bg-paper px-3 py-2 text-base text-ink focus:border-ocean focus:outline-none';

  return (
    <div className="grid gap-6">
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
        <label className="grid gap-1 text-sm text-muted">
          {m.countries.search}
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="rounded-lg border border-line bg-paper px-3 py-2 text-base text-ink focus:border-ocean focus:outline-none"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <label className="grid gap-1 text-sm text-muted">
          {m.countries.continent}
          <select
            className={selectCls}
            value={continent}
            onChange={(e) => setContinent(e.target.value as typeof continent)}
          >
            <option value="all">{m.countries.all}</option>
            {CONTINENTS.map((c) => (
              <option key={c} value={c}>
                {m.regions[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm text-muted">
          {m.countries.category}
          <select
            className={selectCls}
            value={category}
            onChange={(e) => setCategory(e.target.value as CategoryFilter)}
          >
            <option value="all">{m.countries.all}</option>
            <option value="countries">{m.scopes.countries}</option>
            <option value="sovereign">{m.categories.sovereign}</option>
            <option value="observer">{m.categories.observer}</option>
            <option value="limited_recognition">{m.categories.limited_recognition}</option>
            <option value="territory">{m.categories.territory}</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm text-muted">
          {m.countries.sort}
          <select
            className={selectCls}
            value={desc ? 'desc' : 'asc'}
            onChange={(e) => setDesc(e.target.value === 'desc')}
          >
            <option value="asc">{m.countries.sortAsc}</option>
            <option value="desc">{m.countries.sortDesc}</option>
          </select>
        </label>
      </div>

      <p className="text-sm text-muted" aria-live="polite">
        {m.countries.count(visible.length)}
      </p>

      {visible.length === 0 ? (
        <p className="py-10 text-center text-muted">{m.countries.empty}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((i) => (
            <li key={i.id}>
              <a
                href={i.href}
                className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-panel"
              >
                <img
                  src={i.flag}
                  alt=""
                  width={32}
                  height={24}
                  loading="lazy"
                  className="h-6 w-8 shrink-0 rounded-sm shadow-[0_0_0_1px_var(--color-line)]"
                />
                <span className="min-w-0 truncate">{i.name}</span>
                {i.category !== 'sovereign' && (
                  <span className="ml-auto shrink-0 text-xs text-muted">
                    {m.categoriesShort[i.category]}
                  </span>
                )}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
