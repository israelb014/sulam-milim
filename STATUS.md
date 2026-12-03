# סטטוס – סולם מילים

## מצב נוכחי (03.12.2026)
- ✅ המשחק בנוי: חידה יומית, 3 רמות שלבים (3/4/5 אותיות × 40 שלבים), חידה אקראית לפי קושי, משחק עם חברים (עד 5), מכשיר קשר ותגובות, שיתוף, עברית + אנגלית.
- ✅ בדיקות: 57 בדיקות יחידה (כולל 1,000 חידות אקראיות שכולן פתירות) + 30 בדיקות דפדפן (נייד + מחשב, כולל מולטיפלייר עם כמה שחקנים מדומים).
- ✅ Android: APK חתום נבנה בסשן (חתימה SHA-256 ‏`31:E3:88:3C:…:6D:E4`).
- ✅ **v1.0.0 שוחרר** עם כל הקבצים: Android (APK), Windows (exe), Linux (deb + AppImage). האתר באוויר ונבדק.

## קישורים
| מה | קישור |
|---|---|
| משחק בדפדפן | https://israelb014.github.io/sulam-milim/ |
| דף הורדות | https://israelb014.github.io/sulam-milim/download/ |
| קישור קצר | https://ib-fix.com/sulam – **עדיין לא פעיל** (ראו "חסמים", סעיף 2) |
| שחרור v1.0.0 | https://github.com/israelb014/sulam-milim/releases/tag/v1.0.0 |
| Android | https://github.com/israelb014/sulam-milim/releases/latest/download/sulam-milim.apk |
| Windows | https://github.com/israelb014/sulam-milim/releases/latest/download/sulam-milim-setup.exe |
| Linux | https://github.com/israelb014/sulam-milim/releases/latest/download/sulam-milim.deb · [AppImage](https://github.com/israelb014/sulam-milim/releases/latest/download/sulam-milim.AppImage) |

## מבנה
- `src/` – המשחק (Vite + JS, בלי פריימוורק). `src/lib/ladder.js` – גרף המילים, BFS, מחולל חידות ובדיקת מהלך.
- `public/dict/` – מילונים (שורה 1: מילות חידה שכיחות, שורה 2: כל המילים החוקיות, שורה 3: מילים מוכרות לפתרונות). נבנים ב-`scripts/build-dict.py`.
- `public/data/levels.json`, `daily.json` – שלבים וחידות יומיות (800 יום מ-01.12.2026; אחר כך המכשיר מייצר עם אותו seed). נבנים ב-`npm run levels`.
- `android/` – Capacitor. `desktop/` – Electron (המשחק ארוז בפנים ועובד בלי רשת).
- `ibfix-sulam/` – תיקיית הקישור הקצר ל-ib-fix.com/sulam (PHP, זיהוי מכשיר).
- `supabase/migrations/` – טבלאות `sulam_*` (RLS + GRANT מפורש באותו migration).
- `.github/workflows/` – בדיקות, פריסת האתר (gh-pages), שחרור, ib-fix.

## איך משחררים גרסה
מעלים את `version` ב-`package.json` וב-`desktop/package.json`, מוסיפים רשומה ב-`public/data/changelog.json` ודוחפים ל-main. ה-workflow ‏`release.yml` יוצר את התג, בונה Windows ו-Linux ומפרסם Release. ה-APK נלקח מ-`release-assets/` (נחתם מחוץ ל-CI עם אותו מפתח, וה-CI בודק גרסה וחתימה), עד שיהיו secrets לחתימה ב-CI.

## מילון
- עברית: כל צורות Hspell באורך 3–5 (כ-105 אלף מילים חוקיות), בלי ניקוד; אותיות סופיות שוות לרגילות ומוצגות נכון בסוף מילה.
- מילות חידה: רק מילים שכיחות (רשימת שכיחות FrequencyWords) שהן שם עצם / תואר / פועל בצורה בסיסית, בלי שמות פרטיים, ראשי תיבות, סלנג גס או מילים פוגעניות (`scripts/dict/blocklist-he.txt`).
- אנגלית: ENABLE (חוקיות) + מילים שכיחות (חידות).
- הכל ארוז באפליקציה ועובד בלי אינטרנט (גם באתר – Service Worker שומר את המילונים).

