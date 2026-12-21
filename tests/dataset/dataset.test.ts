// Integrity tests for the generated dataset.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENTITIES } from '@/data/dataset';
import en from '@/data/generated/i18n/en.json';
import pt from '@/data/generated/i18n/pt-BR.json';
import type { LocaleData } from '@/data/types';
import { compactAnswer, compactForms, normalizeAnswer } from '@/domain/normalize';
import { entityNames, capitalNames, PrefixIndex } from '@/domain/answers';
import { eligibleEntities } from '@/domain/config';
import { LOCALE_FLAG } from '@/i18n/locales';

const LOCALES: Record<string, LocaleData> = { en: en, 'pt-BR': pt };
const ids = new Set(ENTITIES.map((e) => e.id));
const root = path.resolve(import.meta.dirname, '../..');

describe('entity universe', () => {
  it('has 250 entities with unique IDs and codes', () => {
    expect(ENTITIES).toHaveLength(250);
    expect(ids.size).toBe(250);
    expect(new Set(ENTITIES.map((e) => e.iso.alpha2)).size).toBe(250);
    expect(new Set(ENTITIES.map((e) => e.iso.alpha3)).size).toBe(250);
  });
  it('193 UN members, 2 observers, 2 with limited recognition, 53 territories', () => {
    const count = (c: string) => ENTITIES.filter((e) => e.category === c).length;
    expect(count('sovereign')).toBe(193);
    expect(count('observer')).toBe(2);
    expect(count('limited_recognition')).toBe(2);
    expect(count('territory')).toBe(53);
  });
  it('territories have a type; administrators exist and are not territories', () => {
    for (const e of ENTITIES) {
      if (e.category === 'territory') expect(e.territoryType, e.id).not.toBeNull();
      else expect(e.territoryType, e.id).toBeNull();
      if (e.administeredBy) {
        expect(ids.has(e.administeredBy), e.id).toBe(true);
        expect(ENTITIES.find((x) => x.id === e.administeredBy)!.category).toBe('sovereign');
      }
    }
  });
  it('borders are symmetric and point to valid IDs', () => {
    const byId = new Map(ENTITIES.map((e) => [e.id, e]));
    for (const e of ENTITIES) {
      for (const b of e.borders) {
        expect(ids.has(b)).toBe(true);
        expect(byId.get(b)!.borders, `${e.id} ↔ ${b}`).toContain(e.id);
      }
    }
  });
  it('ISO codes have a valid format', () => {
    for (const e of ENTITIES) {
      expect(e.iso.alpha2).toMatch(/^[A-Z]{2}$/);
      expect(e.iso.alpha3).toMatch(/^[A-Z]{3}$/);
      expect(e.iso.numeric).toMatch(/^\d{3}$/);
      for (const c of e.currencies) expect(c).toMatch(/^[A-Z]{3}$/);
      if (e.tld) expect(e.tld).toMatch(/^\.[a-z]{2}$/);
    }
  });
});

