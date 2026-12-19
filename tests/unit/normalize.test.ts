import { describe, expect, it } from 'vitest';
import { normalizeAnswer as n } from '@/domain/normalize';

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