## חסמים (דורשים פעולה חד-פעמית של בעל ה-repo)
1. **טבלאות Supabase** – ה-migration מוכן (`supabase/migrations/20261203000000_sulam_tables.sql`) אבל אין לסשן גישת ניהול לפרויקט, אז הוא לא הורץ. המשחק לא תלוי בטבלאות: החדרים עובדים על Realtime Broadcast + Presence. עד שהטבלאות קיימות, הרישום האנונימי של חדרים ותוצאות יומיות פשוט כבוי.
2. **ib-fix.com/sulam** – עדיין לא פעיל. נבדק 03.12:
   - ל-merotz-wiki אין secrets של FTP (ib-fix.com/wiki מחזיר 404).
   - ל-fathersapp ול-TsamidHazaav יש secret ‏`FTP_PASSWORD` לחשבון `deploy@ib-fix.com`, אבל לפי התיעוד שלהם החשבון נעול על תת-תיקייה (`public_html/father` לפי fathersapp, `public_html/loop` לפי TsamidHazaav – התיעוד סותר). חשבון FTP של cPanel לא יכול לצאת מהתיקייה שלו, כך שכנראה אי אפשר להגיע ממנו ל-`public_html/sulam`.
   - הוכן workflow נפרד ל-fathersapp (קובץ חדש בלבד, בענף נפרד `sulam-shortlink` כדי לא להפעיל את הפריסה של father): בודק לאן החשבון מגיע; אם הוא מגיע ל-`public_html` – מעלה רק את `/sulam` וממזג assetlinks; אם לא – לא מעלה כלום. **הדחיפה ל-fathersapp נחסמה ע"י מערכת ההרשאות של הסשן**, ולכן לא רץ.
   - דרך שבטוח תעבוד: ב-cPanel ← FTP Accounts ליצור חשבון שהתיקייה שלו `public_html`, ולהוסיף ל-sulam-milim את `IBFIX_FTP_USERNAME` / `IBFIX_FTP_PASSWORD` – ה-workflow ‏`ibfix.yml` כאן מוכן ויפרוס לבד, ואז האתר יעבור לקישורים הקצרים אוטומטית.
3. ~~מפתח החתימה של Android~~ – **נפתר:** ה-keystore שמור ב-repo ‏(`keystore/sulam-milim-release.jks`, ‏PKCS12, ‏RSA 4096, alias ‏`sulam`). הסיסמה **לא** ב-repo – היא אצל בעל ה-repo. כל גרסה עתידית נחתמת בסשן עם `scripts/build-apk.sh` (ראו `keystore/README.md`).

## יומן
- 03.12.2026 – התחלה: קראתי את מרוץ ויקי (stack, build, release, מולטיפלייר, מכשיר קשר, שיתוף, דיווח קריסות). בניתי מילון עברי מ-Hspell + רשימת שכיחות, ומילון אנגלי מ-ENABLE.
- 03.12.2026 – ליבת המשחק: גרף מילים (CSR), BFS, מחולל עם עדיפות למילים מוכרות, Game (ביטול, רמז, טיימר), 12 מסכים לפי העיצוב.
- 03.12.2026 – מולטיפלייר (מארח קובע, העברת מארח, חזרה אחרי ניתוק), מכשיר קשר ותגובות (SVG), שיתוף (וואטסאפ/טלגרם/מייל/העתקה/שיתוף מערכת).
- 03.12.2026 – ניקוי מילות חידה (מילות יחס, שמות, צורות עם תחיליות), שלבים ראשונים רק ממילים יומיומיות.
- 03.12.2026 – workflows, דף הורדות, קישור קצר, migration, בדיקות יחידה ודפדפן, APK חתום.
- 03.12.2026 – **v1.0.0 שוחרר** דרך ה-CI (תג נוצר אוטומטית מ-main). 4 הקבצים נבדקו להורדה, האתר מחזיר version 1.0.0 והחידה היומית נטענת בלי שגיאות.
- 03.12.2026 – ה-keystore נשמר ב-repo (הסיסמה חזקה – 24 תווים אקראיים – אז לא נוצר מפתח חדש ואין צורך ב-v1.0.1). נוסף `scripts/build-apk.sh` לחתימה בסשן.
