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

There is no typo tolerance. Pairs such as Niger/Nigeria, Austria/Australia and Dominica/Dominican Republic would make any tolerance dangerous with auto-submit.

## Accepted names (flag and silhouette)

In the chosen locale, the following are accepted:

- the common name;
- the official name;
- the CLDR variants;
- the curated aliases, such as Holland, Burma, Swaziland and the pt-PT spellings (Irão, Quénia, Vietname);
- Latin-script endonyms (Deutschland, España, Suomi, Nippon).

The name in another locale is not accepted: with the game in Portuguese, "Germany" does not count.

Every entity lists its accepted names on its details page, under "Also accepted in the quiz". A test ensures that no normalized name belongs to two entities in the same locale.

## Capitals

Every city listed for the entity is accepted. When the player answers an entity with more than one capital, the game shows all of them.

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

Examples: `niger` → `nigeria`, `guine` → `guine bissau`, `sudao` → `sudao do sul`, `us` → `usa`.

## Shortcuts

| Key                          | Action                                         |
| ---------------------------- | ---------------------------------------------- |
| Esc                          | Skips the question (works with focus anywhere) |
| `.` at the end of the answer | Confirms an ambiguous answer                   |
| Enter                        | Confirms an ambiguous answer                   |
| Any letter outside the input | Moves focus back to the input                  |
