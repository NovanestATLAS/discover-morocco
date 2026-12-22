// Shared travel facts for the transport comparison, the road-trip planner and the month selector.
// Every figure here has a source, given beside it. No fares or prices: they change, and the site
// prints none it cannot check.
//
// ROAD: driving distance (km) and time (minutes) between places, computed on 21 December 2026 with
// OSRM (Open Source Routing Machine, router.project-osrm.org) on OpenStreetMap data
// (© OpenStreetMap contributors, ODbL), with no stops, traffic or weather. Where the two directions
// differ, the faster one is kept.
export const PLACES = { "marrakech": {  "name": "Marrakech",  "url": "destinations/marrakech.html",  "at": [   31.6295,   -7.9811  ] }, "casablanca": {  "name": "Casablanca",  "url": "destinations/casablanca.html",  "at": [   33.5731,   -7.5898  ] }, "rabat": {  "name": "Rabat",  "url": "destinations/rabat.html",  "at": [   34.0209,   -6.8416  ] }, "tangier": {  "name": "Tangier",  "url": "destinations/tangier.html",  "at": [   35.7595,   -5.834  ] }, "fes": {  "name": "Fes",  "url": "destinations/fes.html",  "at": [   34.0331,   -5.0003  ] }, "meknes": {  "name": "Meknes",  "url": "destinations/meknes.html",  "at": [   33.8935,   -5.5473  ] }, "chefchaouen": {  "name": "Chefchaouen",  "url": "destinations/chefchaouen.html",  "at": [   35.1688,   -5.2636  ] }, "essaouira": {  "name": "Essaouira",  "url": "destinations/essaouira.html",  "at": [   31.5085,   -9.7595  ] }, "agadir": {  "name": "Agadir",  "url": "destinations/agadir.html",  "at": [   30.4278,   -9.5981  ] }, "ouarzazate": {  "name": "Ouarzazate",  "url": "destinations/ouarzazate.html",  "at": [   30.9189,   -6.8934  ] }, "merzouga": {  "name": "Merzouga",  "url": "destinations/merzouga.html",  "at": [   31.099,   -4.012  ] }, "imlil": {  "name": "Imlil",  "url": "destinations/high-atlas.html",  "at": [   31.137,   -7.9197  ] }, "al-hoceima": {  "name": "Al Hoceima",  "url": "destinations/al-hoceima.html",  "at": [   35.2517,   -3.9372  ] }, "dakhla": {  "name": "Dakhla",  "url": "destinations/dakhla.html",  "at": [   23.6848,   -15.958  ] }, "ifrane": {  "name": "Ifrane",  "url": "destinations/ski.html",  "at": [   33.5228,   -5.1106  ] }, "zagora": {  "name": "Zagora",  "url": "sahara-desert-guide.html",  "at": [   30.3324,   -5.8384  ] }, "tinghir": {  "name": "Tinghir and the Todra Gorge",  "url": "destinations/ouarzazate.html#sight-gorges",  "at": [   31.515,   -5.532  ] }, "boumalne": {  "name": "Boumalne Dadès and the Dades Gorges",  "url": "destinations/ouarzazate.html#sight-gorges",  "at": [   31.3727,   -5.9886  ] }, "skoura": {  "name": "Skoura",  "url": "destinations/ouarzazate.html#sight-skoura",  "at": [   31.06,   -6.56  ] }, "ait-benhaddou": {  "name": "Aït Benhaddou",  "url": "destinations/ouarzazate.html#sight-ait-benhaddou",  "at": [   31.047,   -7.129  ] }, "ouzoud": {  "name": "Ouzoud Falls",  "url": "destinations/high-atlas.html#sight-ouzoud",  "at": [   32.015,   -6.719  ] }, "asilah": {  "name": "Asilah",  "url": "destinations/tangier.html",  "at": [   35.465,   -6.035  ] }};
export const ROAD_IDS = ["marrakech", "casablanca", "rabat", "tangier", "fes", "meknes", "chefchaouen", "essaouira", "agadir", "ouarzazate", "merzouga", "imlil", "al-hoceima", "dakhla", "ifrane", "zagora", "tinghir", "boumalne", "skoura", "ait-benhaddou", "ouzoud", "asilah"];
export const ROAD_KM = [[0,237,318,567,525,467,568,185,251,195,553,67,783,1395,525,348,362,306,234,170,158,528],[237,0,89,337,296,238,338,360,461,429,650,301,554,1605,295,581,464,489,467,403,254,298],[318,89,0,244,202,144,245,449,542,511,584,383,460,1686,200,664,546,570,549,485,335,205],[567,337,244,0,400,343,113,697,791,759,782,631,290,1934,398,912,794,819,798,734,584,47],[525,296,202,400,0,69,195,657,749,718,461,590,270,1893,65,650,470,521,757,693,383,361],[467,238,144,343,69,0,190,598,692,659,449,532,327,1835,65,639,458,510,698,634,344,304],[568,338,245,113,195,190,0,698,792,761,639,632,220,1935,260,914,648,819,800,735,585,151],[185,360,449,697,657,598,698,0,175,379,736,230,914,1339,655,532,546,489,417,353,339,658],[251,461,542,791,749,692,792,175,0,343,651,311,1008,1166,749,471,510,454,382,345,406,752],[195,429,511,759,718,659,761,379,343,0,359,239,977,1476,519,158,168,112,40,34,215,720],[553,650,584,782,461,449,639,736,651,359,0,597,695,1785,396,290,192,243,320,392,459,743],[67,301,383,631,590,532,632,230,311,239,597,0,848,1455,589,392,406,350,278,214,222,592],[783,554,460,290,270,327,220,914,1008,977,695,848,0,2151,311,884,704,755,1016,952,627,328],[1395,1605,1686,1934,1893,1835,1935,1339,1166,1476,1785,1455,2151,0,1891,1518,1643,1587,1515,1478,1549,1895],[525,295,200,398,65,65,260,655,749,519,396,589,311,1891,0,585,405,456,531,516,315,359],[348,581,664,912,650,639,914,532,471,158,290,392,884,1518,585,0,208,188,196,187,371,873],[362,464,546,794,470,458,648,546,510,168,192,406,704,1643,405,208,0,53,129,201,268,755],[306,489,570,819,521,510,819,489,454,112,243,350,755,1587,456,188,53,0,73,144,216,780],[234,467,549,798,757,698,800,417,382,40,320,278,1016,1515,531,196,129,73,0,72,227,759],[170,403,485,734,693,634,735,353,345,34,392,214,952,1478,516,187,201,144,72,0,248,694],[158,254,335,584,383,344,585,339,406,215,459,222,627,1549,315,371,268,216,227,248,0,545],[528,298,205,47,361,304,151,658,752,720,743,592,328,1895,359,873,755,780,759,694,545,0]];
export const ROAD_MIN = [[0,166,216,377,350,316,464,160,183,222,606,83,587,1046,379,396,403,343,259,201,180,348],[166,0,67,228,201,167,315,275,306,377,596,243,439,1171,230,551,463,462,414,355,227,200],[216,67,0,168,139,105,255,331,355,428,568,293,376,1219,168,602,512,512,464,406,277,139],[377,228,168,0,274,241,125,492,516,589,703,454,304,1380,303,763,673,672,626,568,438,43],[350,201,139,274,0,53,234,465,489,561,491,426,256,1353,69,702,490,551,598,539,389,245],[316,167,105,241,53,0,228,431,455,530,482,393,291,1319,82,692,481,541,566,508,360,212],[464,315,255,125,234,228,0,579,603,676,705,540,261,1467,303,849,704,759,712,654,525,146],[160,275,331,492,465,431,579,0,171,380,763,232,703,1057,495,554,560,501,416,358,333,464],[183,306,355,516,489,455,603,171,0,351,685,255,727,890,519,431,532,472,388,343,356,488],[222,377,428,589,561,530,676,380,351,0,388,288,799,1203,534,183,185,125,41,52,244,560],[606,596,568,703,491,482,705,763,685,388,0,672,703,1538,422,342,207,268,349,436,524,675],[83,243,293,454,426,393,540,232,255,288,672,0,664,1119,456,462,468,409,325,266,258,425],[587,439,376,304,256,291,261,703,727,799,703,664,0,1591,296,914,702,763,836,777,625,325],[1046,1171,1219,1380,1353,1319,1467,1057,890,1203,1538,1119,1591,0,1384,1264,1383,1324,1239,1194,1220,1352],[379,230,168,303,69,82,303,495,519,534,422,456,296,1384,0,633,421,482,543,558,329,275],[396,551,602,763,702,692,849,554,431,183,342,462,914,1264,633,0,237,222,220,226,422,734],[403,463,512,673,490,481,704,560,532,185,207,468,702,1383,421,237,0,64,145,233,320,645],[343,462,512,672,551,541,759,501,472,125,268,409,763,1324,482,222,64,0,86,173,259,644],[259,414,464,626,598,566,712,416,388,41,349,325,836,1239,543,220,145,86,0,89,253,597],[201,355,406,568,539,508,654,358,343,52,436,266,777,1194,558,226,233,173,89,0,292,538],[180,227,277,438,389,360,525,333,356,244,524,258,625,1220,329,422,320,259,253,292,0,410],[348,200,139,43,245,212,146,464,488,560,675,425,325,1352,275,734,645,644,597,538,410,0]];

