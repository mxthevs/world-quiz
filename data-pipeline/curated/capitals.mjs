// Curated capitals.
//
// Starting point: the `capital` field of the countries-list package (MIT),
// reviewed by hand and completed with Portuguese names, roles and variants.
//
// Acceptance rules (see docs/VALIDATION.md):
//   - every city with a formal capital function is accepted (constitutional,
//     administrative, legislative, judicial);
//   - the city where the executive actually sits, when it is not the formal
//     capital, is also accepted (role = seat_of_government);
//   - proclaimed capitals and cities that host the diplomatic representation
//     in disputed cases are accepted and get a neutral note;
//   - former capitals are never accepted.
//
// Entities without a capital (Antarctica, Bouvet, Heard and McDonald, US Minor
// Outlying Islands, South Georgia, French Southern Lands, British Indian Ocean
// Territory, Tokelau, Hong Kong and Macao) do not appear here and are left out
// of the capital quiz.
//
// Format (one line per capital; several lines for the same code):
//   CODE | role | enName | enAliases | ptName | ptAliases
// Empty ptName = same as English. Aliases are only needed when they still
// differ after normalization (diacritics, case, punctuation, hyphens).

export const CAPITALS_TABLE = `
AD|capital|Andorra la Vella||Andorra-a-Velha|Andorra la Vella
AE|capital|Abu Dhabi|Abu Zabi|Abu Dhabi|Abu Dabi;Abu Zabi
AF|capital|Kabul||Cabul|Kabul
AG|capital|Saint John's|St. John's;St Johns||St. John's
AI|capital|The Valley|Valley||
AL|capital|Tirana|Tiranë||Tiranë
AM|capital|Yerevan|Erevan|Erevan|Ierevan;Yerevan
AO|capital|Luanda|||
AR|capital|Buenos Aires|||
AS|capital|Pago Pago|||
AT|capital|Vienna|Wien|Viena|Wien
AU|capital|Canberra||Camberra|Canberra
AW|capital|Oranjestad|||
AX|capital|Mariehamn|Maarianhamina||Maarianhamina
AZ|capital|Baku|Bakı||Bakı
BA|capital|Sarajevo|||
BB|capital|Bridgetown|||
BD|capital|Dhaka|Dacca|Daca|Dhaka;Dacca
BE|capital|Brussels|Bruxelles;Brussel|Bruxelas|Bruxelles;Brussel
BF|capital|Ouagadougou||Uagadugu|Ouagadougou
BG|capital|Sofia||Sófia|Sofia
BH|capital|Manama|||
BI|capital|Gitega|||
BJ|capital|Porto-Novo||Porto Novo|
BJ|seat_of_government|Cotonou||Cotonu|Cotonou
BL|capital|Gustavia|||
BM|capital|Hamilton|||
BN|capital|Bandar Seri Begawan|||
BO|constitutional|Sucre|||
BO|seat_of_government|La Paz|||
BQ|capital|Kralendijk|||
BR|capital|Brasília|||
BS|capital|Nassau|||
BT|capital|Thimphu||Timbu|Thimphu;Timpu
BW|capital|Gaborone|||
BY|capital|Minsk|||
BZ|capital|Belmopan||Belmopã|Belmopan
CA|capital|Ottawa||Ottawa|Otava
CC|capital|West Island|||
CD|capital|Kinshasa||Kinshasa|Quinxassa
CF|capital|Bangui|||
CG|capital|Brazzaville||Brazzaville|Brazavile
CH|capital|Bern|Berne|Berna|Bern;Berne
CI|capital|Yamoussoukro||Yamoussoukro|Iamussucro
CI|seat_of_government|Abidjan||Abidjan|Abidjã
CK|capital|Avarua|||
CL|capital|Santiago|Santiago de Chile||Santiago do Chile;Santiago de Chile
CM|capital|Yaoundé||Iaundé|Yaoundé
CN|capital|Beijing|Peking|Pequim|Beijing
CO|capital|Bogotá|||
CR|capital|San José|||São José
CU|capital|Havana|La Habana||La Habana
CV|capital|Praia|||
CW|capital|Willemstad|||
CX|capital|Flying Fish Cove|||
CY|capital|Nicosia|Lefkosia|Nicósia|Nicosia
CZ|capital|Prague|Praha|Praga|Praha
DE|capital|Berlin||Berlim|Berlin
DJ|capital|Djibouti|Djibouti City|Djibuti|Jibuti;Cidade do Djibuti
DK|capital|Copenhagen|København|Copenhague|København;Copenhaga
DM|capital|Roseau|||
DO|capital|Santo Domingo|||São Domingos
DZ|capital|Algiers|Alger|Argel|Alger
EC|capital|Quito|||
EE|capital|Tallinn||Tallinn|Talin
EG|capital|Cairo||Cairo|
EH|capital|El Aaiún|Laayoune;Laâyoune;El Aaiun|El Aaiún|Laayoune;Laâyoune;El Aiune
ER|capital|Asmara|Asmera||
ES|capital|Madrid||Madri|Madrid
ET|capital|Addis Ababa||Adis Abeba|Addis Abeba;Addis Ababa
FI|capital|Helsinki||Helsinque|Helsinki;Helsínquia
FJ|capital|Suva|||
FK|capital|Stanley|Port Stanley||Port Stanley
FM|capital|Palikir||Palikir|Paliquir
FO|capital|Tórshavn|Thorshavn||Thorshavn
FR|capital|Paris|||
GA|capital|Libreville|||
GB|capital|London||Londres|
GD|capital|Saint George's|St. George's;St Georges||St. George's
GE|capital|Tbilisi|Tiflis||Tiflis
GF|capital|Cayenne||Caiena|Cayenne
GG|capital|Saint Peter Port|St. Peter Port;St Peter Port||St. Peter Port
GH|capital|Accra||Acra|Accra
GI|capital|Gibraltar|||
GL|capital|Nuuk|Godthåb||Godthåb
GM|capital|Banjul|||
GN|capital|Conakry||Conacri|Conakry
GP|capital|Basse-Terre|||
GQ|capital|Ciudad de la Paz|Oyala|Ciudad de la Paz|Cidade da Paz;Oyala
GQ|seat_of_government|Malabo|||
GR|capital|Athens|Athina|Atenas|
GT|capital|Guatemala City|Guatemala;Ciudad de Guatemala|Cidade da Guatemala|Guatemala
GU|capital|Hagåtña|Agana;Agaña||Agana
GW|capital|Bissau|||
GY|capital|Georgetown|||
HN|capital|Tegucigalpa|||
HR|capital|Zagreb|||
HT|capital|Port-au-Prince||Porto Príncipe|Port-au-Prince
HU|capital|Budapest||Budapeste|Budapest
ID|capital|Jakarta||Jacarta|Jakarta
IE|capital|Dublin|Baile Átha Cliath||
IL|proclaimed|Jerusalem||Jerusalém|
IL|diplomatic|Tel Aviv|Tel Aviv-Yafo||Tel Aviv-Yafo;Telavive
IM|capital|Douglas|||
IN|capital|New Delhi||Nova Délhi|Nova Deli;Nova Déli;New Delhi
IQ|capital|Baghdad||Bagdá|Bagdad;Bagdade;Baghdad
IR|capital|Tehran|Teheran|Teerã|Teerão;Tehran;Teheran
IS|capital|Reykjavík||Reykjavík|Reiquiavique
IT|capital|Rome|Roma|Roma|
JE|capital|Saint Helier|St. Helier;St Helier||St. Helier
JM|capital|Kingston|||
JO|capital|Amman||Amã|Amman;Amão
JP|capital|Tokyo|Tokio|Tóquio|Tokyo
KE|capital|Nairobi||Nairóbi|Nairobi
KG|capital|Bishkek||Bishkek|Bisqueque
KH|capital|Phnom Penh||Phnom Penh|Pnom Pen;Pnom Penh
KI|capital|South Tarawa|Tarawa|Tarawa do Sul|Tarawa;South Tarawa
KM|capital|Moroni|||
KN|capital|Basseterre|||
KP|capital|Pyongyang||Pyongyang|Pionguiangue
KR|capital|Seoul||Seul|Seoul
KW|capital|Kuwait City|Kuwait|Cidade do Kuwait|Kuwait;Kuaite
KY|capital|George Town|||
KZ|capital|Astana|Nur-Sultan||Nur-Sultan
LA|capital|Vientiane||Vientiane|Vienciana
LB|capital|Beirut||Beirute|Beirut
LC|capital|Castries|||
LI|capital|Vaduz|||
LK|legislative|Sri Jayawardenepura Kotte|Kotte;Sri Jayawardenapura Kotte;Sri Jayewardenepura Kotte||Kotte;Sri Jayawardenapura Kotte;Sri Jayewardenepura Kotte
LK|administrative|Colombo|||
LR|capital|Monrovia||Monróvia|Monrovia
LS|capital|Maseru|||
LT|capital|Vilnius|||Vílnius
LU|capital|Luxembourg|Luxembourg City|Luxemburgo|Cidade de Luxemburgo;Luxembourg
LV|capital|Riga|||
LY|capital|Tripoli||Trípoli|Tripoli
MA|capital|Rabat|||
MC|capital|Monaco||Mônaco|Mónaco;Monaco
MD|capital|Chișinău|Kishinev||Quixinau;Kishinev
ME|capital|Podgorica|||
MF|capital|Marigot|||
MG|capital|Antananarivo|||
MH|capital|Majuro|||
MK|capital|Skopje||Escópia|Skopje
ML|capital|Bamako|||
MM|capital|Naypyidaw|Nay Pyi Taw;Naypyitaw||Nay Pyi Taw;Nepiedó
MN|capital|Ulaanbaatar|Ulan Bator|Ulan Bator|Ulaanbaatar;Ulão Bator
MP|capital|Saipan|||
MQ|capital|Fort-de-France|||
MR|capital|Nouakchott||Nouakchott|Nuaquechote
MS|capital|Plymouth|||
MS|seat_of_government|Brades|||
MT|capital|Valletta||Valeta|Valletta
MU|capital|Port Louis|||
MV|capital|Malé|||
MW|capital|Lilongwe|||
MX|capital|Mexico City|Ciudad de México;CDMX;Mexico|Cidade do México|Ciudad de México;CDMX;México
MY|capital|Kuala Lumpur|KL||KL
MY|administrative|Putrajaya|||
MZ|capital|Maputo|||
NA|capital|Windhoek|||
NC|capital|Nouméa||Nouméa|Numeia
NE|capital|Niamey||Niamey|Niamei
NF|capital|Kingston|||
NG|capital|Abuja|||
NI|capital|Managua||Manágua|Managua
NL|constitutional|Amsterdam||Amsterdã|Amesterdão;Amsterdam
NL|seat_of_government|The Hague|Den Haag;'s-Gravenhage|Haia|Den Haag
NO|capital|Oslo|||
NP|capital|Kathmandu||Katmandu|Kathmandu
NR|capital|Yaren|||
NU|capital|Alofi|||
NZ|capital|Wellington|||
OM|capital|Muscat|Masqat|Mascate|Muscat
PA|capital|Panama City|Panama|Cidade do Panamá|Panamá
PE|capital|Lima|||
PF|capital|Papeete|||
PG|capital|Port Moresby|||
PH|capital|Manila||Manila|Manilha
PK|capital|Islamabad||Islamabad|Islamabade
PL|capital|Warsaw|Warszawa|Varsóvia|Warszawa
PM|capital|Saint-Pierre|St. Pierre||
PN|capital|Adamstown|||
PR|capital|San Juan|||
PS|proclaimed|East Jerusalem|Jerusalem|Jerusalém Oriental|Jerusalém
PS|seat_of_government|Ramallah||Ramallah|Ramala
PT|capital|Lisbon|Lisboa|Lisboa|
PW|capital|Ngerulmud|||
PY|capital|Asunción||Assunção|Asunción
QA|capital|Doha|||
RE|capital|Saint-Denis|||
RO|capital|Bucharest|București|Bucareste|București
RS|capital|Belgrade|Beograd|Belgrado|Beograd
RU|capital|Moscow|Moskva|Moscou|Moscovo;Moskva
RW|capital|Kigali|||
SA|capital|Riyadh||Riad|Riyadh;Riade
SB|capital|Honiara|||
SC|capital|Victoria||Vitória|Victoria
SD|capital|Khartoum||Cartum|Khartoum
SE|capital|Stockholm||Estocolmo|Stockholm
SG|capital|Singapore||Singapura|Singapore
SH|capital|Jamestown|||
SI|capital|Ljubljana||Liubliana|Ljubljana
SJ|capital|Longyearbyen|||
SK|capital|Bratislava|||
SL|capital|Freetown|||
SM|capital|San Marino|City of San Marino|San Marino|Cidade de San Marino;São Marinho
SN|capital|Dakar||Dacar|Dakar
SO|capital|Mogadishu|Muqdisho|Mogadíscio|Mogadíxio;Mogadishu
SR|capital|Paramaribo|||
SS|capital|Juba|||
ST|capital|São Tomé|||
SV|capital|San Salvador|||
SX|capital|Philipsburg|||
SY|capital|Damascus||Damasco|Damascus
SZ|administrative|Mbabane|||
SZ|legislative|Lobamba|||
TC|capital|Cockburn Town|||
TD|capital|N'Djamena|Ndjamena||Jamena;Ndjamena
TG|capital|Lomé|||
TH|capital|Bangkok|Krung Thep||Banguecoque
TJ|capital|Dushanbe||Duchambé|Dushanbe
TL|capital|Dili||Díli|
TM|capital|Ashgabat|Ashkhabad|Asgabate|Ashgabat
TN|capital|Tunis||Túnis|Tunis
TO|capital|Nukuʻalofa|||
TR|capital|Ankara||Ancara|Ankara
TT|capital|Port of Spain||Porto de Espanha|Port of Spain
TV|capital|Funafuti|||
TW|capital|Taipei||Taipé|Taipei;Taibei
TZ|capital|Dodoma|||
UA|capital|Kyiv|Kiev|Kiev|Kyiv;Quieve
UG|capital|Kampala||Campala|Kampala
US|capital|Washington, D.C.|Washington;Washington DC;Washington D.C.;DC|Washington, D.C.|Washington;Washington DC;DC
UY|capital|Montevideo||Montevidéu|Montevideo
UZ|capital|Tashkent|Toshkent|Tashkent|Tasquente;Toshkent
VA|capital|Vatican City|Vatican|Cidade do Vaticano|Vaticano
VC|capital|Kingstown|||
VE|capital|Caracas|||
VG|capital|Road Town|||
VI|capital|Charlotte Amalie|||
VN|capital|Hanoi|Ha Noi|Hanói|Hanoi
VU|capital|Port Vila|||
WF|capital|Mata-Utu|||
WS|capital|Apia||Ápia|Apia
XK|capital|Pristina|Prishtina;Prishtinë||Prishtina;Prishtinë
YE|capital|Sanaa|Sana'a|Sanaá|Sana;Sanaa;Sana'a
YT|capital|Mamoudzou|||
ZA|administrative|Pretoria|Tshwane|Pretória|Tshwane
ZA|legislative|Cape Town|Kaapstad|Cidade do Cabo|Cape Town
ZA|judicial|Bloemfontein|Mangaung||Mangaung
ZM|capital|Lusaka|||
ZW|capital|Harare|||
`;
