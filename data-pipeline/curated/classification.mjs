// Political classification of World Quiz entities.
//
// Universe: the 249 ISO 3166-1 alpha-2 codes + Kosovo (XK, a widely adopted
// user-assigned code). Ascension (AC) and Tristan da Cunha (TA) are not part
// of ISO 3166-1 and are left out (they are included in SH).
//
// Every entity not listed here is a UN member state (`sovereign`).
// The build fails if the count does not add up to 193 members.

/** UN permanent observers (non-member states). */
export const OBSERVERS = ['VA', 'PS'];

/** States with limited international recognition. */
export const LIMITED_RECOGNITION = ['XK', 'TW'];

/**
 * Territories and dependencies.
 * type:
 *  - autonomous       autonomous part of another state (Greenland, Hong Kong)
 *  - integral_region  integral part of the state, with its own ISO code
 *  - overseas         overseas territory/dependency
 *  - crown_dependency British Crown dependency
 *  - free_association self-governing state in free association
 *  - disputed         disputed sovereignty
 *  - uninhabited      no permanent population
 * admin: ISO alpha-2 code of the administering state (null when there is none).
 */
export const TERRITORIES = {
  // Denmark
  GL: { type: 'autonomous', admin: 'DK' },
  FO: { type: 'autonomous', admin: 'DK' },
  // Kingdom of the Netherlands
  AW: { type: 'autonomous', admin: 'NL' },
  CW: { type: 'autonomous', admin: 'NL' },
  SX: { type: 'autonomous', admin: 'NL' },
  BQ: { type: 'integral_region', admin: 'NL' },
  // China
  HK: { type: 'autonomous', admin: 'CN' },
  MO: { type: 'autonomous', admin: 'CN' },
  // Finland
  AX: { type: 'autonomous', admin: 'FI' },
  // France
  GP: { type: 'integral_region', admin: 'FR' },
  MQ: { type: 'integral_region', admin: 'FR' },
  GF: { type: 'integral_region', admin: 'FR' },
  RE: { type: 'integral_region', admin: 'FR' },
  YT: { type: 'integral_region', admin: 'FR' },
  PM: { type: 'overseas', admin: 'FR' },
  BL: { type: 'overseas', admin: 'FR' },
  MF: { type: 'overseas', admin: 'FR' },
  WF: { type: 'overseas', admin: 'FR' },
  PF: { type: 'overseas', admin: 'FR' },
  NC: { type: 'overseas', admin: 'FR' },
  TF: { type: 'uninhabited', admin: 'FR' },
  // United Kingdom
  AI: { type: 'overseas', admin: 'GB' },
  BM: { type: 'overseas', admin: 'GB' },
  IO: { type: 'overseas', admin: 'GB' },
  VG: { type: 'overseas', admin: 'GB' },
  KY: { type: 'overseas', admin: 'GB' },
  FK: { type: 'overseas', admin: 'GB' },
  GI: { type: 'overseas', admin: 'GB' },
  MS: { type: 'overseas', admin: 'GB' },
  PN: { type: 'overseas', admin: 'GB' },
  SH: { type: 'overseas', admin: 'GB' },
  TC: { type: 'overseas', admin: 'GB' },
  GS: { type: 'uninhabited', admin: 'GB' },
  GG: { type: 'crown_dependency', admin: 'GB' },
  JE: { type: 'crown_dependency', admin: 'GB' },
  IM: { type: 'crown_dependency', admin: 'GB' },
  // United States
  AS: { type: 'overseas', admin: 'US' },
  GU: { type: 'overseas', admin: 'US' },
  MP: { type: 'overseas', admin: 'US' },
  PR: { type: 'overseas', admin: 'US' },
  VI: { type: 'overseas', admin: 'US' },
  UM: { type: 'uninhabited', admin: 'US' },
  // Australia
  CX: { type: 'overseas', admin: 'AU' },
  CC: { type: 'overseas', admin: 'AU' },
  NF: { type: 'overseas', admin: 'AU' },
  HM: { type: 'uninhabited', admin: 'AU' },
  // New Zealand
  TK: { type: 'overseas', admin: 'NZ' },
  CK: { type: 'free_association', admin: 'NZ' },
  NU: { type: 'free_association', admin: 'NZ' },
  // Norway
  SJ: { type: 'integral_region', admin: 'NO' },
  BV: { type: 'uninhabited', admin: 'NO' },
  // Other
  AQ: { type: 'uninhabited', admin: null },
  EH: { type: 'disputed', admin: null },
};

/**
 * Neutral notes shown on the details page (pt/en).
 */
export const NOTES = {
  XK: {
    en: 'Declared independence from Serbia in 2008. Recognized by part of the UN member states; not a UN member.',
    pt: 'Declarou independência da Sérvia em 2008. Reconhecido por parte dos Estados-membros da ONU; não é membro da organização.',
  },
  TW: {
    en: 'Governed by the Republic of China. Its status is disputed and it is recognized by a small number of states; not a UN member.',
    pt: 'Governado pela República da China. Seu status é disputado e é reconhecido por um pequeno número de Estados; não é membro da ONU.',
  },
  PS: {
    en: 'UN non-member observer state. East Jerusalem is the proclaimed capital; government institutions are based in Ramallah.',
    pt: 'Estado observador não membro da ONU. Jerusalém Oriental é a capital proclamada; as instituições de governo funcionam em Ramallah.',
  },
  IL: {
    en: 'Israel designates Jerusalem as its capital, a status not recognized by most countries; many embassies are in Tel Aviv.',
    pt: 'Israel designa Jerusalém como capital, status não reconhecido pela maioria dos países; muitas embaixadas ficam em Tel Aviv.',
  },
  EH: {
    en: 'Non-self-governing territory according to the UN. Sovereignty is disputed between Morocco and the Sahrawi Arab Democratic Republic.',
    pt: 'Território não autônomo segundo a ONU. A soberania é disputada entre Marrocos e a República Árabe Saaraui Democrática.',
  },
  FK: {
    en: 'British Overseas Territory; sovereignty is claimed by Argentina.',
    pt: 'Território Britânico Ultramarino; a soberania é reivindicada pela Argentina.',
  },
  AQ: {
    en: 'Governed by the Antarctic Treaty System; territorial claims are suspended under the treaty.',
    pt: 'Regida pelo Sistema do Tratado da Antártida; as reivindicações territoriais estão suspensas pelo tratado.',
  },
  NL: {
    en: 'Amsterdam is the constitutional capital; the government sits in The Hague.',
    pt: 'Amsterdã é a capital constitucional; o governo funciona em Haia.',
  },
  BO: {
    en: 'Sucre is the constitutional capital; La Paz is the seat of government.',
    pt: 'Sucre é a capital constitucional; La Paz é a sede do governo.',
  },
  ZA: {
    en: 'Three capitals: Pretoria (executive), Cape Town (legislative) and Bloemfontein (judicial).',
    pt: 'Três capitais: Pretória (executivo), Cidade do Cabo (legislativo) e Bloemfontein (judiciário).',
  },
  GQ: {
    en: 'Ciudad de la Paz was declared the capital by presidential decree in January 2026; ministries are moving from Malabo gradually.',
    pt: 'Ciudad de la Paz foi declarada capital por decreto presidencial em janeiro de 2026; os ministérios estão se mudando de Malabo aos poucos.',
  },
  MS: {
    en: 'Plymouth, the official capital, was abandoned after volcanic eruptions in 1995–97; the government operates from Brades.',
    pt: 'Plymouth, a capital oficial, foi abandonada após erupções vulcânicas em 1995–97; o governo funciona em Brades.',
  },
};
