import { describe, expect, it } from 'vitest';
import { PrefixIndex, answerKey, matchAnswer } from '@/domain/answers';
import { ENTITIES, getEntity } from '@/data/dataset';
import en from '@/data/generated/i18n/en.json';
import pt from '@/data/generated/i18n/pt-BR.json';
import type { LocaleData } from '@/data/types';

const EN = en as LocaleData;
const PT = pt as LocaleData;

function check(loc: LocaleData, mode: 'flag' | 'capital', id: string, input: string) {
  const index = PrefixIndex.forMode(mode, loc, ENTITIES);
  return matchAnswer(input, answerKey(mode, loc, getEntity(id)), index);
}

describe('country validation', () => {
  it('accepts the common, official and alternative names', () => {
    expect(check(PT, 'flag', 'brazil', 'brasil')).toBe('correct');
    expect(check(PT, 'flag', 'brazil', 'República Federativa do Brasil')).toBe('correct');
    expect(check(PT, 'flag', 'netherlands', 'Holanda')).toBe('correct');
    expect(check(EN, 'flag', 'cote-divoire', 'Ivory Coast')).toBe('correct');
    expect(check(EN, 'flag', 'myanmar', 'burma')).toBe('correct');
    expect(check(PT, 'flag', 'eswatini', 'Suazilândia')).toBe('correct');
  });
  it('accepts Latin-script endonyms in both locales', () => {
    expect(check(EN, 'flag', 'germany', 'Deutschland')).toBe('correct');
    expect(check(PT, 'flag', 'germany', 'Deutschland')).toBe('correct');
  });
  it('rejects the name in the other locale', () => {
    expect(check(PT, 'flag', 'germany', 'Germany')).toBe('none');
    expect(check(EN, 'flag', 'japan', 'Japão')).toBe('none');
  });
  it('rejects a partial answer or another country', () => {
    expect(check(EN, 'flag', 'guinea-bissau', 'Guinea')).toBe('none');
    expect(check(EN, 'flag', 'niger', 'Nigeria')).toBe('none');
    expect(check(EN, 'flag', 'dr-congo', 'Congo')).toBe('none');
  });
  it('flags an answer that starts another as ambiguous', () => {
    expect(check(EN, 'flag', 'niger', 'Niger')).toBe('correct-ambiguous');
    expect(check(PT, 'flag', 'guinea', 'Guiné')).toBe('correct-ambiguous');
    expect(check(PT, 'flag', 'sudan', 'Sudão')).toBe('correct-ambiguous');
    expect(check(EN, 'flag', 'united-states', 'US')).toBe('correct-ambiguous');
    expect(check(EN, 'flag', 'united-states', 'USA')).toBe('correct');
    expect(check(EN, 'flag', 'nigeria', 'Nigeria')).toBe('correct');
  });
  it('immediately accepts an ambiguous answer confirmed with "."', () => {
    expect(check(EN, 'flag', 'niger', 'Niger.')).toBe('correct');
    expect(check(PT, 'flag', 'guinea', 'Guiné. ')).toBe('correct');
    expect(check(EN, 'flag', 'united-states', 'U.S.')).toBe('correct');
    expect(check(EN, 'flag', 'nigeria', 'Niger.')).toBe('none');
  });
});

describe('capital validation', () => {
  it('accepts any capital of countries with several', () => {
    for (const c of ['Pretória', 'Cidade do Cabo', 'Bloemfontein'])
      expect(check(PT, 'capital', 'south-africa', c)).not.toBe('none');
    for (const c of ['Sucre', 'La Paz'])
      expect(check(EN, 'capital', 'bolivia', c)).not.toBe('none');
    for (const c of ['Amsterdam', 'The Hague', 'Den Haag'])
      expect(check(EN, 'capital', 'netherlands', c)).not.toBe('none');
    for (const c of ['Kuala Lumpur', 'Putrajaya'])
      expect(check(EN, 'capital', 'malaysia', c)).not.toBe('none');
    for (const c of ['Porto-Novo', 'Cotonou'])
      expect(check(EN, 'capital', 'benin', c)).not.toBe('none');
    for (const c of ['Jerusalém', 'Tel Aviv'])
      expect(check(PT, 'capital', 'israel', c)).not.toBe('none');
    for (const c of ['Jerusalém Oriental', 'Ramallah'])
      expect(check(PT, 'capital', 'palestine', c)).not.toBe('none');
  });
  it('rejects former capitals', () => {
    expect(check(PT, 'capital', 'brazil', 'Rio de Janeiro')).toBe('none');
    expect(check(EN, 'capital', 'tanzania', 'Dar es Salaam')).toBe('none');
    expect(check(EN, 'capital', 'myanmar', 'Yangon')).toBe('none');
  });
  it('accepts alternative spellings', () => {
    expect(check(PT, 'capital', 'china', 'Pequim')).toBe('correct');
    expect(check(PT, 'capital', 'china', 'Beijing')).toBe('correct');
    expect(check(EN, 'capital', 'united-states', 'Washington DC')).toBe('correct');
    expect(check(EN, 'capital', 'ukraine', 'Kyiv')).toBe('correct');
  });
});
