// Manual decisions for the locator maps on the details pages (see data-pipeline/build-maps.mjs and
// docs/DATASET.md, "Maps").

/**
 * Projection and framing adjustments.
 *   center  [lon, lat] the map is centered on (default: centroid of the entity)
 */
export const MAP_OVERRIDES = {
  // Centered on the South Pole.
  AQ: { center: [0, -90] },
  // The centroid of atolls spread across the Pacific and the Caribbean falls in open sea; center
  // on the Pacific atolls, where nine of the ten units are.
  UM: { center: [-170, 10] },
};

/**
 * Microstates whose Natural Earth outline is too coarse to show at close zoom (Vatican City has 7
 * points). Their outline comes from OpenStreetMap instead (data-pipeline/curated/osm/, downloaded
 * by `pnpm run data:osm`), and the map can zoom further in.
 *   landlocked  no coastline: the land around the outline is the whole detail box
 */
export const OSM_OUTLINES = {
  AD: { landlocked: true },
  GI: { landlocked: false },
  LI: { landlocked: true },
  MC: { landlocked: false },
  MO: { landlocked: false },
  SM: { landlocked: true },
  VA: { landlocked: true },
};

/**
 * Entities whose own view of their territory differs from the default (de facto) boundaries. Their
 * details page offers a second map drawn from Natural Earth's point-of-view edition for that
 * country (`ne_10m_admin_0_countries_<pov>`). Taiwan's edition is left out on purpose: it draws
 * the whole of China as the Republic of China.
 *
 * Line format (fields separated by "|"):
 *   CODE | pov | enNote | ptNote
 */
export const CLAIM_VIEWS_TABLE = `
AR|arg|Includes the Falkland Islands, South Georgia and the South Sandwich Islands, which Argentina claims.|Inclui as Ilhas Malvinas, Geórgia do Sul e Sandwich do Sul, reivindicadas pela Argentina.
CN|chn|Includes Taiwan and Arunachal Pradesh, which China claims.|Inclui Taiwan e Arunachal Pradesh, reivindicados pela China.
IN|ind|Includes all of the former state of Jammu and Kashmir, Aksai Chin and the Shaksgam Valley, which India claims.|Inclui todo o antigo estado de Jammu e Caxemira, Aksai Chin e o vale de Shaksgam, reivindicados pela Índia.
JP|jpn|Includes the southern Kuril Islands (Northern Territories), which Japan claims.|Inclui as Ilhas Curilas do Sul (Territórios do Norte), reivindicadas pelo Japão.
MA|mar|Includes Western Sahara, which Morocco claims.|Inclui o Saara Ocidental, reivindicado pelo Marrocos.
NP|nep|Includes the Kalapani area, which Nepal claims.|Inclui a área de Kalapani, reivindicada pelo Nepal.
PK|pak|Includes Indian-administered Jammu and Kashmir and Ladakh, which Pakistan claims.|Inclui Jammu e Caxemira e Ladakh, administrados pela Índia e reivindicados pelo Paquistão.
PS|pse|Includes East Jerusalem and other areas that Palestine claims.|Inclui Jerusalém Oriental e outras áreas reivindicadas pela Palestina.
PT|prt|Includes Olivenza, which Portugal claims.|Inclui Olivença, reivindicada por Portugal.
UA|ukr|Includes Crimea, annexed by Russia in 2014 and claimed by Ukraine.|Inclui a Crimeia, anexada pela Rússia em 2014 e reivindicada pela Ucrânia.
`;
