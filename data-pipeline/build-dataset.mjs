// Builds the final World Quiz dataset.
//
// Inputs:
//   - Unicode CLDR (country, region, currency and language names; ISO
//     alpha-3/numeric codes; current currencies; official languages)
//   - countries-list (calling codes)
//   - flag-icons (SVG flags)
//   - data-pipeline/generated/geo.json + silhouettes (pnpm run data:geo)
//   - data-pipeline/generated/maps.json + maps (pnpm run data:geo)
//   - data-pipeline/curated/* (manual curation)
//
// Outputs:
//   - src/data/generated/entities.json
//   - src/data/generated/i18n/<locale>.json
//   - public/flags/<id>.svg
//   - public/silhouettes/<id>.svg
//   - public/maps/<id>[.claim][.detail].svg

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { countries as countriesList } from 'countries-list';
import { CODES } from './lib/entities-universe.mjs';
import { OBSERVERS, LIMITED_RECOGNITION, TERRITORIES, NOTES } from './curated/classification.mjs';
import { NAMES_TABLE } from './curated/names.mjs';
import { CAPITALS_TABLE } from './curated/capitals.mjs';
import { CLAIM_VIEWS } from './lib/claim-views.mjs';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

const LOCALES = {
  en: 'en',
  'pt-BR': 'pt', // CLDR "pt" = Brazilian Portuguese
};

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------
const cldr = {
  codeMappings: require('cldr-core/supplemental/codeMappings.json').supplemental.codeMappings,
  containment: require('cldr-core/supplemental/territoryContainment.json').supplemental
    .territoryContainment,
  currencyData: require('cldr-core/supplemental/currencyData.json').supplemental.currencyData
    .region,
  territories: Object.fromEntries(
    Object.entries(LOCALES).map(([loc, c]) => [
      loc,
      require(`cldr-localenames-full/main/${c}/territories.json`).main[c].localeDisplayNames
        .territories,
    ]),
  ),
  languages: Object.fromEntries(
    Object.entries(LOCALES).map(([loc, c]) => [
      loc,
      require(`cldr-localenames-full/main/${c}/languages.json`).main[c].localeDisplayNames
        .languages,
    ]),
  ),
  currencies: Object.fromEntries(
    Object.entries(LOCALES).map(([loc, c]) => [
      loc,
      require(`cldr-numbers-full/main/${c}/currencies.json`).main[c].numbers.currencies,
    ]),
  ),
};
const geo = JSON.parse(fs.readFileSync(path.join(here, 'generated', 'geo.json'), 'utf8'));
const maps = JSON.parse(fs.readFileSync(path.join(here, 'generated', 'maps.json'), 'utf8'));

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------
const list = (s) => {
  return s
    ? s
        .split(';')
        .map((x) => x.trim())
        .filter(Boolean)
    : [];
};
const uniq = (a) => [...new Set(a)];
export function slugify(s) {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’ʻ.]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
const fail = (msg) => {
  throw new Error(msg);
};

// ---------------------------------------------------------------------------
// Curated tables
// ---------------------------------------------------------------------------
const names = {};
for (const line of NAMES_TABLE.trim().split('\n')) {
  const f = line.split('|');
  if (f.length !== 8) fail(`names.mjs: line with ${f.length} fields: ${line}`);
  const [code, enName, enOfficial, enAliases, ptName, ptOfficial, ptAliases, endonyms] = f;
  names[code] = {
    en: { name: enName, official: enOfficial, aliases: list(enAliases) },
    'pt-BR': { name: ptName, official: ptOfficial, aliases: list(ptAliases) },
    endonyms: list(endonyms),
  };
}
const capitals = {};
for (const line of CAPITALS_TABLE.trim().split('\n')) {
  const f = line.split('|');
  if (f.length !== 6) fail(`capitals.mjs: line with ${f.length} fields: ${line}`);
  const [code, role, enName, enAliases, ptName, ptAliases] = f;
  (capitals[code] ??= []).push({
    role,
    en: { name: enName, aliases: list(enAliases) },
    'pt-BR': { name: ptName || enName, aliases: list(ptAliases) },
  });
}
for (const c of CODES) if (!names[c]) fail(`names.mjs: missing ${c}`);
for (const c of Object.keys(names)) if (!CODES.includes(c)) fail(`names.mjs: unknown code ${c}`);
for (const c of Object.keys(capitals))
  if (!CODES.includes(c)) fail(`capitals.mjs: unknown code ${c}`);

// ---------------------------------------------------------------------------
// Derived rules
// ---------------------------------------------------------------------------

// The English CLDR short name uses "&" and "St."; the quiz spells them out.
function cldrDisplayName(loc, code) {
  const raw = cldr.territories[loc][code];
  if (!raw) fail(`CLDR has no name for ${code} in ${loc}`);
  if (loc !== 'en') return { display: raw, raw };
  return { display: raw.replace(/ & /g, ' and ').replace(/\bSt\. /g, 'Saint '), raw };
}