describe('assets', () => {
  it('every entity has a flag and a silhouette', () => {
    for (const e of ENTITIES) {
      expect(fs.existsSync(path.join(root, 'public/flags', `${e.id}.svg`)), e.id).toBe(true);
      expect(fs.existsSync(path.join(root, 'public/silhouettes', `${e.id}.svg`)), e.id).toBe(true);
    }
  });
  it('every entity has a map, and a claim map exactly when it has a claim note', () => {
    const files = new Set(fs.readdirSync(path.join(root, 'public/maps')));
    const expected = new Set<string>();
    for (const e of ENTITIES) {
      const variants = e.map.claim ? ['', '.claim'] : [''];
      for (const v of variants) {
        for (const level of ['', '.detail']) expected.add(`${e.id}${v}${level}.svg`);
      }
      for (const loc of Object.values(LOCALES)) {
        expect(loc.entities[e.id]!.claimNote !== null, e.id).toBe(e.map.claim);
      }
    }
    expect([...files].sort()).toEqual([...expected].sort());
  });

  it('maps carry a valid frame, starting view, zoom cap and entity box', () => {
    const attr = (svg: string, name: string) => svg.match(new RegExp(` ${name}="([^"]*)"`))?.[1];
    const rect = (svg: string, name: string) => (attr(svg, name) ?? '').split(' ').map(Number);
    for (const e of ENTITIES) {
      for (const v of e.map.claim ? ['', '.claim'] : ['']) {
        const name = `${e.id}${v}`;
        const svg = fs.readFileSync(path.join(root, 'public/maps', `${name}.svg`), 'utf8');
        const [fx, fy, fw, fh] = rect(svg, 'data-frame') as [number, number, number, number];
        const [vx, vy, vw, vh] = rect(svg, 'data-view') as [number, number, number, number];
        const [tx0, ty0, tx1, ty1] = rect(svg, 'data-target') as [number, number, number, number];
        const minSpan = Number(attr(svg, 'data-min-span'));
        // The starting view lies in the frame and keeps the frame's 4:3 shape.
        expect(
          vx >= fx && vy >= fy && vx + vw <= fx + fw + 0.01 && vy + vh <= fy + fh + 0.01,
          name,
        ).toBe(true);
        expect(Math.abs(vw / vh - fw / fh) < 0.01, name).toBe(true);
        // The entity is on the map, and the zoom cap is narrower than the start.
        expect(tx1 > tx0 && ty1 > ty0 && tx0 >= fx - 1 && tx1 <= fx + fw + 1, name).toBe(true);
        expect(minSpan > 0 && minSpan < vw, name).toBe(true);
        expect(svg, name).toContain('class="map-target"');
        // Detail files hold only a finer level for the client to insert.
        const detail = fs.readFileSync(
          path.join(root, 'public/maps', `${name}.detail.svg`),
          'utf8',
        );
        expect(detail, name).toContain('<g class="map-level" data-level="1">');
      }
    }
  });

  it('microstates with an OpenStreetMap outline credit OpenStreetMap', () => {
    for (const code of ['AD', 'GI', 'LI', 'MC', 'MO', 'SM', 'VA']) {
      const e = ENTITIES.find((x) => x.iso.alpha2 === code)!;
      expect(e.map.openStreetMap, code).toBe(true);
      const svg = fs.readFileSync(path.join(root, 'public/maps', `${e.id}.svg`), 'utf8');
      expect(svg, code).toContain('data-osm=""');
    }
    // The smallest are not visible at the start: the map reveals them as they grow on screen.
    for (const code of ['GI', 'MC', 'VA']) {
      const e = ENTITIES.find((x) => x.iso.alpha2 === code)!;
      const svg = fs.readFileSync(path.join(root, 'public/maps', `${e.id}.svg`), 'utf8');
      expect(svg, code).toContain('data-small=""');
    }
  });

  it('every locale switcher flag is a dataset entity', () => {
    for (const [locale, id] of Object.entries(LOCALE_FLAG)) expect(ids.has(id), locale).toBe(true);
  });
});

describe.each(Object.entries(LOCALES))('idioma %s', (_, loc) => {
  it('has names for every entity and capital', () => {
    expect(Object.keys(loc.entities).sort()).toEqual([...ids].sort());
    for (const e of ENTITIES) {
      const l = loc.entities[e.id]!;
      expect(l.name.trim(), e.id).not.toBe('');
      expect(l.officialName.trim(), e.id).not.toBe('');
      for (const c of e.capitals) expect(l.capitals[c.id]?.name, c.id).toBeTruthy();
      if (e.subregion) expect(loc.subregions[e.subregion], e.id).toBeTruthy();
      for (const c of e.currencies) expect(loc.currencies[c], `${e.id} ${c}`).toBeTruthy();
      for (const l2 of e.officialLanguages) expect(loc.languages[l2], `${e.id} ${l2}`).toBeTruthy();
    }
  });
  it('slugs are unique and URL-safe', () => {
    const slugs = Object.values(loc.entities).map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
  it('no accepted name belongs to two entities, with or without spaces', () => {
    const owner = new Map<string, string>();
    const conflicts: string[] = [];
    for (const e of ENTITIES) {
      for (const n of new Set(entityNames(loc, e.id).flatMap(compactForms))) {
        const o = owner.get(n);
        if (o && o !== e.id) conflicts.push(`"${n}": ${o} × ${e.id}`);
        owner.set(n, e.id);
      }
    }
    expect(conflicts).toEqual([]);
  });
  it('no capital name normalizes to empty', () => {
    for (const e of ENTITIES)
      for (const n of capitalNames(loc, e)) expect(normalizeAnswer(n), e.id).not.toBe('');
  });
  it('modes have the expected number of questions', () => {
    const n = (
      mode: 'flag' | 'silhouette' | 'capital',
      scope: 'countries' | 'all' | 'territories',
    ) => eligibleEntities(ENTITIES, { mode, scope, region: 'world' }).length;
    expect(n('flag', 'countries')).toBe(197);
    expect(n('silhouette', 'countries')).toBe(197);
    expect(n('capital', 'countries')).toBe(197);
    expect(n('flag', 'territories')).toBeGreaterThan(30);
    expect(n('capital', 'all')).toBeLessThan(250);
  });
  it('lists ambiguous prefixes (informational)', () => {
    const index = PrefixIndex.forMode('flag', loc, ENTITIES);
    const amb = ENTITIES.flatMap((e) => {
      return [...new Set(entityNames(loc, e.id).map(compactAnswer))].filter((n) => {
        return index.isStrictPrefix(n);
      });
    });
    expect(amb.length).toBeGreaterThan(0);
  });
});
