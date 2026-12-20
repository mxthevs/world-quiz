# Answer validation

All validation lives in `src/domain/normalize.ts` and `src/domain/answers.ts`. No component compares strings on its own.

## Normalization

The typed text and every accepted name go through the same function. Two spellings are equivalent if, and only if, they normalize the same.

| Rule                                         | Example                                             |
| -------------------------------------------- | --------------------------------------------------- |
| Ignores diacritics and case                  | `JAPAO` = `Japão`                                   |
| Special letters become their basic form      | `Føroyar` = `foroyar`, `ß` = `ss`                   |
| Apostrophes and periods are dropped          | `U.S.A.` = `usa`, `Côte d'Ivoire` = `Cote dIvoire`  |
| Hyphens, commas and parentheses become space | `Guiné-Bissau` = `Guiné Bissau`                     |
| `&`, `and` and `e` between words are equal   | `Trinidad & Tobago` = `Trinidad and Tobago`         |
| A leading article is ignored                 | `The Bahamas` = `Bahamas`                           |
| Variants of "saint" are equal                | `Saint Lucia` = `St. Lucia`; `São Tomé` = `S. Tomé` |
| Spaces are optional                          | `mexicocity` = `Mexico City`                        |

### Answers without spaces

Answers are compared by their compact key: the normalized text with its spaces removed (`compactAnswer`). Typed without spaces, an answer has no word boundaries left, so the word rules above (connector, leading article, saint) cannot be applied to it. Instead, every accepted name is expanded into each way of writing those words (`compactForms`):

| Accepted name           | Also accepted without spaces                                          |
| ----------------------- | --------------------------------------------------------------------- |
| `Trinidad and Tobago`   | `trinidadandtobago`, `trinidadetobago`, `trinidad&tobago`             |
| `Saint Kitts and Nevis` | `saintkittsandnevis`, `stkittsandnevis`, `saokittsenevis`, …          |
| `The Hague`             | `thehague`, `hague` (the article only when the accepted name has one) |
| `Côte d'Ivoire`         | `cotedivoire`                                                         |

Partially spaced input (`trinidad andtobago`) works too. Only spaces go away: inner words stay, so `isleofman` is accepted but `isleman` is not. Capitals that differ only by a space (Basseterre and Basse-Terre, Georgetown and George Town) share a key, which only means either spelling is accepted for both.

There is no typo tolerance. Pairs such as Niger/Nigeria, Austria/Australia and Dominica/Dominican Republic would make any tolerance dangerous with auto-submit.

## Accepted names (flag and silhouette)

In the chosen locale, the following are accepted:

- the common name;
- the official name;
- the CLDR variants;
- the curated aliases, such as Holland, Burma, Swaziland and the pt-PT spellings (Irão, Quénia, Vietname);
- common abbreviations, in the locale that uses them (DRC, NMI, PNG, UAE, KSA, BVI, NZ in English; RDC, EUA, PNG in Portuguese);
- the first part of a two-part state, as quiz sites accept it (Antigua, Trinidad, Saint Kitts, Saint Vincent, São Tomé), confirmed like any ambiguous answer;
- Latin-script endonyms (Deutschland, España, Suomi, Nippon).

The name in another locale is not accepted: with the game in Portuguese, "Germany" does not count.

Every entity lists its accepted names on its details page, under "Also accepted in the quiz". A test ensures that no normalized name belongs to two entities in the same locale.

## Capitals

Every city listed for the entity is accepted, with its curated aliases (CDMX, KL, DC, and the country name for a "City" capital: Mexico, Guatemala, Kuwait, Panama). When the player answers an entity with more than one capital, the game shows all of them.

| Case              | Accepted                           | Role                                                         |
| ----------------- | ---------------------------------- | ------------------------------------------------------------ |
| South Africa      | Pretoria, Cape Town, Bloemfontein  | administrative, legislative, judicial                        |
| Bolivia           | Sucre, La Paz                      | constitutional, seat of government                           |
| Netherlands       | Amsterdam, The Hague               | constitutional, seat of government                           |
| Malaysia          | Kuala Lumpur, Putrajaya            | capital, administrative                                      |
| Sri Lanka         | Sri Jayawardenepura Kotte, Colombo | legislative, administrative                                  |
| Eswatini          | Mbabane, Lobamba                   | administrative, legislative                                  |
| Benin             | Porto-Novo, Cotonou                | capital, seat of government                                  |
| Côte d'Ivoire     | Yamoussoukro, Abidjan              | capital, seat of government                                  |
| Equatorial Guinea | Ciudad de la Paz, Malabo           | capital (since Jan 2026), seat of government during the move |
| Montserrat        | Plymouth, Brades                   | capital (abandoned), seat of government                      |
| Israel            | Jerusalem, Tel Aviv                | proclaimed, diplomatic center                                |
| Palestine         | East Jerusalem, Ramallah           | proclaimed, seat of government                               |

Acceptance rules:

1. Every city with a formal capital function is accepted (constitutional, administrative, legislative, judicial).
2. The city where the executive actually sits is also accepted when it is not the formal capital (The Hague, Cotonou, Abidjan, La Paz).
3. In disputed cases, the cities recognized by each side are accepted and the details page shows a neutral note.
4. Former capitals are never accepted: Rio de Janeiro, Dar es Salaam and Yangon do not count.

## Ambiguous prefixes

With auto-submit, typing "Nigeria" while the question is Niger would accept the answer at "Niger" and send the "ia" to the next question. Therefore:

- if the normalized text is an accepted answer **and** also the start of another possible name in the same mode (of any entity, including the same one), the answer is only accepted when the player confirms it by typing **`.`** right after (`niger.`) or pressing **Enter**. There is no automatic delay: confirming is the player's responsibility;
- otherwise, the answer is accepted immediately (the `.` is not needed).

Normalization drops the period, so `niger.` matches `niger`. Any accepted answer ending in `.` is accepted immediately, ambiguous or not (`U.S.` also counts).

Prefixes are checked on compact keys, so an answer typed without spaces is protected the same way. Examples: `niger` → `nigeria`, `guine` → `guinebissau`, `sudao` → `sudaodosul`, `us` → `usa`, `drc` → `drcongo`, `trinidad` → `trinidadandtobago`.

Aliases are curated sparingly: an abbreviation is added only when it is widely used and does not collide with another entity (the dataset test rejects any compact key shared by two entities in the same locale). Ambiguous or loaded short forms (`SA`, `DR`, `Korea`, `Congo` for the DRC) and defunct names (`Zaire`) are left out.

## Shortcuts

| Key                          | Action                                         |
| ---------------------------- | ---------------------------------------------- |
| Esc                          | Skips the question (works with focus anywhere) |
| `.` at the end of the answer | Confirms an ambiguous answer                   |
| Enter                        | Confirms an ambiguous answer                   |
| Any letter outside the input | Moves focus back to the input                  |
