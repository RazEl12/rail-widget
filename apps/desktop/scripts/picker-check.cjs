// Browser check of the picker flow against the demo backend with simulated polling.
// Start `npm run demo` first, then: node apps/desktop/scripts/picker-check.cjs  (needs Playwright)
// Reproduce: tracking a trip, open "נסיעה אחרת", search again while state keeps arriving every second.
const { chromium } = require('playwright');
(async () => {
  const base = 'http://localhost:5173/';
  for (let i = 0; i < 40; i++) { try { await fetch(base); break; } catch { await new Promise(r => setTimeout(r, 300)); } }
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 320, height: 600 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const results = {};
  const pick = async (input, text) => { await p.locator('.field input').nth(input).fill(text); await p.locator('.suggest li').first().click(); };
  await p.goto(base + '?lang=he&tick&ago=40');
  await p.waitForSelector('.w');
  const firstDep = await p.locator('.legs .dest .tm').last().textContent();
  await p.getByRole('button', { name: 'נסיעה אחרת' }).click();
  await pick(0, 'חיפה'); await pick(1, 'תל');
  await p.waitForTimeout(4000); // several ticks, search finishes after 2.5s
  results.pickerSurvivesTicks = await p.locator('.trips li').count() > 0 && await p.locator('.w').count() === 0;
  if (results.pickerSurvivesTicks) {
    // choose a different train (the 2nd one in the list)
    const want = (await p.locator('.trips li .dep').nth(1).textContent()).trim();
    await p.locator('.trips li button').nth(1).click();
    await p.waitForSelector('.w'); await p.waitForTimeout(1500);
    const dep = (await p.locator('.legs .dest .tm').last().textContent()).trim();
    results.differentTrainShown = { want, got: dep, ok: dep !== firstDep.trim() };
    // field edit: choose a station, then type to change it
    await p.getByRole('button', { name: 'נסיעה אחרת' }).click();
    await pick(0, 'חיפה');
    await p.locator('.field input').nth(0).press('End');
    await p.locator('.field input').nth(0).type('x');
    results.textKeptWhileEditing = await p.locator('.field input').nth(0).inputValue();
    // swap while destination empty: origin must become empty, destination gets the station
    await p.locator('.field input').nth(0).fill('');
    await pick(0, 'חיפה');
    results.beforeSwap = [await p.locator('.field input').nth(0).inputValue(), await p.locator('.field input').nth(1).inputValue(), await p.locator('.link').allTextContents()];
    await p.getByRole('button', { name: 'החלף כיוון' }).click();
    await p.waitForTimeout(300);
    results.afterSwapInputs = [await p.locator('.field input').nth(0).inputValue(), await p.locator('.field input').nth(1).inputValue()];
    // same train again closes picker
    await p.locator('.field input').nth(0).fill(''); await p.locator('.field input').nth(1).fill('');
    await pick(0, 'חיפה'); await pick(1, 'תל');
    await p.waitForSelector('.trips li', { timeout: 8000 });
    await p.locator('.trips li button').first().click();
    await p.waitForTimeout(800);
    results.pickerClosesOnClick = await p.locator('.w').count() === 1;
  }
  console.log(JSON.stringify(results, null, 1), errs.length ? errs : '');
  await b.close();
})();
