// Answer normalization. Rules are documented in docs/VALIDATION.md.
//
// The same function is applied to the typed text and to every accepted name,
// so two spellings are equivalent if and only if they normalize the same.

/** Leading articles that are ignored (en + pt). */
const LEADING_ARTICLES = /^(the|o|a|os|as) /;

/** Variants of "saint" treated as the same word. */
const SAINT = /\b(sao|saint|st|s)\b/g;

const LETTER_MAP: Record<string, string> = {
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  ø: 'o',
  đ: 'd',
  ł: 'l',
  ı: 'i',
  þ: 'th',
  ð: 'd',
};

export function normalizeAnswer(input: string): string {
  let s = input
    .normalize('NFKD')
    .replace(/\p{M}/gu, '') // strip diacritics
    .toLowerCase();
  s = s.replace(/[ßæœøđłıþð]/g, (c) => LETTER_MAP[c] ?? c);
  s = s
    .replace(/&/g, ' and ')
    .replace(/['’‘ʻʼ`´.]/g, '') // apostrophes and periods are dropped: "U.S." = "us", "d'Ivoire" = "divoire"
    .replace(/[^\p{L}\p{N}]+/gu, ' ') // hyphens, commas, parentheses = space
    .trim()
    .replace(/\s+/g, ' ');
  // "and"/"e" between words are equivalent ("Trinidad e Tobago").
  s = s.replace(/ (and|e) /g, ' e ');
  s = s.replace(LEADING_ARTICLES, '');
  s = s.replace(SAINT, 'st');
  return s;
}
