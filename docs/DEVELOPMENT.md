# פיתוח

## פקודות

```bash
npm install
npm test                                   # טסטים (Vitest): מנוע המיקום, החיפוש ופענוח הנתונים
npm run typecheck                          # בדיקת טיפוסים לכל החבילות
npm run demo                               # החלונית בדפדפן עם נתוני דוגמה: http://localhost:5173
npm start                                  # האפליקציה עצמה (Electron) עם נתונים אמיתיים
RAIL_DEMO=1 npm run start -w apps/desktop  # האפליקציה עם נתוני דוגמה
npm run cli -- "חיפה מרכז" "תל אביב מרכז"  # חיפוש אמיתי בטרמינל: רכבות, מיקום ועיכוב
```

לא צריך מפתח API. אם רצים מאחורי פרוקסי (למשל בסביבת ענן), צריך להגדיר `NODE_USE_ENV_PROXY=1` לפני `npm run cli`.

## בניית האפליקציה (DMG)

```bash
npm run dist     # על Mac: apps/desktop/release/*.dmg + *.zip
```

ב-GitHub הבנייה רצה ב-workflow ‏[`build-mac.yml`](../.github/workflows/build-mac.yml): ידנית מלשונית Actions, או אוטומטית כשדוחפים תג כמו `v0.2.0`, ואז נוצר גם Release. האפליקציה חתומה חתימה מקומית בלבד (ad-hoc) ולא עברה notarization, ולכן משתמשים צריכים לפתוח אותה בפעם הראשונה עם קליק ימני ← Open.

האייקונים נוצרים בסקריפטים: `node apps/desktop/scripts/app-icon.cjs apps/desktop/build` לאייקון האפליקציה, ו-`node apps/desktop/scripts/tray-icon.cjs apps/desktop/assets` לאייקון שבשורת התפריטים.

## הדמו בדפדפן

`npm run demo` מריץ את הממשק בלי Electron ובלי רשת (`apps/desktop/src/widget/backend.ts`). רשימת התחנות אמיתית, והנסיעות לדוגמה. אפשר להוסיף לכתובת:

| פרמטר | מה עושה |
|---|---|
| `?ago=40` | פותח ישר נסיעה שיצאה לפני 40 דקות. בלי הפרמטר נפתח חלון הבחירה |
| `?stale=20` | הנתון בן 20 דקות. מעל 15 מוצג "לא ודאי" |
| `?transfer` | נסיעה עם החלפת רכבת |
| `?lang=en` / `?lang=he` | שפת הממשק. בלי הפרמטר: לפי שפת הדפדפן |
| `?mini` | נפתח ממוזער לאייקון |
| `?delay=9` | הרכבת הראשונה מאחרת 9 דקות (כדי לראות את אזהרת ההחלפה, יחד עם `?transfer`) |
| `?tick` | שולח עדכון כל שנייה וחיפוש לוקח 2.5 שניות, כמו באפליקציה האמיתית |

## בדיקות בדפדפן וצילומי מסך

שני הסקריפטים צריכים `npm run demo` רץ ו-Playwright מותקן:

```bash
node apps/desktop/scripts/picker-check.cjs     # מסלול הבחירה: החלון לא נסגר מעדכונים, החלפת רכבת, עריכת תחנה
node apps/desktop/scripts/screenshots.cjs en   # צילומי מסך באנגלית, במצב כהה, ל-docs/screenshots
node apps/desktop/scripts/screenshots.cjs he   # בעברית, ל-docs/screenshots/he
```

`picker-check` נכתב בעקבות באג: חלון הבחירה נסגר מעצמו בכל עדכון בזמן אמת. הסקריפט מוודא שזה לא חוזר.

## עדכון רשימת התחנות

הרשימה נמצאת ב-`packages/data/src/stations.ts`. כשנפתחת תחנה חדשה או שתחנה משנה שם, מייצרים אותה מחדש מהנתונים החיים עם `StrideSource.fetchStations()`. למשל:

```bash
npx tsx -e "import('./packages/data/src/stride.ts').then(async m => console.log(JSON.stringify(await new m.StrideSource().fetchStations())))"
```

תחנות ששמן לא כולל את העיר מקבלות שדה `city` (טבלת `CITY_BY_CODE` ב-`stride.ts`), כדי שחיפוש לפי עיר ימצא גם אותן. למשל "השלום" נמצאת בתל אביב.

## שפות

כל הטקסטים של הממשק נמצאים ב-`apps/desktop/src/widget/i18n.ts` (עברית ואנגלית). שמות התחנות באנגלית נמצאים ב-`stations.ts` (שדה `en`), והתצוגה עוברת דרך `stationName()`. השפה נשמרת ב-`prefs.json`, וכיוון הטקסט (RTL/LTR) מתחלף יחד איתה. לכן ה-CSS משתמש במאפיינים לוגיים (`inset-inline-start` ולא `right`).

## מבנה הקוד

| קובץ | תפקיד |
|---|---|
| `packages/core/src/estimate.ts` | `estimatePosition`: איפה הרכבת עכשיו ומה רמת הדיוק |
| `packages/data/src/stride.ts` | חיפוש (`searchTrips`, `targetedTrips`), השלמת תחנות (`hydrate`) ומיקום ועיכוב (`fetchRealtime`) |
| `packages/data/src/source.ts` | הממשק `TripSource` שכל מקור נתונים מממש |
| `apps/desktop/src/main/main.ts` | חלון, עדכון כל דקה, IPC, שמירה, עותק יחיד |
| `apps/desktop/src/widget/Picker.tsx` | חלון הבחירה: השלמה אוטומטית, מועדפים, רשימת רכבות |
| `apps/desktop/src/widget/Widget.tsx` | החלונית: איפה עכשיו, הבאה, יעד, עיכוב |
| `apps/desktop/src/widget/App.tsx` | מעבר בין חלון הבחירה לחלונית. נסגר רק בלחיצה על רכבת |

## הוספת מקור נתונים

מממשים את `TripSource` (`searchTrips`, `fetchRealtime`, `listStations`, ואפשר גם `hydrate`) ומחליפים את `source` ב-`main.ts`. המנוע והממשק לא תלויים במקור. כך, למשל, אפשר להוסיף בעתיד SIRI ישירות ממשרד התחבורה.