const ID_OVERRIDES = {
  CD: 'dr-congo',
  CG: 'congo',
  BQ: 'caribbean-netherlands',
  GS: 'south-georgia',
  HM: 'heard-and-mcdonald-islands',
  UM: 'us-minor-outlying-islands',
  VI: 'us-virgin-islands',
  SH: 'saint-helena',
  TF: 'french-southern-lands',
};

const CONTINENT_BY_M49 = {
  '002': 'africa',
  '019': 'americas',
  142: 'asia',
  150: 'europe',
  '009': 'oceania',
};
const subregionOf = {};
const continentOfSubregion = {};
for (const [k, v] of Object.entries(cldr.containment)) {
  if (CONTINENT_BY_M49[k])
    for (const s of v._contains) continentOfSubregion[s] = CONTINENT_BY_M49[k];
}
for (const [k, v] of Object.entries(cldr.containment)) {
  if (!/^\d{3}$/.test(k) || CONTINENT_BY_M49[k] || k === '001' || v._grouping) continue;
  for (const c of v._contains) if (/^[A-Z]{2}$/.test(c)) subregionOf[c] = k;
}

// flag-icons flags identical to the administering country's: left out of the quiz.
const FLAG_NOT_UNIQUE = new Set([
  'BV',
  'SJ',
  'HM',
  'UM',
  'BL',
  'GF',
  'GP',
  'MF',
  'PM',
  'RE',
  'WF',
  'YT',
  'SH',
]);
// Unrecognizable silhouette (atolls scattered across the Pacific).
const SILHOUETTE_EXCLUDED = new Set(['UM']);

// Top-level domains: IANA. Null where the ccTLD is not delegated or is retired.
const TLD_OVERRIDES = { GB: '.uk', XK: null, EH: null, BL: null, MF: null, UM: null };

// The area computed from Natural Earth excludes Antarctica's ice shelves.
const AREA_OVERRIDES = { AQ: 14_200_000 };

// Official languages: countries-list, with additions.
const LANGUAGE_ADD = { CH: ['rm'], ZA: ['nso'] };
// Calling codes: countries-list has outdated codes for Kosovo.
const CALLING_OVERRIDES = { XK: ['+383'] };

function currentCurrencies(code) {
  const hist = cldr.currencyData[code] ?? [];
  return uniq(
    hist
      .flatMap((o) => Object.entries(o))
      .filter(([, v]) => !v._to && v._tender !== 'false')
      .map(([k]) => k),
  );
}

