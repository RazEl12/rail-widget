// Dark-mode screenshots for the README, from the browser demo (sample data).
// Start `npm run demo` first, then:
//   node apps/desktop/scripts/screenshots.cjs [en|he] [out dir]
// Defaults: en -> docs/screenshots, he -> docs/screenshots/he. Needs Playwright with Chromium.
const { chromium } = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const lang = process.argv[2] === 'he' ? 'he' : 'en';
const out = path.resolve(process.argv[3] || (lang === 'he' ? 'docs/screenshots/he' : 'docs/screenshots'));
fs.mkdirSync(out, { recursive: true });

// What the script types and clicks, per language.
const T = {
  en: {
    from: 'Haifa', to: 'Tel Aviv', pick: 'Tel Aviv Center', save: 'Save route', all: 'All stops', minimize: 'Minimize to an icon',
    steps: [
      ['Pick stations', 'Type a station or a city, in Hebrew or English'],
      ['Pick a train', 'Direct trains in the next hours; favourites in one click'],
      ['Ride', 'Where the train is, next stop, arrival and delay'],
    ],
  },
  he: {
    from: 'חיפה מרכז', to: 'תל אביב', pick: 'תל אביב מרכז', save: 'שמור מסלול', all: 'כל התחנות', minimize: 'מזער לאייקון',
    steps: [
      ['בוחרים תחנות', 'מקלידים שם או עיר, בעברית או באנגלית'],
      ['בוחרים רכבת', 'רכבות ישירות בשעות הקרובות. מועדפים בלחיצה'],
      ['נוסעים', 'איפה הרכבת, התחנה הבאה, היעד והעיכוב'],
    ],
  },
}[lang];

(async () => {
  const base = 'http://localhost:5173/';
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(base);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  const b = await chromium.launch();
  const page = async (q = '') => {
    const p = await b.newPage({ viewport: { width: 316, height: 700 }, deviceScaleFactor: 2, colorScheme: 'dark' });
    p.errs = [];
    p.on('pageerror', (e) => p.errs.push(e.message));
    await p.goto(`${base}?lang=${lang}${q ? '&' + q : ''}`);
    return p;
  };
  const shot = async (p, name) => {
    await p.mouse.move(0, 0); // no hover highlight in the picture
    await p.waitForTimeout(600);
    const box = await p.locator('.card').first().boundingBox();
    await p.screenshot({ omitBackground: true, path: `${out}/${name}.png`, clip: { x: 0, y: 0, width: 316, height: Math.ceil(box.y + box.height + 12) } });
    console.log(name, p.errs.length ? p.errs : 'ok');
  };

  // 1-4: the main flow
  let p = await page();
  await p.waitForSelector('.field input');
  await p.locator('.field input').nth(0).fill(T.from);
  await p.locator('.suggest li').first().click();
  await p.locator('.field input').nth(1).fill(T.to);
  await shot(p, '01-pick-station');
  await p.locator('.suggest li', { hasText: T.pick }).click();
  await p.getByText(T.save).click();
  await p.waitForSelector('.trips li');
  await shot(p, '02-choose-train');
  await p.locator('.trips li button').first().click();
  await p.waitForSelector('.w');
  await shot(p, '03-widget');
  await p.getByRole('button', { name: T.all }).click();
  await shot(p, '04-all-stations');
  // 7: minimized to the small train icon
  await p.getByRole('button', { name: T.minimize }).click();
  await p.waitForSelector('.mini');
  await p.mouse.move(0, 0);
  await p.waitForTimeout(500);
  const mb = await p.locator('.mini').boundingBox();
  await p.screenshot({ omitBackground: true, path: `${out}/07-mini.png`, clip: { x: Math.max(0, mb.x - 12), y: 0, width: Math.ceil(mb.width + 24), height: Math.ceil(mb.y + mb.height + 14) } });
  console.log('07-mini', p.errs.length ? p.errs : 'ok');
  // 5: no signal for a long time
  p = await page('ago=40&stale=25');
  await p.waitForSelector('.w');
  await shot(p, '05-no-signal');
  // 6: trip with a change of train
  p = await page('transfer&ago=10');
  await p.waitForSelector('.w');
  await shot(p, '06-transfer');

  // How-it-works strip: steps 1-3 side by side, in reading order
  const rtl = lang === 'he';
  const steps = T.steps
    .map(([h, d], i) => `<div class="step"><h2><span class="n">${i + 1}</span>${h}</h2><p>${d}</p><img src="file://${out}/0${i + 1}-${['pick-station', 'choose-train', 'widget'][i]}.png"></div>`)
    .join('\n');
  const hero = `<!doctype html><html dir="${rtl ? 'rtl' : 'ltr'}" lang="${lang}"><head><meta charset="utf-8"><style>
body{margin:0;background:radial-gradient(120% 90% at ${rtl ? '80%' : '20%'} 0%,#2b3a55 0%,#161b26 55%,#0e1117 100%);font-family:-apple-system,'Heebo',system-ui,sans-serif;color:#e8ecf1}
.wrap{display:flex;gap:28px;align-items:flex-start;padding:34px 36px 30px;width:max-content}
.step{width:316px}
.step h2{margin:0 0 4px;font-size:20px;font-weight:800}
.step p{margin:0 0 12px;color:#9aa4b1;font-size:14px}
.step img{width:316px;display:block}
.n{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:#4d8cf5;color:#0e1117;font-weight:900;font-size:15px;margin-inline-end:8px;vertical-align:2px}
</style></head><body><div class="wrap" id="w">${steps}</div></body></html>`;
  const hp = await b.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 });
  // Load from a file so the page may show the file:// screenshots.
  const tmp = path.join(os.tmpdir(), 'rail-widget-hero.html');
  fs.writeFileSync(tmp, hero);
  await hp.goto('file://' + tmp);
  await hp.waitForTimeout(500);
  const box = await hp.locator('#w').boundingBox();
  // In RTL the strip grows to the left; screenshot the whole box wherever it sits.
  await hp.screenshot({ path: `${out}/how-it-works.png`, clip: { x: Math.max(0, box.x), y: 0, width: Math.ceil(box.width), height: Math.ceil(box.height) } });
  console.log('how-it-works ok');
  await b.close();
})();
