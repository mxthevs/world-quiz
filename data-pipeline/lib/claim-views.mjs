// Parses CLAIM_VIEWS_TABLE (curated/maps.mjs).
import { CLAIM_VIEWS_TABLE } from '../curated/maps.mjs';

/** @type {Record<string, { pov: string, en: string, pt: string }>} */
export const CLAIM_VIEWS = Object.fromEntries(
  CLAIM_VIEWS_TABLE.trim()
    .split('\n')
    .map((line) => {
      const [code, pov, en, pt] = line.split('|').map((s) => s.trim());
      if (!code || !pov || !en || !pt) throw new Error(`CLAIM_VIEWS_TABLE: bad line "${line}"`);
      return [code, { pov, en, pt }];
    }),
);
