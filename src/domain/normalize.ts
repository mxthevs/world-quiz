// Answer normalization. Rules are documented in docs/VALIDATION.md.
//
// The same function is applied to the typed text and to every accepted name,
// so two spellings are equivalent if and only if they normalize the same.

/** Leading articles that are ignored (en + pt). */
const LEADING_ARTICLES = /^(the|o|a|os|as) /;

/** Variants of "saint" treated as the same word. */
const SAINT = /\b(sao|saint|st|s)\b/g;
const SAINT_WORDS = ['st', 'saint', 'sao', 's'];

/** Connectors treated as the same word between two other words. */
const CONNECTOR = / (and|e) /g;
const CONNECTOR_WORDS = ['e', 'and'];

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

/** Diacritics, case, special letters and punctuation; words split by one space. */
function toWords(input: string): string {
  let s = input
    .normalize('NFKD')
    .replace(/\p{M}/gu, '') // strip diacritics
    .toLowerCase();
  s = s.replace(/[ßæœøđłıþð]/g, (c) => LETTER_MAP[c] ?? c);
  return s
    .replace(/&/g, ' and ')
    .replace(/['’‘ʻʼ`´.]/g, '') // apostrophes and periods are dropped: "U.S." = "us", "d'Ivoire" = "divoire"
    .replace(/[^\p{L}\p{N}]+/gu, ' ') // hyphens, commas, parentheses = space
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeAnswer(input: string): string {
  let s = toWords(input);
  // "and"/"e" between words are equivalent ("Trinidad e Tobago").
  s = s.replace(CONNECTOR, ' e ');
  s = s.replace(LEADING_ARTICLES, '');
  s = s.replace(SAINT, 'st');
  return s;
}

/**
 * Key used to compare answers: the normalized text without spaces, so
 * "mexicocity" and "Mexico City" are the same answer.
 */
export function compactAnswer(input: string): string {
  return normalizeAnswer(input).replace(/ /g, '');
}

/**
 * Every compact spelling of an accepted name.
 *
 * Typed without spaces, an answer has no word boundaries left, so the
 * word-level rules of `normalizeAnswer` (connector, leading article, saint)
 * cannot apply to it. Instead, the accepted name is expanded here into every
 * way of writing those words: "Saint Kitts and Nevis" gives "stkittsenevis",
 * "saintkittsandnevis", "skittsandnevis"…; "The Hague" gives "hague" and
 * "thehague". The first form is always `compactAnswer(name)`, which is what
 * spaced input compacts to.
 */
export function compactForms(name: string): string[] {
  const words = toWords(name).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const article = words.length > 1 && LEADING_ARTICLES.test(`${words[0]} `) ? words.shift() : null;
  let forms = [''];
  words.forEach((w, i) => {
    const between = i > 0 && i < words.length - 1;
    const options = SAINT_WORDS.includes(w)
      ? SAINT_WORDS
      : between && CONNECTOR_WORDS.includes(w)
        ? CONNECTOR_WORDS
        : [w];
    forms = forms.flatMap((f) => options.map((o) => f + o));
  });
  if (article) forms = [...forms, ...forms.map((f) => article + f)];
  return [...new Set([compactAnswer(name), ...forms])].filter(Boolean);
}