export function road(a, b) {
  const i = ROAD_IDS.indexOf(a); const k = ROAD_IDS.indexOf(b);
  return i < 0 || k < 0 ? null : { km: ROAD_KM[i][k], min: ROAD_MIN[i][k] };
}

// Places on the ONCF railway (routes.html#train-times, getting-around.html).
export const RAIL = ['tangier', 'asilah', 'rabat', 'casablanca', 'meknes', 'fes', 'marrakech'];
// Direct or main train journeys with their time, from ONCF's timetables in force since
// 14 September 2026 (read 20 December 2026, routes.html#train-times). Tangier to Marrakech: Al Boraq,
// then a regular train from Casablanca (Seat61, via getting-around.html, checked 17 December 2026).
export const TRAINS = {
  'casablanca|marrakech': { time: 'About 2 h 55', often: 'Every hour' },
  'casablanca|tangier': { time: 'About 2 h 15', often: 'Every hour, from 06:00 to 21:00', boraq: true },
  'rabat|tangier': { time: 'About 1 h 20', often: 'Every hour', boraq: true },
  'marrakech|rabat': { time: 'About 4 hours', often: 'Every hour' },
  'fes|marrakech': { time: 'About 7 hours', often: 'Every hour' },
  'meknes|rabat': { time: 'About 2 h 20', often: 'Every hour' },
  'fes|rabat': { time: 'About 3 hours', often: 'Every hour' },
  'fes|meknes': { time: 'About 40 minutes', often: 'Every hour' },
  'fes|tangier': { time: 'About 4 h 10 to 4 h 40', often: 'Two a day' },
  'marrakech|tangier': { time: 'About 5 h 15', often: 'Al Boraq, then a regular train from Casablanca' },
};
// Coach journeys with a sourced time: Seat61 (Marrakech–Agadir) and Rough Guides (Marrakech–Essaouira),
// via getting-around.html, checked 17 December 2026.
export const COACHES = {
  'agadir|marrakech': { time: 'About 3 h 30', often: 'Supratours, roughly every hour' },
  'chefchaouen|fes': { time: '4 to 5 hours', often: 'CTM, several a day' },
  'chefchaouen|tangier': { time: 'About 2 h 30', often: 'CTM and Supratours, several a day' },
  'essaouira|marrakech': { time: 'About 3 hours', often: 'Every 2 to 3 hours' },
};
// Places with no coach line we can point to: reached by grand taxi, driver, tour or car.
export const NO_COACH = ['imlil', 'skoura', 'ait-benhaddou', 'ouzoud', 'boumalne', 'tinghir'];
// Direct domestic flights listed on Royal Air Maroc's domestic flights page
// (royalairmaroc.com/fr_ma/vols-domestiques), checked 21 December 2026. The page lists offers, so
// the list may be incomplete.
export const FLIGHTS = ['agadir|casablanca', 'casablanca|dakhla', 'casablanca|ouarzazate', 'agadir|dakhla', 'dakhla|marrakech'];

export const pairKey = (a, b) => [a, b].sort().join('|');

/** "About 2 h 45" from minutes, rounded to the nearest 15 minutes. */
export function hours(min, t) {
  const q = Math.max(15, Math.round(min / 15) * 15);
  const h = Math.floor(q / 60); const m = q % 60;
  if (!h) return t('about {m} min', { m });
  return m ? t('about {h} h {m}', { h, m: String(m).padStart(2, '0') }) : t('about {h} h', { h });
}
export const km = (v) => Math.max(5, Math.round(v / 5) * 5);
