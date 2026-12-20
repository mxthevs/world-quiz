import { describe, expect, it } from 'vitest';
import { PrefixIndex, answerKey, capitalNames, entityNames, matchAnswer } from '@/domain/answers';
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

describe('answers typed without spaces', () => {
  it('accepts every multi-word name of every entity, in both locales and modes', () => {
    const misses: string[] = [];
    for (const [tag, loc] of [
      ['en', EN],
      ['pt-BR', PT],
    ] as const) {
      for (const mode of ['flag', 'capital'] as const) {
        const index = PrefixIndex.forMode(mode, loc, ENTITIES);
        for (const e of ENTITIES) {
          const key = answerKey(mode, loc, e);
          const names = mode === 'capital' ? capitalNames(loc, e) : entityNames(loc, e.id);
          for (const name of names) {
            const typed = name.replace(/[\s-]+/g, '');
            if (matchAnswer(typed, key, index) === 'none') misses.push(`${tag} ${mode} ${name}`);
          }
        }
      }
    }
    expect(misses).toEqual([]);
  });
  it('accepts compact countries and capitals', () => {
    expect(check(EN, 'capital', 'mexico', 'mexicocity')).toBe('correct');
    expect(check(PT, 'capital', 'mexico', 'cidadedomexico')).toBe('correct');
    expect(check(EN, 'flag', 'new-zealand', 'newzealand')).toBe('correct');
    expect(check(EN, 'flag', 'cote-divoire', 'cotedivoire')).toBe('correct');
    expect(check(EN, 'flag', 'guinea-bissau', 'guineabissau')).toBe('correct');
    expect(check(EN, 'capital', 'south-africa', 'capetown')).toBe('correct');
  });
  it('accepts every spelling of connectors, saints and articles', () => {
    expect(check(EN, 'flag', 'trinidad-and-tobago', 'trinidadandtobago')).toBe('correct');
    expect(check(EN, 'flag', 'trinidad-and-tobago', 'trinidad&tobago')).toBe('correct');
    expect(check(PT, 'flag', 'trinidad-and-tobago', 'trindadeetobago')).toBe('correct');
    expect(check(EN, 'flag', 'saint-lucia', 'saintlucia')).toBe('correct');
    expect(check(EN, 'flag', 'saint-lucia', 'stlucia')).toBe('correct');
    expect(check(EN, 'flag', 'saint-kitts-and-nevis', 'stkittsandnevis')).toBe('correct');
    expect(check(PT, 'flag', 'sao-tome-and-principe', 'saotomeeprincipe')).toBe('correct');
    expect(check(EN, 'capital', 'netherlands', 'thehague')).toBe('correct');
    expect(check(EN, 'capital', 'united-states', 'washingtondc')).toBe('correct');
  });
  it('accepts partially spaced input', () => {
    expect(check(EN, 'flag', 'united-arab-emirates', 'united arabemirates')).toBe('correct');
    expect(check(EN, 'flag', 'trinidad-and-tobago', 'trinidad andtobago')).toBe('correct');
  });
  it('keeps prefix ambiguity when typed without spaces', () => {
    expect(check(EN, 'flag', 'guinea', 'guinea')).toBe('correct-ambiguous');
    expect(check(EN, 'flag', 'dr-congo', 'drc')).toBe('correct-ambiguous');
    expect(check(EN, 'flag', 'dr-congo', 'drcongo')).toBe('correct');
    expect(check(EN, 'flag', 'equatorial-guinea', 'guinea')).toBe('none');
  });
  it('does not accept a part of a compact name', () => {
    expect(check(EN, 'flag', 'guinea-bissau', 'guinea')).toBe('none');
    expect(check(EN, 'flag', 'saint-lucia', 'lucia')).toBe('none');
    expect(check(EN, 'capital', 'mexico', 'mexicoc')).toBe('none');
  });
});

describe('aliases', () => {
  it('accepts common abbreviations', () => {
    expect(check(EN, 'flag', 'northern-mariana-islands', 'NMI')).toBe('correct');
    expect(check(EN, 'flag', 'northern-mariana-islands', 'CNMI')).toBe('correct');
    expect(check(EN, 'flag', 'dr-congo', 'D.R.C.')).toBe('correct');
    expect(check(EN, 'flag', 'papua-new-guinea', 'PNG')).toBe('correct');
    expect(check(PT, 'flag', 'papua-new-guinea', 'PNG')).toBe('correct');
    expect(check(EN, 'flag', 'new-zealand', 'NZ')).toBe('correct');
    expect(check(EN, 'flag', 'saudi-arabia', 'KSA')).toBe('correct');
    expect(check(EN, 'flag', 'british-virgin-islands', 'BVI')).toBe('correct');
    expect(check(EN, 'flag', 'bosnia-and-herzegovina', 'BiH')).toBe('correct');
    expect(check(EN, 'capital', 'malaysia', 'KL')).toBe('correct');
    expect(check(EN, 'capital', 'united-states', 'DC')).toBe('correct');
  });
  it('accepts the first part of two-part island states, confirmed', () => {
    expect(check(EN, 'flag', 'trinidad-and-tobago', 'Trinidad')).toBe('correct-ambiguous');
    expect(check(EN, 'flag', 'antigua-and-barbuda', 'Antigua.')).toBe('correct');
    expect(check(EN, 'flag', 'saint-kitts-and-nevis', 'St Kitts.')).toBe('correct');
    expect(check(PT, 'flag', 'saint-vincent-and-the-grenadines', 'São Vicente.')).toBe('correct');
    expect(check(PT, 'flag', 'sao-tome-and-principe', 'São Tomé.')).toBe('correct');
  });
  it('accepts the country name for its capital city', () => {
    expect(check(EN, 'capital', 'mexico', 'Mexico')).toBe('correct-ambiguous');
    expect(check(PT, 'capital', 'mexico', 'México.')).toBe('correct');
  });
  it('keeps abbreviations to their locale', () => {
    expect(check(PT, 'flag', 'northern-mariana-islands', 'NMI')).toBe('none');
  });
});
