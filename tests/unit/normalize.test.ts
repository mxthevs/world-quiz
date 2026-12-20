import { describe, expect, it } from 'vitest';
import { compactAnswer, compactForms, normalizeAnswer as n } from '@/domain/normalize';

describe('normalizeAnswer', () => {
  it('ignores diacritics and case', () => {
    expect(n('JAPÃO')).toBe(n('japao'));
    expect(n('Côte d’Ivoire')).toBe(n("cote d'ivoire"));
    expect(n('Côte d’Ivoire')).toBe(n('Cote dIvoire'));
  });
  it('treats hyphens, commas and parentheses as spaces', () => {
    expect(n('Guiné-Bissau')).toBe('guine bissau');
    expect(n('Congo (DRC)')).toBe('congo drc');
    expect(n('  Timor   Leste ')).toBe(n('Timor-Leste'));
  });
  it('drops periods and apostrophes without splitting letters', () => {
    expect(n('U.S.A.')).toBe('usa');
    expect(n("N'Djamena")).toBe('ndjamena');
  });
  it('treats & / and / e as equal', () => {
    expect(n('Antigua & Barbuda')).toBe(n('Antigua and Barbuda'));
    expect(n('Trinidad e Tobago')).toBe(n('Trinidad and Tobago'));
  });
  it('drops a leading article', () => {
    expect(n('The Bahamas')).toBe(n('Bahamas'));
    expect(n('o Brasil')).toBe('brasil');
  });
  it('treats saint variants as equal', () => {
    expect(n('Saint Lucia')).toBe(n('St. Lucia'));
    expect(n('São Tomé')).toBe(n('S. Tomé'));
  });
  it('special letters', () => {
    expect(n('Føroyar')).toBe('foroyar');
    expect(n('Österreich')).toBe('osterreich');
  });
});

describe('compactAnswer', () => {
  it('drops the spaces left by normalization', () => {
    expect(compactAnswer('Mexico City')).toBe('mexicocity');
    expect(compactAnswer('Guinea-Bissau')).toBe('guineabissau');
    expect(compactAnswer("Côte d'Ivoire")).toBe('cotedivoire');
    expect(compactAnswer('Saint Lucia')).toBe('stlucia');
  });
});

describe('compactForms', () => {
  it('starts with the key that spaced input compacts to', () => {
    for (const name of ['Mexico City', 'The Hague', 'Trinidad and Tobago', 'São Tomé'])
      expect(compactForms(name)[0]).toBe(compactAnswer(name));
  });
  it('spells every connector and saint variant', () => {
    const forms = compactForms('Saint Kitts and Nevis');
    for (const f of ['stkittsenevis', 'saintkittsandnevis', 'stkittsandnevis', 'saokittsenevis'])
      expect(forms).toContain(f);
  });
  it('accepts a leading article only when the name has one', () => {
    expect(compactForms('The Hague')).toEqual(expect.arrayContaining(['hague', 'thehague']));
    expect(compactForms('Bahamas')).toEqual(['bahamas']);
  });
  it('does not treat a single word or an edge word as an article or connector', () => {
    expect(compactForms('A')).toEqual(['a']);
    expect(compactForms('E Timor')).toEqual(['etimor']);
  });
  it('keeps the word "of" and other inner words', () => {
    expect(compactForms('Isle of Man')).toEqual(['isleofman']);
  });
});