function officialLanguages(code) {
  return uniq([...(countriesList[code]?.languages ?? []), ...(LANGUAGE_ADD[code] ?? [])]);
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------
const entities = [];
const i18n = Object.fromEntries(
  Object.keys(LOCALES).map((l) => [
    l,
    { entities: {}, subregions: {}, currencies: {}, languages: {} },
  ]),
);
const idByCode = {};

for (const code of CODES) {
  const enName = names[code].en.name || cldrDisplayName('en', code).display;
  const id = ID_OVERRIDES[code] ?? slugify(enName);
  if (Object.values(idByCode).includes(id)) fail(`Duplicate ID: ${id}`);
  idByCode[code] = id;
}

let sovereignCount = 0;
for (const code of CODES) {
  const id = idByCode[code];
  const map = cldr.codeMappings[code] ?? {};
  const terr = TERRITORIES[code];
  const category = OBSERVERS.includes(code)
    ? 'observer'
    : LIMITED_RECOGNITION.includes(code)
      ? 'limited_recognition'
      : terr
        ? 'territory'
        : 'sovereign';
  if (category === 'sovereign') sovereignCount++;

  const subregion = code === 'AQ' ? null : (subregionOf[code] ?? fail(`No M49 subregion: ${code}`));
  const continent =
    code === 'AQ'
      ? 'antarctica'
      : (continentOfSubregion[subregion] ?? fail(`No continent: ${code}`));

  const caps = capitals[code] ?? [];
  const capitalIds = caps.map((c) => `${id}--${slugify(c.en.name)}`);
  const currencies = currentCurrencies(code);
  const languages = officialLanguages(code);
  const g = geo[code];
  const phone = countriesList[code]?.phone ?? [];

  const entity = {
    id,
    iso: {
      alpha2: code,
      alpha3: map._alpha3 ?? null,
      numeric: map._numeric ?? null,
      official: code !== 'XK',
    },
    category,
    territoryType: terr?.type ?? null,
    administeredBy: terr?.admin ? idByCode[terr.admin] : null,
    continent,
    subregion,
    capitals: caps.map((c, i) => ({ id: capitalIds[i], role: c.role })),
    currencies,
    tld: code in TLD_OVERRIDES ? TLD_OVERRIDES[code] : `.${code.toLowerCase()}`,
    callingCodes: CALLING_OVERRIDES[code] ?? phone.map((p) => `+${p}`),
    areaKm2: AREA_OVERRIDES[code] ?? (g.areaKm2 >= 10 ? g.areaKm2 : null),
    officialLanguages: languages,
    borders: g.neighbors.map((n) => idByCode[n]).filter(Boolean),
    centroid: g.centroid,
    map: {
      claim: code in CLAIM_VIEWS,
      openStreetMap: [code, `${code}.claim`].some((m) => maps[m]?.openStreetMap === true),
    },
    eligibility: {
      flag: !FLAG_NOT_UNIQUE.has(code),
      silhouette: !SILHOUETTE_EXCLUDED.has(code),
      capital: caps.length > 0,
    },
  };
  entities.push(entity);

  for (const loc of Object.keys(LOCALES)) {
    const n = names[code][loc];
    const { display, raw } = cldrDisplayName(loc, code);
    const name = n.name || display;
    const cldrAlts = Object.entries(cldr.territories[loc])
      .filter(([k]) => k.startsWith(`${code}-alt-`))
      .map(([, v]) => v);
    const aliases = uniq([raw, display, ...cldrAlts, ...n.aliases, ...names[code].endonyms]).filter(
      (a) => a !== name,
    );
    i18n[loc].entities[id] = {
      name,
      officialName: n.official || name,
      aliases,
      slug: loc === 'en' ? id : slugify(name),
      capitals: Object.fromEntries(
        caps.map((c, i) => [
          capitalIds[i],
          { name: c[loc].name, aliases: uniq(c[loc].aliases).filter((a) => a !== c[loc].name) },
        ]),
      ),
      note: NOTES[code]?.[loc === 'en' ? 'en' : 'pt'] ?? null,
      claimNote: CLAIM_VIEWS[code]?.[loc === 'en' ? 'en' : 'pt'] ?? null,
    };
    if (subregion && !i18n[loc].subregions[subregion]) {
      i18n[loc].subregions[subregion] = cldr.territories[loc][subregion];
    }
    for (const cur of currencies) {
      const c = cldr.currencies[loc][cur];
      if (c)
        i18n[loc].currencies[cur] = {
          name: capitalize(c.displayName),
          symbol: c['symbol-alt-narrow'] ?? c.symbol ?? cur,
        };
    }
    for (const lang of languages) {
      const ln = cldr.languages[loc][lang] ?? cldr.languages[loc][lang.split('-')[0]];
      if (ln) i18n[loc].languages[lang] = capitalize(ln);
    }
  }
}

function capitalize(s) {
  return s.charAt(0).toLocaleUpperCase('pt-BR') + s.slice(1);
}

if (sovereignCount !== 193) fail(`Expected 193 UN members, found ${sovereignCount}`);

// Localized slugs, unique per locale.
for (const loc of Object.keys(LOCALES)) {
  const seen = new Map();
  for (const [id, e] of Object.entries(i18n[loc].entities)) {
    if (seen.has(e.slug))
      e.slug = `${e.slug}-${entities.find((x) => x.id === id).iso.alpha2.toLowerCase()}`;
    seen.set(e.slug, id);
  }
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------
const outData = path.join(root, 'src', 'data', 'generated');
fs.mkdirSync(path.join(outData, 'i18n'), { recursive: true });
fs.writeFileSync(path.join(outData, 'entities.json'), JSON.stringify(entities, null, 1) + '\n');
for (const loc of Object.keys(LOCALES)) {
  fs.writeFileSync(
    path.join(outData, 'i18n', `${loc}.json`),
    JSON.stringify(i18n[loc], null, 1) + '\n',
  );
}

const flagsDir = path.join(root, 'public', 'flags');
const silDir = path.join(root, 'public', 'silhouettes');
const mapsDir = path.join(root, 'public', 'maps');
for (const d of [flagsDir, silDir, mapsDir]) {
  fs.rmSync(d, { recursive: true, force: true });
  fs.mkdirSync(d, { recursive: true });
}
const flagSrc = path.dirname(require.resolve('flag-icons/package.json'));
for (const e of entities) {
  const code = e.iso.alpha2;
  fs.copyFileSync(
    path.join(flagSrc, 'flags', '4x3', `${code.toLowerCase()}.svg`),
    path.join(flagsDir, `${e.id}.svg`),
  );
  fs.copyFileSync(
    path.join(here, 'generated', 'silhouettes', `${code}.svg`),
    path.join(silDir, `${e.id}.svg`),
  );
  const variants = e.map.claim ? ['', '.claim'] : [''];
  for (const v of variants) {
    for (const level of ['', '.detail']) {
      fs.copyFileSync(
        path.join(here, 'generated', 'maps', `${code}${v}${level}.svg`),
        path.join(mapsDir, `${e.id}${v}${level}.svg`),
      );
    }
  }
}

const counts = entities.reduce((a, e) => ((a[e.category] = (a[e.category] ?? 0) + 1), a), {});
console.log('[dataset]', entities.length, 'entities', JSON.stringify(counts));
