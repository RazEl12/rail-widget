import type { StationInfo } from './source.js';

/**
 * Every Israel Railways station: GTFS stop_code, Hebrew name (as in the live data), English name.
 * Bundled so the picker opens instantly. Generated from the Open Bus Stride API on 2026-11-30 (70 stations).
 * English names come from the Ministry of Transport GTFS translations.txt, with obvious misspellings
 * corrected by hand (e.g. "Hertsliya" -> "Herzliya"). Regenerate with StrideSource.fetchStations().
 */
export const STATIONS: StationInfo[] = [
  {"code": "17109", "name": "אופקים", "en": "Ofakim"},
  {"code": "17116", "name": "אחיהוד", "en": "Ahihud"},
  {"code": "17070", "name": "אשדוד עד הלום- מטרופול", "en": "Ashdod Ad Halom"},
  {"code": "17072", "name": "אשקלון", "en": "Ashkelon"},
  {"code": "17066", "name": "באר יעקב", "en": "Be'er Ya'akov"},
  {"code": "17084", "name": "באר שבע מרכז", "en": "Be'er Sheva Center"},
  {"code": "17082", "name": "באר שבע צפון", "en": "Be'er Sheva North"},
  {"code": "17032", "name": "בית יהושע", "en": "Beit Yehoshua"},
  {"code": "17111", "name": "בית שאן - דוד לוי", "en": "Beit She'an"},
  {"code": "17074", "name": "בית שמש", "en": "Beit Shemesh"},
  {"code": "17040", "name": "בני ברק", "en": "Bnei Brak"},
  {"code": "17024", "name": "בנימינה", "en": "Binyamina"},
  {"code": "17018", "name": "בת גלים", "city": "חיפה", "en": "Bat Galim"},
  {"code": "17052", "name": "בת ים אלי כהן - יוספטל", "en": "Bat Yam Elie Cohen–Yoseftal"},
  {"code": "17054", "name": "בת ים קוממיות", "en": "Bat Yam Komemiyut"},
  {"code": "17086", "name": "דימונה", "en": "Dimona"},
  {"code": "17100", "name": "הוד השרון", "en": "Hod HaSharon"},
  {"code": "17034", "name": "הרצליה", "en": "Herzliya"},
  {"code": "17046", "name": "השלום", "city": "תל אביב", "en": "Tel Aviv HaShalom"},
  {"code": "2653", "name": "חדרה מזרח", "en": "Hadera East"},
  {"code": "17028", "name": "חדרה מערב", "en": "Hadera West"},
  {"code": "17050", "name": "חולון וולפסון", "en": "Holon Wolfson"},
  {"code": "17020", "name": "חוף הכרמל", "city": "חיפה", "en": "Hof HaCarmel"},
  {"code": "17010", "name": "חוצות מפרץ", "city": "חיפה", "en": "Hutzot HaMifrats"},
  {"code": "17016", "name": "חיפה מרכז", "en": "Haifa Center"},
  {"code": "2643", "name": "טירה-כוכב יאיר", "en": "Tira–Kokhav Ya'ir"},
  {"code": "17068", "name": "יבנה מזרח", "en": "Yavne East"},
  {"code": "17096", "name": "יבנה מערב", "en": "Yavne West"},
  {"code": "17118", "name": "ירושלים/יצחק נבון", "en": "Jerusalem Yitzhak Navon"},
  {"code": "17113", "name": "כפר ברוך", "en": "Kfar Barukh"},
  {"code": "17056", "name": "כפר חבד", "en": "Kfar Chabad"},
  {"code": "17110", "name": "כפר יהושע", "en": "Kfar Yehoshua"},
  {"code": "17092", "name": "כפר סבא", "en": "Kfar Saba"},
  {"code": "17115", "name": "כרמיאל", "en": "Karmiel"},
  {"code": "17088", "name": "להבים רהט", "en": "Lehavim–Rahat"},
  {"code": "17058", "name": "לוד", "en": "Lod"},
  {"code": "17062", "name": "לוד גני אביב", "en": "Lod Ganei Aviv"},
  {"code": "17002", "name": "מודיעין מרכז", "en": "Modi'in Center"},
  {"code": "17120", "name": "מזכרת בתיה", "en": "Mazkeret Batya"},
  {"code": "17123", "name": "מרכזית המפרץ", "city": "חיפה", "en": "HaMifrats Central"},
  {"code": "17008", "name": "מרכזית המפרץ/קו החוף", "city": "חיפה", "en": "HaMifrats Central (Coastal Line)"},
  {"code": "17014", "name": "נהריה", "en": "Nahariya"},
  {"code": "17090", "name": "נתב״ג", "en": "Ben Gurion Airport"},
  {"code": "17108", "name": "נתיבות", "en": "Netivot"},
  {"code": "17030", "name": "נתניה", "en": "Netanya"},
  {"code": "17114", "name": "נתניה קריית ספיר", "en": "Netanya Kiryat Sapir"},
  {"code": "17044", "name": "סגולה", "en": "Segula"},
  {"code": "17012", "name": "עכו", "en": "Akko"},
  {"code": "17112", "name": "עפולה", "en": "Afula"},
  {"code": "17022", "name": "עתלית", "en": "Atlit"},
  {"code": "17000", "name": "פאתי מודיעין", "en": "Pa'atei Modi'in"},
  {"code": "17048", "name": "צומת חולון", "en": "Holon Junction"},
  {"code": "17026", "name": "קיסריה פרדס חנה", "en": "Caesarea–Pardes Hanna"},
  {"code": "17042", "name": "קרית אריה", "en": "Kiryat Arye"},
  {"code": "17080", "name": "קרית גת", "en": "Kiryat Gat"},
  {"code": "17004", "name": "קרית חיים", "en": "Kiryat Haim"},
  {"code": "17117", "name": "קרית מוצקין", "en": "Kiryat Motzkin"},
  {"code": "17119", "name": "קרית מלאכי", "en": "Kiryat Mal'akhi"},
  {"code": "17094", "name": "ראש העין צפון", "en": "Rosh HaAyin North"},
  {"code": "17098", "name": "ראשונים", "city": "ראשון לציון", "en": "Rishonim"},
  {"code": "17064", "name": "רחובות", "en": "Rehovot"},
  {"code": "17060", "name": "רמלה", "en": "Ramla"},
  {"code": "17122", "name": "רעננה דרום", "en": "Ra'anana South"},
  {"code": "17121", "name": "רעננה מערב", "en": "Ra'anana West"},
  {"code": "17102", "name": "רשל״צ משה דיין", "city": "ראשון לציון", "en": "Rishon LeZion Moshe Dayan"},
  {"code": "17106", "name": "שדרות", "en": "Sderot"},
  {"code": "2652", "name": "שומרון-טייבה", "en": "Shomron–Taibe"},
  {"code": "17036", "name": "תל אביב האוניברסיטה - אקספו", "en": "Tel Aviv University"},
  {"code": "17104", "name": "תל אביב ההגנה", "en": "Tel Aviv HaHagana"},
  {"code": "17038", "name": "תל אביב מרכז", "en": "Tel Aviv Center"},
];

/** English for the city aliases used in search, so "Tel Aviv" also finds HaShalom. */
export const CITY_EN: Record<string, string> = {
  'תל אביב': 'Tel Aviv',
  'חיפה': 'Haifa',
  'ראשון לציון': 'Rishon LeZion',
};

const byCode = new Map(STATIONS.map((s) => [s.code, s]));
/** Station name in the given language (falls back to the name from the data). */
export function stationName(code: string, fallback: string, lang: 'he' | 'en'): string {
  const s = byCode.get(code);
  return lang === 'en' ? (s?.en ?? fallback) : (s?.name ?? fallback);
}
