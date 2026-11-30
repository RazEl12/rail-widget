// Dark-mode screenshots for the README, from the browser demo (sample data).
// Start `npm run demo` first, then: node apps/desktop/scripts/screenshots.cjs [out dir, default docs/screenshots]
// Needs Playwright with Chromium.
const { chromium } = require('playwright');
const path = require('node:path');
const out = path.resolve(process.argv[2] || 'docs/screenshots');
(async () => {
  const base = 'http://localhost:5173/';
  for (let i = 0; i < 40; i++) { try { await fetch(base); break; } catch { await new Promise(r => setTimeout(r, 300)); } }
  const b = await chromium.launch();
  const page = async (q = '') => {
    const p = await b.newPage({ viewport: { width: 316, height: 700 }, deviceScaleFactor: 2, colorScheme: 'dark' });
    p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(base + q);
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
  await p.locator('.field input').nth(0).fill('חיפה מרכז'); await p.locator('.suggest li').first().click();
  await p.locator('.field input').nth(1).fill('תל אביב');
  await shot(p, '01-pick-station');
  await p.locator('.suggest li', { hasText: 'תל אביב מרכז' }).click();
  await p.getByText('שמור מסלול').click();
  await p.waitForSelector('.trips li');
  await shot(p, '02-choose-train');
  await p.locator('.trips li button').first().click();
  await p.waitForSelector('.w');
  await shot(p, '03-widget');
  await p.getByRole('button', { name: 'כל התחנות' }).click();
  await shot(p, '04-all-stations');
  // 5: no signal for a long time
  p = await page('?ago=40&stale=25'); await p.waitForSelector('.w'); await shot(p, '05-no-signal');
  // 6: trip with a change of train
  p = await page('?transfer&ago=10'); await p.waitForSelector('.w'); await shot(p, '06-transfer');
  // How-it-works strip: steps 1-3 side by side
  const hero = `<!doctype html><html dir="ltr"><head><meta charset="utf-8"><style>
body{margin:0;background:radial-gradient(120% 90% at 80% 0%,#2b3a55 0%,#161b26 55%,#0e1117 100%);font-family:-apple-system,'Heebo',system-ui,sans-serif;color:#e8ecf1}
.wrap{display:flex;flex-direction:row-reverse;gap:28px;align-items:flex-start;padding:34px 36px 30px;width:max-content}
.step{width:316px;direction:rtl;text-align:right}
.step h2{margin:0 0 4px;font-size:20px;font-weight:800}
.step p{margin:0 0 12px;color:#9aa4b1;font-size:14px}
.step img{width:316px;display:block}
.n{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:#4d8cf5;color:#0e1117;font-weight:900;font-size:15px;margin-left:8px;vertical-align:2px}
</style></head><body><div class="wrap" id="w">
<div class="step"><h2><span class="n">1</span>בוחרים תחנות</h2><p>מקלידים שם או עיר ומקבלים את התחנות המתאימות</p><img src="file://${out}/01-pick-station.png"></div>
<div class="step"><h2><span class="n">2</span>בוחרים רכבת</h2><p>רכבות ישירות בשעות הקרובות. מועדפים בלחיצה</p><img src="file://${out}/02-choose-train.png"></div>
<div class="step"><h2><span class="n">3</span>נוסעים</h2><p>איפה הרכבת, התחנה הבאה, היעד והעיכוב</p><img src="file://${out}/03-widget.png"></div>
</div></body></html>`;
  const hp = await b.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 });
  // Load from a file so the page may show the file:// screenshots.
  const tmp = path.join(require('node:os').tmpdir(), 'rail-widget-hero.html');
  require('node:fs').writeFileSync(tmp, hero);
  await hp.goto('file://' + tmp); await hp.waitForTimeout(500);
  const box = await hp.locator('#w').boundingBox();
  await hp.screenshot({ path: `${out}/how-it-works.png`, clip: { x: 0, y: 0, width: Math.ceil(box.width), height: Math.ceil(box.height) } });
  console.log('how-it-works ok');
  await b.close();
})();
