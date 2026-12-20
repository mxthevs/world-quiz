// Curated entity names.
//
// Base: Unicode CLDR short names (cldr-localenames-full). This file adds what
// CLDR lacks or provides in a format unsuitable for a quiz:
//   - official names (en/pt)
//   - aliases accepted as answers
//   - Latin-script endonyms (accepted in both locales)
//   - display-name overrides, when the CLDR name is too bureaucratic for a
//     quiz ("Congo - Kinshasa", "Hong Kong, RAE…")
//
// Line format (fields separated by "|", lists by ";"):
//   CODE | enName | enOfficial | enAliases | ptName | ptOfficial | ptAliases | endonyms
// Empty name field = use the CLDR name.
//
// Aliases are only needed when they still differ after normalization
// (diacritics, case, punctuation and hyphens are already ignored).

export const NAMES_TABLE = `
AD||Principality of Andorra|||Principado de Andorra||
AE||United Arab Emirates|UAE;Emirates||Emirados Árabes Unidos|EAU;Emirados|
AF||Islamic Republic of Afghanistan|||República Islâmica do Afeganistão||
AG|Antigua and Barbuda|Antigua and Barbuda|Antigua & Barbuda;Antigua||Antígua e Barbuda|Antígua|
AI||Anguilla|||Anguila|Anguilla|
AL||Republic of Albania|||República da Albânia||Shqipëria;Shqipëri
AM||Republic of Armenia|||República da Armênia|Arménia;Armenia|
AO||Republic of Angola|||República de Angola||
AQ||Antarctica|||Antártida|Antártica;Antárctida|
AR||Argentine Republic|||República Argentina||
AS||Territory of American Samoa|||Território da Samoa Americana||
AT||Republic of Austria|||República da Áustria||Österreich
AU||Commonwealth of Australia|||Comunidade da Austrália||
AW||Aruba|||Aruba||
AX|Åland Islands|Åland Islands|Aland;Åland|Ilhas Åland|Ilhas Åland|Åland;Aland|Ahvenanmaa
AZ||Republic of Azerbaijan|||República do Azerbaijão||Azərbaycan
BA|Bosnia and Herzegovina|Bosnia and Herzegovina|Bosnia & Herzegovina;Bosnia-Herzegovina;BiH||Bósnia e Herzegovina|Bósnia-Herzegovina;Bósnia e Herzegóvina;Bósnia-Herzegóvina;Bósnia|Bosna i Hercegovina
BB||Barbados|||Barbados||
BD||People's Republic of Bangladesh|||República Popular do Bangladesh|Bangladexe|
BE||Kingdom of Belgium|||Reino da Bélgica||België;Belgique;Belgien
BF||Burkina Faso||Burkina Faso|Burkina Faso|Burquina Faso;Burquina|
BG||Republic of Bulgaria|||República da Bulgária||
BH||Kingdom of Bahrain||Bahrein|Reino do Bahrein|Barein;Barém;Bareine;Bahrain|
BI||Republic of Burundi|||República do Burundi||
BJ||Republic of Benin|||República do Benin|Benim|
BL|Saint Barthélemy|Collectivity of Saint Barthélemy|St. Barthélemy;St Barts;Saint Barts;St. Barts||Coletividade de São Bartolomeu||Saint-Barthélemy
BM||Bermuda|Bermudas||Bermudas|Bermuda|
BN||Brunei Darussalam|||Brunei Darussalam||
BO||Plurinational State of Bolivia|||Estado Plurinacional da Bolívia||
BQ||Bonaire, Sint Eustatius and Saba|Bonaire;BES Islands;Bonaire, Sint Eustatius and Saba||Bonaire, Santo Eustáquio e Saba|Caribe Neerlandês;Bonaire;Ilhas BES;Bonaire, Santo Eustáquio e Saba|
BR||Federative Republic of Brazil|||República Federativa do Brasil||Brasil
BS||Commonwealth of The Bahamas|The Bahamas||Comunidade das Bahamas||
BT||Kingdom of Bhutan|||Reino do Butão|Butã|
BV||Bouvet Island|Bouvet||Ilha Bouvet|Bouvet|Bouvetøya
BW||Republic of Botswana|||República do Botsuana|Botswana|
BY||Republic of Belarus||Bielorrússia|República da Bielorrússia|Belarus;Bielorússia|Belarus
BZ||Belize|||Belize||
CA||Canada|||Canadá||
CC||Territory of the Cocos (Keeling) Islands|Cocos Islands;Keeling Islands||Território das Ilhas Cocos (Keeling)|Ilhas Cocos;Ilhas Keeling|
CD|Democratic Republic of the Congo|Democratic Republic of the Congo|DR Congo;DRC;Congo-Kinshasa;Congo (DRC);Democratic Republic of Congo;DR of the Congo|República Democrática do Congo|República Democrática do Congo|RD Congo;RDC;Congo-Kinshasa;RD do Congo|
CF||Central African Republic|CAR||República Centro-Africana|RCA|
CG|Republic of the Congo|Republic of the Congo|Congo;Congo-Brazzaville;Republic of Congo;Congo (Republic)|República do Congo|República do Congo|Congo;Congo-Brazzaville|
CH||Swiss Confederation|||Confederação Suíça||Schweiz;Suisse;Svizzera;Svizra
CI|Côte d'Ivoire|Republic of Côte d'Ivoire|Ivory Coast|Costa do Marfim|República da Costa do Marfim|Côte d'Ivoire|
CK||Cook Islands|||Ilhas Cook||
CL||Republic of Chile|||República do Chile||
CM||Republic of Cameroon|||República dos Camarões|Camarão|Cameroun
CN||People's Republic of China|PRC||República Popular da China|RPC|Zhongguo
CO||Republic of Colombia|||República da Colômbia||
CR||Republic of Costa Rica|||República da Costa Rica||
CU||Republic of Cuba|||República de Cuba||
CV|Cape Verde|Republic of Cabo Verde|Cabo Verde||República de Cabo Verde||
CW||Country of Curaçao|||País de Curaçao||
CX||Territory of Christmas Island|||Território da Ilha Christmas|Ilha do Natal|
CY||Republic of Cyprus|||República de Chipre||
CZ|Czechia|Czech Republic|Czech Republic|Tchéquia|República Tcheca|República Tcheca;Chéquia;República Checa|Česko;Česká republika
DE||Federal Republic of Germany|||República Federal da Alemanha||Deutschland
DJ||Republic of Djibouti|Jibuti||República do Djibuti|Jibuti|
DK||Kingdom of Denmark|||Reino da Dinamarca||Danmark
DM||Commonwealth of Dominica|||Comunidade da Dominica||
DO||Dominican Republic|||República Dominicana||
DZ||People's Democratic Republic of Algeria|||República Argelina Democrática e Popular||
EC||Republic of Ecuador|||República do Equador||Ecuador
EE||Republic of Estonia|||República da Estônia|Estónia|Eesti
EG||Arab Republic of Egypt|||República Árabe do Egito|Egipto|
EH||Western Sahara|||Saara Ocidental|Sahara Ocidental|
ER||State of Eritrea|||Estado da Eritreia||
ES||Kingdom of Spain|||Reino da Espanha||España
ET||Federal Democratic Republic of Ethiopia|||República Democrática Federal da Etiópia||
FI||Republic of Finland|||República da Finlândia||Suomi
FJ||Republic of Fiji|||República de Fiji|Fidji|
FK||Falkland Islands|Falklands;Malvinas;Islas Malvinas;Falkland Islands (Islas Malvinas)||Ilhas Malvinas (Falkland)|Malvinas;Ilhas Falkland;Falkland;Falklands|
FM||Federated States of Micronesia|Micronesia;FSM||Estados Federados da Micronésia|Micronésia|
FO||Faroe Islands|Faroes;Faeroe Islands;Faroe||Ilhas Faroé|Faroé;Ilhas Feroé;Feroé;Ilhas Faroe|Føroyar
FR||French Republic|||República Francesa||
GA||Gabonese Republic|||República Gabonesa||
GB||United Kingdom of Great Britain and Northern Ireland|UK;Great Britain;Britain||Reino Unido da Grã-Bretanha e Irlanda do Norte|Grã-Bretanha|
GD||Grenada|||Granada||
GE||Georgia|||Geórgia||
GF||French Guiana|||Guiana Francesa||Guyane
GG||Bailiwick of Guernsey|||Bailiado de Guernsey|Guernesey|
GH||Republic of Ghana|||República do Gana||
GI||Gibraltar|||Gibraltar||
GL||Greenland|||Groenlândia|Gronelândia|Kalaallit Nunaat;Grønland
GM||Republic of The Gambia|The Gambia||República da Gâmbia||
GN||Republic of Guinea|Guinea-Conakry||República da Guiné|Guiné-Conacri|
GP||Guadeloupe|||Guadalupe||
GQ||Republic of Equatorial Guinea|||República da Guiné Equatorial||
GR||Hellenic Republic|Hellas||República Helênica|República Helénica|
GS|South Georgia and the South Sandwich Islands|South Georgia and the South Sandwich Islands|South Georgia;South Georgia & South Sandwich Islands||Ilhas Geórgia do Sul e Sandwich do Sul|Geórgia do Sul|
GT||Republic of Guatemala|||República da Guatemala||
GU||Territory of Guam|||Território de Guam||Guåhån
GW||Republic of Guinea-Bissau|||República da Guiné-Bissau||
GY||Co-operative Republic of Guyana|||República Cooperativa da Guiana||
HK|Hong Kong|Hong Kong Special Administrative Region of the People's Republic of China||Hong Kong|Região Administrativa Especial de Hong Kong da República Popular da China||
HM|Heard Island and McDonald Islands|Territory of Heard Island and McDonald Islands|Heard & McDonald Islands;Heard Island||Território das Ilhas Heard e McDonald|Ilha Heard|
HN||Republic of Honduras|||República de Honduras||
HR||Republic of Croatia|||República da Croácia||Hrvatska
HT||Republic of Haiti|||República do Haiti||
HU||Hungary|||Hungria||Magyarország
ID||Republic of Indonesia|||República da Indonésia||
IE||Ireland|Republic of Ireland||Irlanda|República da Irlanda|Éire
IL||State of Israel|||Estado de Israel||
IM||Isle of Man|||Ilha de Man||
IN||Republic of India|||República da Índia||Bharat
IO||British Indian Ocean Territory|Chagos Islands;Chagos Archipelago;BIOT||Território Britânico do Oceano Índico|Arquipélago de Chagos;Ilhas Chagos|
IQ||Republic of Iraq|||República do Iraque||
IR||Islamic Republic of Iran|||República Islâmica do Irã|Irão|
IS||Iceland|||Islândia||Ísland
IT||Italian Republic|||República Italiana||Italia
JE||Bailiwick of Jersey|||Bailiado de Jersey||
JM||Jamaica|||Jamaica||
JO||Hashemite Kingdom of Jordan|||Reino Hachemita da Jordânia||
JP||Japan|||Japão||Nippon;Nihon
KE||Republic of Kenya|||República do Quênia|Quénia;Kenya|
KG||Kyrgyz Republic|Kyrgyz Republic;Kirghizia||República Quirguiz|Quirguízia|
KH||Kingdom of Cambodia|||Reino do Camboja|Cambodja|
KI||Republic of Kiribati||Kiribati|República de Kiribati|Quiribati|
KM||Union of the Comoros|||União das Comores||
KN|Saint Kitts and Nevis|Federation of Saint Kitts and Nevis|St. Kitts & Nevis;St Kitts and Nevis;Saint Christopher and Nevis;Saint Kitts||Federação de São Cristóvão e Névis|São Cristóvão e Neves;São Cristóvão|
KP|North Korea|Democratic People's Republic of Korea|DPRK||República Popular Democrática da Coreia|RPDC;Coréia do Norte|
KR|South Korea|Republic of Korea|ROK||República da Coreia|Coréia do Sul|
KW||State of Kuwait|||Estado do Kuwait|Kuaite|
KY||Cayman Islands|Caymans||Ilhas Cayman|Ilhas Caimão;Ilhas Caimã|
KZ||Republic of Kazakhstan|||República do Cazaquistão||Qazaqstan
LA||Lao People's Democratic Republic|Lao PDR;Lao||República Democrática Popular do Laos||
LB||Lebanese Republic|||República Libanesa||
LC|Saint Lucia|Saint Lucia|St. Lucia;St Lucia||Santa Lúcia||
LI||Principality of Liechtenstein|||Principado de Liechtenstein|Listenstaine|
LK||Democratic Socialist Republic of Sri Lanka|||República Democrática Socialista do Sri Lanka||
LR||Republic of Liberia|||República da Libéria||
LS||Kingdom of Lesotho|||Reino do Lesoto|Lesotho|
LT||Republic of Lithuania|||República da Lituânia||Lietuva
LU||Grand Duchy of Luxembourg|||Grão-Ducado de Luxemburgo||Lëtzebuerg;Luxembourg
LV||Republic of Latvia|||República da Letônia|Letónia|Latvija
LY||State of Libya|||Estado da Líbia||
MA||Kingdom of Morocco|||Reino de Marrocos||
MC||Principality of Monaco|||Principado de Mônaco|Mónaco|
MD||Republic of Moldova|||República da Moldávia|Moldova|Moldova
ME||Montenegro|||Montenegro||Crna Gora
MF|Saint Martin|Collectivity of Saint Martin|St. Martin;Saint-Martin;St Martin||Coletividade de São Martinho|Saint-Martin|
MG||Republic of Madagascar|||República de Madagascar|Madagáscar|
MH||Republic of the Marshall Islands|||República das Ilhas Marshall||
MK||Republic of North Macedonia|Macedonia||República da Macedônia do Norte|Macedônia;Macedónia do Norte;Macedónia|Severna Makedonija
ML||Republic of Mali|||República do Mali||
MM|Myanmar|Republic of the Union of Myanmar|Burma|Mianmar|República da União de Mianmar|Myanmar;Birmânia|
MN||Mongolia|||Mongólia||
MO|Macao|Macao Special Administrative Region of the People's Republic of China|Macau|Macau|Região Administrativa Especial de Macau da República Popular da China|Macao|
MP||Commonwealth of the Northern Mariana Islands|Northern Marianas;NMI;CNMI||Comunidade das Ilhas Marianas do Norte|Marianas do Norte|
MQ||Martinique|||Martinica||
MR||Islamic Republic of Mauritania|||República Islâmica da Mauritânia||
MS||Montserrat|||Montserrat||
MT||Republic of Malta|||República de Malta||
MU||Republic of Mauritius|||República de Maurício|Maurícia;Ilhas Maurício|
MV||Republic of Maldives|||República das Maldivas||
MW||Republic of Malawi|||República do Malawi|Malawi;Malávi|
MX||United Mexican States|||Estados Unidos Mexicanos||México
MY||Malaysia|||Malásia||
MZ||Republic of Mozambique|||República de Moçambique||Moçambique
NA||Republic of Namibia|||República da Namíbia||
NC||New Caledonia|||Nova Caledônia|Nova Caledónia|Nouvelle-Calédonie
NE||Republic of the Niger|||República do Níger||
NF||Territory of Norfolk Island|||Território da Ilha Norfolk||
NG||Federal Republic of Nigeria|||República Federal da Nigéria||
NI||Republic of Nicaragua|||República da Nicarágua||
NL||Kingdom of the Netherlands|The Netherlands;Holland||Reino dos Países Baixos|Holanda|Nederland
NO||Kingdom of Norway|||Reino da Noruega||Norge;Noreg
NP||Federal Democratic Republic of Nepal|||República Democrática Federal do Nepal||
NR||Republic of Nauru|||República de Nauru||
NU||Niue|||Niue||
NZ||New Zealand|NZ||Nova Zelândia|NZ|Aotearoa
OM||Sultanate of Oman|||Sultanato de Omã|Omão|
PA||Republic of Panama|||República do Panamá||
PE||Republic of Peru|||República do Peru||Perú
PF||French Polynesia|||Polinésia Francesa||Polynésie française
PG||Independent State of Papua New Guinea|PNG||Estado Independente de Papua-Nova Guiné|Papua Nova Guiné;PNG|
PH||Republic of the Philippines|||República das Filipinas||Pilipinas
PK||Islamic Republic of Pakistan|||República Islâmica do Paquistão||
PL||Republic of Poland|||República da Polônia|Polónia|Polska
PM|Saint Pierre and Miquelon|Territorial Collectivity of Saint Pierre and Miquelon|St. Pierre & Miquelon;St Pierre and Miquelon||Coletividade Territorial de São Pedro e Miquelão|Saint-Pierre e Miquelon|Saint-Pierre-et-Miquelon
PN|Pitcairn Islands|Pitcairn, Henderson, Ducie and Oeno Islands|Pitcairn||Ilhas Pitcairn, Henderson, Ducie e Oeno|Pitcairn|
PR||Commonwealth of Puerto Rico|||Estado Livre Associado de Porto Rico|Puerto Rico|
PS|Palestine|State of Palestine|Palestinian Territories;State of Palestine|Palestina|Estado da Palestina|Territórios Palestinos;Estado da Palestina|
PT||Portuguese Republic|||República Portuguesa||
PW||Republic of Palau|||República de Palau||
PY||Republic of Paraguay|||República do Paraguai||
QA||State of Qatar|||Estado do Catar|Qatar|
RE||Réunion|Reunion Island||Reunião|Ilha da Reunião;Réunion|
RO||Romania|||Romênia|Roménia|România
RS||Republic of Serbia|||República da Sérvia||Srbija
RU||Russian Federation|||Federação Russa||
RW||Republic of Rwanda|||República do Ruanda|Rwanda|
SA||Kingdom of Saudi Arabia|KSA||Reino da Arábia Saudita||
SB||Solomon Islands|||Ilhas Salomão||
SC||Republic of Seychelles|||República das Seicheles|Seychelles|
SD||Republic of the Sudan|||República do Sudão||
SE||Kingdom of Sweden|||Reino da Suécia||Sverige
SG||Republic of Singapore|||República de Singapura||
SH|Saint Helena|Saint Helena, Ascension and Tristan da Cunha|St. Helena;St Helena;Saint Helena, Ascension and Tristan da Cunha||Santa Helena, Ascensão e Tristão da Cunha|Santa Helena, Ascensão e Tristão da Cunha|
SI||Republic of Slovenia|||República da Eslovênia|Eslovénia|Slovenija
SJ|Svalbard and Jan Mayen|Svalbard and Jan Mayen|Svalbard;Svalbard & Jan Mayen||Svalbard e Jan Mayen|Svalbard|
SK||Slovak Republic|||República Eslovaca||Slovensko
SL||Republic of Sierra Leone|||República da Serra Leoa||
SM||Republic of San Marino|||República de San Marino|São Marinho|
SN||Republic of Senegal|||República do Senegal||
SO||Federal Republic of Somalia|||República Federal da Somália||
SR||Republic of Suriname|Surinam||República do Suriname||
SS||Republic of South Sudan|||República do Sudão do Sul||
ST|São Tomé and Príncipe|Democratic Republic of São Tomé and Príncipe|São Tomé & Príncipe;São Tomé||República Democrática de São Tomé e Príncipe|São Tomé|
SV||Republic of El Salvador|||República de El Salvador||
SX||Sint Maarten|||Sint Maarten||
SY||Syrian Arab Republic|||República Árabe Síria||
SZ||Kingdom of Eswatini|Swaziland||Reino de Essuatíni|Suazilândia;Eswatini|
TC|Turks and Caicos Islands|Turks and Caicos Islands|Turks & Caicos Islands;Turks and Caicos;Turks & Caicos||Ilhas Turcas e Caicos|Turcas e Caicos|
TD||Republic of Chad|||República do Chade||
TF|French Southern and Antarctic Lands|French Southern and Antarctic Lands|French Southern Territories;TAAF|Terras Austrais e Antárticas Francesas|Terras Austrais e Antárticas Francesas|Territórios Franceses do Sul;TAAF|
TG||Togolese Republic|||República Togolesa||
TH||Kingdom of Thailand|||Reino da Tailândia||
TJ||Republic of Tajikistan|||República do Tadjiquistão|Tajiquistão|
TK||Tokelau|||Tokelau||
TL||Democratic Republic of Timor-Leste|East Timor||República Democrática de Timor-Leste||
TM||Turkmenistan|||Turcomenistão|Turquemenistão|
TN||Republic of Tunisia|||República da Tunísia||
TO||Kingdom of Tonga|||Reino de Tonga||
TR|Türkiye|Republic of Türkiye|Turkey||República da Turquia||Türkiye
TT|Trinidad and Tobago|Republic of Trinidad and Tobago|Trinidad & Tobago;Trinidad||República de Trinidad e Tobago|Trindade e Tobago;Trinidad;Trindade|
TV||Tuvalu|||Tuvalu||
TW||Republic of China|ROC||República da China|Formosa|
TZ||United Republic of Tanzania|||República Unida da Tanzânia||
UA||Ukraine|||Ucrânia||
UG||Republic of Uganda|||República de Uganda||
UM|United States Minor Outlying Islands|United States Minor Outlying Islands|U.S. Outlying Islands;US Minor Outlying Islands|Ilhas Menores Distantes dos Estados Unidos|Ilhas Menores Distantes dos Estados Unidos|Ilhas Menores Distantes dos EUA|
US||United States of America|USA;US;United States of America;America||Estados Unidos da América|EUA;Estados Unidos da América|
UY||Oriental Republic of Uruguay|||República Oriental do Uruguai||
UZ||Republic of Uzbekistan|||República do Uzbequistão||Oʻzbekiston
VA|Vatican City|Vatican City State|Vatican;Holy See|Vaticano|Estado da Cidade do Vaticano|Cidade do Vaticano;Santa Sé|
VC|Saint Vincent and the Grenadines|Saint Vincent and the Grenadines|St. Vincent & Grenadines;St Vincent and the Grenadines;Saint Vincent and Grenadines;Saint Vincent||São Vicente e Granadinas|São Vicente e as Granadinas;São Vicente|
VE||Bolivarian Republic of Venezuela|||República Bolivariana da Venezuela||
VG||British Virgin Islands|BVI||Ilhas Virgens Britânicas||
VI|United States Virgin Islands|Virgin Islands of the United States|U.S. Virgin Islands;US Virgin Islands;USVI||Ilhas Virgens dos Estados Unidos|Ilhas Virgens dos Estados Unidos;Ilhas Virgens dos EUA|
VN||Socialist Republic of Viet Nam|Viet Nam||República Socialista do Vietnã|Vietname;Vietnam|Việt Nam
VU||Republic of Vanuatu|||República de Vanuatu||
WF|Wallis and Futuna|Territory of the Wallis and Futuna Islands|Wallis & Futuna||Território das Ilhas Wallis e Futuna||
WS||Independent State of Samoa|||Estado Independente de Samoa||
XK||Republic of Kosovo|||República do Kosovo||Kosova
YE||Republic of Yemen|||República do Iêmen|Iémen|
YT||Department of Mayotte|||Departamento de Mayotte|Maiote|
ZA||Republic of South Africa|||República da África do Sul||
ZM||Republic of Zambia|||República da Zâmbia||
ZW||Republic of Zimbabwe|||República do Zimbábue|Zimbabué;Zimbabwe|
`;
